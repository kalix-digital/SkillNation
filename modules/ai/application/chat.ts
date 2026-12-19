import { postgresAiRepository } from '../adapters/postgres-ai-repository';
import type { AiResult, AiRunContext, AiRunEstimate } from '../domain/ai';
import type { AiProvider, AiProviderMessage, AiProviderRequest } from '../ports/ai-provider';
import type { AiRepository } from '../ports/ai-repository';
import { estimateHoldCredits, providerCostUsdMicros } from './credit-rules';
import { callProviderWithRetry, refusalMessage } from './orchestrate-run';
import {
  AI_OUTPUT_LABEL,
  advisoryNotes,
  classifyInput,
  classifyOutput,
  estimateTokens,
  trimHistory,
  withSafetyPreamble,
} from './safety';

/**
 * Streaming AI Assistant turn (SN-FS-AI-001 §4.2, SN-API-001 §4.10, SN-FS-AI-001 F02, F06, F08,
 * F09, F10). `prepareAssistantTurn` runs every check and the credit hold before any provider call;
 * `completeAssistantTurn` calls the provider through the `AiProvider` port, checks the output,
 * captures the real usage and saves the assistant message. A failed or refused run costs zero.
 */

export type ChatDeps = {
  repository?: AiRepository;
  provider: AiProvider;
};

export type PrepareTurnInput = {
  actorId: string;
  conversationId: string;
  content: string;
};

export type PreparedAssistantTurn = {
  runId: string;
  conversationId: string;
  context: AiRunContext;
  estimate: AiRunEstimate;
  content: string;
  history: AiProviderMessage[];
  creditHold: number;
  balanceAfterHold: number;
};

export type CompletedAssistantTurn = {
  runId: string;
  text: string;
  creditsCharged: number;
  balance: number;
  label: string;
  notes: string[];
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
  providerCostUsdMicros: number;
};

const MAX_INPUT_CHARS = 32000;
const HISTORY_LIMIT = 20;
const HISTORY_RESERVE_TOKENS = 256;

export function providerErrorMessage(code: string): string {
  switch (code) {
    case 'timeout':
      return 'The AI provider did not answer in time. Try again.';
    case 'rate_limited_provider':
      return 'The AI provider is busy. Try again in a moment.';
    case 'safety_refused':
      return 'The AI provider refused this request.';
    default:
      return 'The AI service is unavailable right now. Try again.';
  }
}

async function recordSafety(
  repository: AiRepository,
  actorId: string,
  input: { runId: string | null; stage: 'input' | 'output'; category: string; action: 'blocked' | 'limited' | 'flagged' },
): Promise<void> {
  try {
    await repository.recordSafetyEvent(actorId, input);
  } catch (error) {
    console.error('[ai] safety event could not be recorded:', error instanceof Error ? error.message : 'unknown error');
  }
}

/**
 * Steps 1–6 and 10a of SN-FS-AI-001 §4.2: validate input, classify it before any provider call,
 * build history within the context window, run the database pre-call gate (flag, account, age,
 * preset/model switches, spend cap, rate limits, concurrency) with the credit hold, and save the
 * user message. Any failure returns before the provider is touched.
 */
export async function prepareAssistantTurn(
  deps: ChatDeps,
  input: PrepareTurnInput,
): Promise<AiResult<PreparedAssistantTurn>> {
  const repository = deps.repository ?? postgresAiRepository;
  const content = typeof input.content === 'string' ? input.content.trim() : '';
  if (content.length < 1) {
    return { ok: false, code: 'validation_failed', message: 'Write a message before sending.' };
  }
  if (content.length > MAX_INPUT_CHARS) {
    return { ok: false, code: 'validation_failed', message: 'This message is too long.' };
  }

  const inputTokens = estimateTokens(content);
  const estimateResult = await repository.getRunEstimate(input.actorId, input.conversationId, inputTokens);
  if (!estimateResult.ok) {
    return {
      ok: false,
      code: estimateResult.code,
      message: estimateResult.message ?? refusalMessage(estimateResult.code),
    };
  }
  const estimate = estimateResult.value;
  if (inputTokens > estimate.maxInputTokens) {
    return { ok: false, code: 'validation_failed', message: 'This message is too long for this assistant.' };
  }

  const rawHistory = await repository.getConversationHistory(
    input.actorId,
    input.conversationId,
    HISTORY_LIMIT,
  );
  const historyBudget = Math.max(0, estimate.maxInputTokens - inputTokens - HISTORY_RESERVE_TOKENS);
  const history = trimHistory(rawHistory, historyBudget);
  const totalInputTokens = Math.min(
    estimate.maxInputTokens,
    inputTokens + history.reduce((sum, message) => sum + estimateTokens(message.content), 0),
  );

  // Step 4: pre-call safety. Record a minimal safety event and stop before any run or hold.
  const verdict = classifyInput(content);
  if (!verdict.ok) {
    await recordSafety(repository, input.actorId, {
      runId: null,
      stage: 'input',
      category: verdict.category,
      action: verdict.action,
    });
    return { ok: false, code: 'safety_refused', message: verdict.message };
  }

  // Step 6: the hold estimate. No hold, no provider call (the database checks the balance).
  const creditHold = Math.max(
    1,
    estimateHoldCredits(
      {
        inputUsdPerMillion: estimate.inputUsdPerMillion,
        outputUsdPerMillion: estimate.outputUsdPerMillion,
        imageUsdPerUnit: estimate.imageUsdPerUnit,
      },
      totalInputTokens,
      estimate.maxOutputTokens,
      estimate.fxNgnPerUsd,
      estimate.marginPct,
      estimate.rateCard,
    ),
  );

  const started = await repository.beginRun(input.actorId, {
    conversationId: input.conversationId,
    estimatedCredits: creditHold,
  });
  if (!started.ok) {
    return { ok: false, code: started.code, message: started.message ?? refusalMessage(started.code) };
  }
  const context = started.value;

  const saved = await repository.saveMessage(input.actorId, {
    conversationId: input.conversationId,
    runId: context.runId,
    role: 'user',
    content,
  });
  if (!saved.ok) {
    await repository.failRun(input.actorId, context.runId, 'failed', 'persist_failed');
    return { ok: false, code: 'persist_failed', message: 'Your message could not be saved. Try again.' };
  }

  const usage = await repository.getMyUsage(input.actorId);

  return {
    ok: true,
    value: {
      runId: context.runId,
      conversationId: input.conversationId,
      context,
      estimate,
      content,
      history,
      creditHold,
      balanceAfterHold: usage.balance,
    },
  };
}

/**
 * Steps 7–10 of SN-FS-AI-001 §4.2: call the provider, check the output, capture actual credits,
 * save the assistant message and read the new balance. A provider failure or blocked output
 * releases the hold in full (zero credits).
 */
export async function completeAssistantTurn(
  deps: ChatDeps,
  actorId: string,
  prepared: PreparedAssistantTurn,
): Promise<AiResult<CompletedAssistantTurn>> {
  const repository = deps.repository ?? postgresAiRepository;
  const request: AiProviderRequest = {
    provider: prepared.context.provider,
    modelId: prepared.context.modelId,
    // SN-FS-AI-001 §4.4: the platform safety preamble is always applied by the orchestrator.
    systemPrompt: withSafetyPreamble(prepared.context.systemPrompt),
    messages: [...prepared.history, { role: 'user', content: prepared.content }],
    maxOutputTokens: prepared.context.maxOutputTokens,
  };

  const { outcome } = await callProviderWithRetry(deps.provider, request);
  if (!outcome || !outcome.ok) {
    const code = outcome && !outcome.ok ? outcome.code : 'provider_unavailable';
    const refused = code === 'safety_refused';
    await repository.failRun(actorId, prepared.runId, refused ? 'refused' : 'failed', code);
    return {
      ok: false,
      code: refused ? 'refused' : 'provider_error',
      message: providerErrorMessage(code),
    };
  }

  // Step 8: post-call safety. A blocked output is refused and costs nothing.
  const verdict = classifyOutput(outcome.usage.text);
  if (!verdict.ok) {
    await recordSafety(repository, actorId, {
      runId: prepared.runId,
      stage: 'output',
      category: verdict.category,
      action: verdict.action,
    });
    await repository.failRun(actorId, prepared.runId, 'refused', `output_${verdict.category}`);
    return { ok: false, code: 'refused', message: verdict.message };
  }

  const providerCost = providerCostUsdMicros(
    {
      inputUsdPerMillion: prepared.context.inputUsdPerMillion,
      outputUsdPerMillion: prepared.context.outputUsdPerMillion,
      imageUsdPerUnit: prepared.context.imageUsdPerUnit,
    },
    {
      inputTokens: outcome.usage.inputTokens,
      outputTokens: outcome.usage.outputTokens,
      imageUnits: outcome.usage.imageUnits,
    },
  );

  let charged: number;
  try {
    const completed = await repository.completeRun(actorId, prepared.runId, {
      inputTokens: outcome.usage.inputTokens,
      outputTokens: outcome.usage.outputTokens,
      imageUnits: outcome.usage.imageUnits,
      latencyMs: outcome.usage.latencyMs,
      providerCostUsdMicros: providerCost,
      providerRequestId: outcome.usage.providerRequestId,
    });
    charged = completed.charged;
  } catch (error) {
    const code = (error as { code?: string } | null)?.code;
    // The user stopped the run while the provider was answering: the hold was already released.
    if (code === '55000') {
      return { ok: false, code: 'cancelled', message: 'Generation stopped.' };
    }
    await repository.failRun(actorId, prepared.runId, 'failed', 'capture_failed');
    return { ok: false, code: 'provider_error', message: 'The answer could not be recorded. Try again.' };
  }

  const saved = await repository.saveMessage(actorId, {
    conversationId: prepared.conversationId,
    runId: prepared.runId,
    role: 'assistant',
    content: outcome.usage.text,
    tokenCount: outcome.usage.outputTokens,
  });
  if (!saved.ok) {
    console.error('[ai] assistant message could not be saved:', saved.code);
  }

  const usage = await repository.getMyUsage(actorId);

  return {
    ok: true,
    value: {
      runId: prepared.runId,
      text: outcome.usage.text,
      creditsCharged: charged,
      balance: usage.balance,
      label: AI_OUTPUT_LABEL,
      notes: advisoryNotes(prepared.estimate.presetKey, outcome.usage.text),
      inputTokens: outcome.usage.inputTokens,
      outputTokens: outcome.usage.outputTokens,
      latencyMs: outcome.usage.latencyMs,
      providerCostUsdMicros: providerCost,
    },
  };
}

import { postgresAiRepository } from '../adapters/postgres-ai-repository';
import type { AiResult } from '../domain/ai';
import type { AiProvider, AiProviderOutcome, AiProviderRequest } from '../ports/ai-provider';
import { isTransientProviderError } from '../ports/ai-provider';
import type { AiRepository } from '../ports/ai-repository';
import { providerCostUsdMicros, spendCapMicros } from './credit-rules';
import { withSafetyPreamble } from './safety';

/**
 * Shared AI orchestrator pre-call flow (SN-FS-AI-001 §4.2, SN-ADR-027, SN-ADR-029).
 *
 * Every limit — feature flag, account status, verification, age and guardian consent, preset and
 * model switches, spend cap, rate limits, under-18 ceiling, concurrency and the credit hold — runs
 * inside `ai.begin_run` before `provider.generate` is called. A refused gate returns a failure and
 * the provider is never touched. A failed provider call releases the hold in full (zero credits).
 */

export type OrchestratorDeps = {
  repository?: AiRepository;
  provider: AiProvider;
};

export type AssistantTurnInput = {
  actorId: string;
  conversationId: string;
  userText: string;
  estimatedCredits: number;
  history?: { role: 'user' | 'assistant'; content: string }[];
};

export type AssistantTurn = {
  runId: string;
  status: 'completed' | 'refused' | 'failed';
  text: string;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
  providerCostUsdMicros: number;
  creditsCharged: number;
};

const MAX_INPUT_CHARS = 32000;

/**
 * One provider call with a single retry on a transient error (SN-FS-AI-001 §4.2 step 7). Shared by
 * the one-shot orchestrator and the streaming chat turn so both follow the same retry rule.
 */
export async function callProviderWithRetry(
  provider: AiProvider,
  request: AiProviderRequest,
): Promise<{ outcome: AiProviderOutcome | null; error: unknown }> {
  let outcome: AiProviderOutcome | null = null;
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      outcome = await provider.generate(request);
    } catch (error) {
      lastError = error;
      outcome = {
        ok: false,
        code: 'provider_unavailable',
        retryable: true,
        latencyMs: 0,
        providerRequestId: null,
      };
    }
    if (outcome.ok) break;
    if (attempt === 0 && isTransientProviderError(outcome.code)) continue;
    break;
  }
  return { outcome, error: lastError };
}

function validation<T>(message: string): AiResult<T> {
  return { ok: false, code: 'validation_failed', message };
}

export async function runAssistantTurn(
  deps: OrchestratorDeps,
  input: AssistantTurnInput,
): Promise<AiResult<AssistantTurn>> {
  const repository = deps.repository ?? postgresAiRepository;
  const userText = typeof input.userText === 'string' ? input.userText.trim() : '';
  if (userText.length < 1) return validation('Write a message before sending.');
  if (userText.length > MAX_INPUT_CHARS) return validation('This message is too long.');
  if (!Number.isInteger(input.estimatedCredits) || input.estimatedCredits < 1) {
    return validation('A credit estimate of at least one credit is required.');
  }

  // 1. All pre-call gates and the credit hold. No hold, no provider call.
  const started = await repository.beginRun(input.actorId, {
    conversationId: input.conversationId,
    estimatedCredits: input.estimatedCredits,
  });
  if (!started.ok) {
    return { ok: false, code: started.code, message: refusalMessage(started.code) };
  }
  const context = started.value;

  const request: AiProviderRequest = {
    provider: context.provider,
    modelId: context.modelId,
    systemPrompt: withSafetyPreamble(context.systemPrompt),
    messages: [...(input.history ?? []), { role: 'user', content: userText }],
    maxOutputTokens: context.maxOutputTokens,
  };

  // 2. Call the provider with one retry on a transient error only.
  const { outcome, error: lastError } = await callProviderWithRetry(deps.provider, request);

  if (!outcome || !outcome.ok) {
    const code = outcome && !outcome.ok ? outcome.code : 'provider_unavailable';
    const status = code === 'safety_refused' ? 'refused' : 'failed';
    await repository.failRun(input.actorId, context.runId, status === 'refused' ? 'refused' : 'failed', code);
    return {
      ok: false,
      code: status === 'refused' ? 'refused' : 'provider_error',
      message: lastError instanceof Error ? lastError.message : refusalMessage(code),
    };
  }

  // 3. Record provider cost from the model prices at run time, then capture actual credits.
  const providerCost = providerCostUsdMicros(
    {
      inputUsdPerMillion: context.inputUsdPerMillion,
      outputUsdPerMillion: context.outputUsdPerMillion,
      imageUsdPerUnit: context.imageUsdPerUnit,
    },
    {
      inputTokens: outcome.usage.inputTokens,
      outputTokens: outcome.usage.outputTokens,
      imageUnits: outcome.usage.imageUnits,
    },
  );
  const completed = await repository.completeRun(input.actorId, context.runId, {
    inputTokens: outcome.usage.inputTokens,
    outputTokens: outcome.usage.outputTokens,
    imageUnits: outcome.usage.imageUnits,
    latencyMs: outcome.usage.latencyMs,
    providerCostUsdMicros: providerCost,
    providerRequestId: outcome.usage.providerRequestId,
  });

  return {
    ok: true,
    value: {
      runId: context.runId,
      status: 'completed',
      text: outcome.usage.text,
      inputTokens: outcome.usage.inputTokens,
      outputTokens: outcome.usage.outputTokens,
      latencyMs: outcome.usage.latencyMs,
      providerCostUsdMicros: providerCost,
      creditsCharged: completed.charged,
    },
  };
}

/** Plain-language reason for a pre-call refusal (SN-FS-AI-001 §7.1, SN-FS-AIC-001 §5.3). */
export function refusalMessage(code: string): string {
  switch (code) {
    case 'feature_disabled':
      return 'SkillNation AI is not available right now.';
    case 'account_inactive':
      return 'This account cannot use AI.';
    case 'email_verification_required':
      return 'Verify your email before using AI.';
    case 'age_verification_required':
      return 'Add your date of birth before using AI.';
    case 'under_age':
      return 'AI is only available to accounts aged 13 and over.';
    case 'guardian_consent_required':
      return 'A guardian must consent before this account uses AI.';
    case 'preset_disabled':
      return 'This assistant is not available.';
    case 'under18_restricted':
      return 'This assistant is not available to accounts under 18.';
    case 'model_unavailable':
      return 'The AI model is not available right now.';
    case 'spend_cap_reached':
      return 'AI usage has reached the daily limit. Try again tomorrow.';
    case 'rate_limited':
      return 'Too many requests. Wait a moment and try again.';
    case 'under18_ceiling':
      return 'This account has reached its daily AI credit limit.';
    case 'concurrency_limit':
      return 'An answer is still being generated. Stop it or wait for it to finish.';
    case 'insufficient_credits':
      return 'You do not have enough AI credits for this request.';
    case 'not_found':
      return 'That conversation was not found.';
    case 'forbidden':
      return 'You cannot use this conversation.';
    case 'provider_quota_exhausted':
      return 'The AI service is not available right now. Try again later.';
    default:
      return 'The request could not be started.';
  }
}

/** Spend cap check helper kept pure for the usage report (USD micros -> cap). */
export function spendCapReached(spentMicros: number, capUsd: number): boolean {
  return spentMicros >= spendCapMicros(capUsd);
}

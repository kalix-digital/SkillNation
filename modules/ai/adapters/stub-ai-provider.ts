import type { AiProvider, AiProviderOutcome, AiProviderRequest } from '../ports/ai-provider';

/**
 * Deterministic stub AiProvider used by unit tests and local checks. No live provider call runs in
 * the default test suite (SN-FS-AI-001 §9). It never touches the network and echoes a marked
 * response with fixed token counts.
 */
export type StubAiProviderOptions = {
  outcome?: AiProviderOutcome;
  responses?: AiProviderOutcome[];
};

export function createStubAiProvider(options: StubAiProviderOptions = {}): AiProvider & {
  calls: AiProviderRequest[];
} {
  const calls: AiProviderRequest[] = [];
  const queue = options.responses ? [...options.responses] : null;
  return {
    calls,
    async generate(request: AiProviderRequest): Promise<AiProviderOutcome> {
      calls.push(request);
      if (queue && queue.length > 0) {
        return queue.shift() as AiProviderOutcome;
      }
      if (options.outcome) return options.outcome;
      return {
        ok: true,
        usage: {
          text: `Stub answer to: ${request.messages.at(-1)?.content ?? ''}`,
          inputTokens: 12,
          outputTokens: 8,
          imageUnits: 0,
          latencyMs: 25,
          providerRequestId: 'stub-request-1',
        },
      };
    },
  };
}

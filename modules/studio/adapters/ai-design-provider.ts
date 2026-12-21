import { resolveAiProvider, withSafetyPreamble } from '@/modules/ai';
import type {
  StudioDesignProvider,
  StudioDesignProviderRequest,
  StudioDesignProviderResult,
} from '../ports/studio-design-provider';

/**
 * Production Studio text provider (P16-4). It calls the shared `AiProvider` adapter from
 * `modules/ai` with the shared safety preamble; the model comes from the enabled `ai.models`
 * fast_text row read through `studio.design_model()`.
 */
export function createAiStudioDesignProvider(): StudioDesignProvider {
  return {
    async complete(request: StudioDesignProviderRequest): Promise<StudioDesignProviderResult> {
      const provider = resolveAiProvider();
      try {
        const outcome = await provider.generate({
          provider: request.model.provider,
          modelId: request.model.modelId,
          systemPrompt: withSafetyPreamble(request.systemPrompt),
          messages: [{ role: 'user', content: request.prompt }],
          maxOutputTokens: Math.min(Math.max(256, request.model.maxOutputTokens), 4000),
        });
        if (!outcome.ok) {
          return {
            ok: false,
            code: outcome.code,
            message:
              outcome.code === 'safety_refused'
                ? 'This brief cannot be used to create a design.'
                : 'Design generation is not available right now. No credits were charged.',
          };
        }
        return {
          ok: true,
          text: outcome.usage.text,
          inputTokens: outcome.usage.inputTokens,
          outputTokens: outcome.usage.outputTokens,
          latencyMs: outcome.usage.latencyMs,
          providerRequestId: outcome.usage.providerRequestId,
        };
      } catch {
        return {
          ok: false,
          code: 'provider_unavailable',
          message: 'Design generation is not available right now. No credits were charged.',
        };
      }
    },
  };
}

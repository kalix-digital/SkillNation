import type { StudioDesignModel } from '../domain/studio';

/**
 * Text-model port for Mode 1 brief interpretation (P16-4, SN-DSS-001 §6, SN-FS-STU-001 F08/F19).
 * The production adapter delegates to the shared `AiProvider` from `modules/ai`; routes and use
 * cases never import a provider SDK or read a provider key.
 */

export type StudioDesignProviderRequest = {
  model: StudioDesignModel;
  systemPrompt: string;
  prompt: string;
};

export type StudioDesignProviderResult =
  | {
      ok: true;
      text: string;
      inputTokens: number;
      outputTokens: number;
      latencyMs: number;
      providerRequestId: string | null;
    }
  | { ok: false; code: string; message: string };

export interface StudioDesignProvider {
  complete(request: StudioDesignProviderRequest): Promise<StudioDesignProviderResult>;
}

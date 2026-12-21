import type { StudioDesignModel } from '../domain/studio';

/**
 * Text/vision model port for Mode 1 brief interpretation and Mode 2/5 analysis (P16-4/P16-5,
 * SN-DSS-001 §6, SN-FS-STU-001 F08/F09/F14/F19).
 * The production adapter delegates to the shared `AiProvider` from `modules/ai`; routes and use
 * cases never import a provider SDK or read a provider key.
 */

export type StudioDesignProviderRequest = {
  model: StudioDesignModel;
  systemPrompt: string;
  prompt: string;
  /** Short-lived signed image URLs for vision analysis (Modes 2 and 5). */
  imageUrls?: string[];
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

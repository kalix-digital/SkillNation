import type { AiProviderName } from '../domain/ai';

/**
 * Internal provider port (SN-ADR-027). Application services call this port only; no route or
 * component imports a provider SDK. Provider keys live in server environment variables and never
 * cross this boundary.
 */

export type AiProviderMessage = { role: 'user' | 'assistant'; content: string };

export type AiProviderRequest = {
  provider: AiProviderName;
  modelId: string;
  systemPrompt: string;
  messages: AiProviderMessage[];
  maxOutputTokens: number;
  /** Optional short-lived image URLs for vision analysis (Studio Mode 2/5). Never stored. */
  imageUrls?: string[];
};

export type AiProviderUsage = {
  text: string;
  inputTokens: number;
  outputTokens: number;
  imageUnits: number;
  latencyMs: number;
  providerRequestId: string | null;
};

export type AiProviderOutcome =
  | { ok: true; usage: AiProviderUsage }
  | { ok: false; code: string; retryable: boolean; latencyMs: number; providerRequestId?: string | null };

export interface AiProvider {
  generate(request: AiProviderRequest): Promise<AiProviderOutcome>;
}

/** True when a provider call may be retried once (SN-FS-AI-001 §4.2 step 7). */
export function isTransientProviderError(code: string): boolean {
  return code === 'timeout' || code === 'rate_limited_provider' || code === 'provider_unavailable';
}

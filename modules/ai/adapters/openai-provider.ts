import type { AiProvider, AiProviderOutcome, AiProviderRequest } from '../ports/ai-provider';

/**
 * OpenAI API adapter behind the `AiProvider` port (SN-ADR-027, SN-FS-AI-001 §4.1).
 *
 * The key is read from the server environment (`AI_API_KEY`) on each call and never leaves this
 * module. `AI_PROVIDER_BASE_URL` may override the API base for a proxy; provider model IDs come
 * from `ai.models`, never from the browser. When no key is configured the adapter answers
 * `provider_unavailable` and makes no network request.
 */

const DEFAULT_BASE_URL = 'https://api.openai.com/v1';
const TIMEOUT_MS = 45_000;

type ChatCompletionResponse = {
  id?: string;
  choices?: { message?: { content?: string | null } }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
};

export function createOpenAiProvider(env: Record<string, string | undefined> = process.env): AiProvider {
  return {
    async generate(request: AiProviderRequest): Promise<AiProviderOutcome> {
      const started = Date.now();
      const apiKey = env.AI_API_KEY;
      if (!apiKey) {
        return { ok: false, code: 'provider_unavailable', retryable: false, latencyMs: 0, providerRequestId: null };
      }
      if (request.provider !== 'openai') {
        return { ok: false, code: 'provider_unavailable', retryable: false, latencyMs: 0, providerRequestId: null };
      }
      const baseUrl = (env.AI_PROVIDER_BASE_URL || DEFAULT_BASE_URL).replace(/\/$/, '');
      const imageUrls = (request.imageUrls ?? [])
        .filter((url) => typeof url === 'string' && /^https:\/\//i.test(url))
        .slice(0, 4);
      const lastUserIndex = request.messages.map((message) => message.role).lastIndexOf('user');
      const messages = [
        { role: 'system', content: request.systemPrompt },
        ...request.messages.map((message, index) => {
          if (imageUrls.length === 0 || index !== lastUserIndex) {
            return { role: message.role, content: message.content };
          }
          return {
            role: message.role,
            content: [
              { type: 'text', text: message.content },
              ...imageUrls.map((url) => ({ type: 'image_url', image_url: { url } })),
            ],
          };
        }),
      ];
      try {
        const response = await fetch(`${baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: request.modelId,
            messages,
            max_tokens: request.maxOutputTokens,
          }),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        const latencyMs = Date.now() - started;
        if (!response.ok) {
          // A 429 can mean either a short rate limit or a billing/quota problem. Read the error
          // body so an empty account balance is not shown as a temporary "busy" state and is not
          // retried (SN-DEC-058).
          const detail = response.status === 429 ? await response.text().catch(() => '') : '';
          const quotaExhausted =
            response.status === 429 &&
            /insufficient_quota|credit_balance_exhausted|billing_hard_limit_reached/i.test(detail);
          const code =
            response.status === 429
              ? quotaExhausted
                ? 'provider_quota_exhausted'
                : 'rate_limited_provider'
              : response.status === 408 || response.status === 504
                ? 'timeout'
                : 'provider_unavailable';
          return {
            ok: false,
            code,
            retryable: !quotaExhausted && (code !== 'provider_unavailable' || response.status >= 500),
            latencyMs,
            providerRequestId: response.headers.get('x-request-id'),
          };
        }
        const payload = (await response.json()) as ChatCompletionResponse;
        const text = payload.choices?.[0]?.message?.content?.trim() ?? '';
        if (!text) {
          return {
            ok: false,
            code: 'empty_response',
            retryable: false,
            latencyMs,
            providerRequestId: payload.id ?? response.headers.get('x-request-id'),
          };
        }
        return {
          ok: true,
          usage: {
            text,
            inputTokens: Math.max(0, Math.trunc(payload.usage?.prompt_tokens ?? 0)),
            outputTokens: Math.max(0, Math.trunc(payload.usage?.completion_tokens ?? 0)),
            imageUnits: 0,
            latencyMs,
            providerRequestId: payload.id ?? response.headers.get('x-request-id'),
          },
        };
      } catch (error) {
        const name = (error as { name?: string } | null)?.name;
        const latencyMs = Date.now() - started;
        if (name === 'TimeoutError' || name === 'AbortError') {
          return { ok: false, code: 'timeout', retryable: true, latencyMs, providerRequestId: null };
        }
        return { ok: false, code: 'provider_unavailable', retryable: true, latencyMs, providerRequestId: null };
      }
    },
  };
}

/** Picks the provider adapter named by the server environment. */
export function resolveAiProvider(env: Record<string, string | undefined> = process.env): AiProvider {
  const configured = (env.AI_PROVIDER || 'openai').toLowerCase();
  if (configured === 'openai') return createOpenAiProvider(env);
  return {
    async generate(): Promise<AiProviderOutcome> {
      return { ok: false, code: 'provider_unavailable', retryable: false, latencyMs: 0, providerRequestId: null };
    },
  };
}

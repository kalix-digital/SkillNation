import { isSameOrigin } from '@/lib/http/origin';
import { fail, serverError } from '@/lib/http/response';
import {
  AI_OUTPUT_LABEL,
  cancelAiRun,
  completeAssistantTurn,
  designRouteFor,
  getAiConversation,
  getMyAiUsage,
  listAiPublicPresets,
  postgresAiRepository,
  prepareAssistantTurn,
  resolveAiProvider,
} from '@/modules/ai';
import { aiRouteFailure, requireAiUser } from '../../../respond';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

type Params = { params: Promise<{ id: string }> };

const encoder = new TextEncoder();

function sseEvent(event: string, data: unknown): Uint8Array {
  return encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

/**
 * POST /api/v1/ai/conversations/{id}/messages (SN-API-156, SN-API-001 §4.10).
 *
 * Validation, safety, the rate limit and the credit hold run before the stream starts. The
 * response is `text/event-stream` with `meta`, `delta`, `done`, then close, or `refused` / `error`
 * with a plain reason when the provider or output check stops the run (hold released, zero
 * credits). The provider is called only through the server-side `AiProvider` port.
 */
export async function POST(request: Request, { params }: Params): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }
  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');
    const auth = await requireAiUser(request);
    if ('response' in auth) return auth.response;
    const { id } = await params;
    const input = (body ?? {}) as Record<string, unknown>;
    if (typeof input.content !== 'string') {
      return fail(422, 'validation_failed', 'Write a message before sending.', {
        content: 'Write a message before sending.',
      });
    }
    if (input.clientMessageId !== undefined && typeof input.clientMessageId !== 'string') {
      return fail(422, 'validation_failed', 'clientMessageId must be text.');
    }

    // Ownership and validation before any safety event or run row.
    const conversation = await getAiConversation(auth.actor.id, id);
    if (!conversation.ok) {
      return aiRouteFailure(conversation) ?? serverError();
    }

    // Design briefs route to Design Studio, never to a fake editable design (F12, SN-TEST-272).
    // The answer is a plain explanation saved in the conversation; no provider call and no charge.
    const route = designRouteFor(conversation.value.presetKey, input.content);
    if (route) {
      const text = input.content.trim();
      if (text.length < 1 || text.length > 32000) {
        return fail(422, 'validation_failed', text.length < 1 ? 'Write a message before sending.' : 'This message is too long.');
      }
      const enabledPresets = await listAiPublicPresets();
      if (!enabledPresets.some((preset) => preset.key === conversation.value.presetKey)) {
        return fail(404, 'not_found', 'This assistant is not available.');
      }
      const savedUser = await postgresAiRepository.saveMessage(auth.actor.id, {
        conversationId: id,
        runId: null,
        role: 'user',
        content: text,
      });
      const saveFailure = aiRouteFailure(savedUser);
      if (saveFailure) return saveFailure;
      if (!savedUser.ok) return serverError();
      const savedAnswer = await postgresAiRepository.saveMessage(auth.actor.id, {
        conversationId: id,
        runId: null,
        role: 'assistant',
        content: route.message,
      });
      if (!savedAnswer.ok) {
        console.error('[ai] routed answer could not be saved:', savedAnswer.code);
      }
      const usage = await getMyAiUsage(auth.actor.id);
      const encoderForRoute = new TextEncoder();
      const routed = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(
            encoderForRoute.encode(
              `event: delta\ndata: ${JSON.stringify({ text: route.message })}\n\n`,
            ),
          );
          controller.enqueue(
            encoderForRoute.encode(
              `event: done\ndata: ${JSON.stringify({
                runId: null,
                creditsCharged: 0,
                balance: usage.balance,
                label: AI_OUTPUT_LABEL,
                notes: [],
                route: { target: route.target, label: route.label },
              })}\n\n`,
            ),
          );
          controller.close();
        },
      });
      return new Response(routed, {
        status: 200,
        headers: {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
          'X-Accel-Buffering': 'no',
        },
      });
    }

    const provider = resolveAiProvider();
    const prepared = await prepareAssistantTurn(
      { repository: postgresAiRepository, provider },
      { actorId: auth.actor.id, conversationId: id, content: input.content },
    );
    const failure = aiRouteFailure(prepared);
    if (failure) return failure;
    if (!prepared.ok) return serverError();

    const turn = prepared.value;

    // A client disconnect stops the run and returns the unused hold (SN-API-157).
    const onAbort = () => {
      void cancelAiRun(auth.actor.id, turn.runId).catch(() => undefined);
    };
    request.signal.addEventListener('abort', onAbort, { once: true });

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          controller.enqueue(
            sseEvent('meta', {
              runId: turn.runId,
              preset: turn.estimate.presetKey,
              creditHold: turn.creditHold,
              balanceAfterHold: turn.balanceAfterHold,
              modelRole: turn.estimate.modelRole,
            }),
          );
          const outcome = await completeAssistantTurn(
            { repository: postgresAiRepository, provider },
            auth.actor.id,
            turn,
          );
          if (outcome.ok) {
            controller.enqueue(sseEvent('delta', { text: outcome.value.text }));
            controller.enqueue(
              sseEvent('done', {
                runId: outcome.value.runId,
                creditsCharged: outcome.value.creditsCharged,
                balance: outcome.value.balance,
                label: outcome.value.label,
                notes: outcome.value.notes,
              }),
            );
          } else if (outcome.code === 'refused') {
            controller.enqueue(sseEvent('refused', { code: 'refused', message: outcome.message }));
          } else {
            controller.enqueue(
              sseEvent('error', {
                code: outcome.code === 'cancelled' ? 'cancelled' : 'provider_error',
                message: outcome.message,
              }),
            );
          }
        } catch {
          controller.enqueue(
            sseEvent('error', {
              code: 'provider_error',
              message: 'The AI service is unavailable right now. Try again.',
            }),
          );
        } finally {
          request.signal.removeEventListener('abort', onAbort);
          controller.close();
        }
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      },
    });
  } catch {
    return serverError();
  }
}

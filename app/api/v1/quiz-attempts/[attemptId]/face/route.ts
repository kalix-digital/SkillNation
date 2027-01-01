import { randomUUID } from 'node:crypto';
import { getActor } from '@/lib/auth/actor';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { quizFailureResponse } from '@/lib/quiz/failures';
import { uploadProctorPhoto, proctorStorageConfigured, removeProctorPhotos } from '@/lib/quiz/proctor-storage';
import { getAttemptProctoring, registerFacePhoto } from '@/modules/quiz';

export const dynamic = 'force-dynamic';

const MAX_BYTES = 1_500_000;

/**
 * POST /api/v1/quiz-attempts/{attemptId}/face (SN-QZ-001 Phase 4 s4, s8): upload one face photo
 * (`kind: 'reference' | 'capture'`, `imageBase64` as a JPEG or PNG). The route uploads the bytes to
 * the private proctoring bucket, then registers the path in the database. The database checks
 * ownership, consent and the proctoring switch; on refusal the uploaded object is removed.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ attemptId: string }> },
): Promise<Response> {
  const { attemptId } = await params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }

  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');

    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');
    if (!actor.emailVerified) {
      return fail(403, 'email_verification_required', 'Verify your email address to take a quiz.');
    }

    const input = (body ?? {}) as Record<string, unknown>;
    const kind = input.kind === 'reference' || input.kind === 'capture' ? input.kind : null;
    if (!kind) return fail(422, 'validation_failed', 'Choose a reference or capture photo.');
    if (typeof input.imageBase64 !== 'string' || input.imageBase64.length === 0) {
      return fail(422, 'validation_failed', 'Send the photo as base64 image data.');
    }

    // Check the state before any bytes reach storage so a refusal leaves nothing behind.
    const status = await getAttemptProctoring(actor.id, attemptId);
    if (!status) return fail(404, 'not_found', 'That attempt was not found.');
    if (!status.enabled) return fail(409, 'conflict', 'Proctoring is not enabled for this quiz.');
    if (status.status !== 'in_progress') return fail(409, 'conflict', 'This attempt is already submitted.');
    if (!status.consentAt) return fail(409, 'conflict', 'Agree to proctoring before you continue.');
    if (kind === 'reference' && status.referenceCaptured) {
      return fail(409, 'conflict', 'The reference photo is already recorded.');
    }

    if (!proctorStorageConfigured()) {
      return fail(503, 'internal_error', 'Photo storage is not configured.');
    }

    const normalised = input.imageBase64.replace(/^data:image\/(jpeg|jpg|png);base64,/i, '');
    const bytes = Buffer.from(normalised, 'base64');
    if (bytes.length === 0 || bytes.length > MAX_BYTES) {
      return fail(422, 'validation_failed', 'Keep the photo under 1.5 MB.');
    }
    const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8;
    const isPng = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
    if (!isJpeg && !isPng) {
      return fail(422, 'validation_failed', 'Send a JPEG or PNG photo.');
    }
    const ext = isPng ? 'png' : 'jpg';
    const contentType = isPng ? 'image/png' : 'image/jpeg';
    const storagePath = `${attemptId}/${randomUUID()}.${ext}`;

    const uploaded = await uploadProctorPhoto(storagePath, new Uint8Array(bytes), contentType);
    if (!uploaded) return fail(503, 'internal_error', 'The photo could not be stored. Try again.');

    const result = await registerFacePhoto(actor.id, attemptId, { kind, storagePath });
    if (!result.ok) {
      await removeProctorPhotos([storagePath]);
      return quizFailureResponse(result);
    }
    return Response.json({ data: result.value }, { status: 201 });
  } catch {
    return serverError();
  }
}

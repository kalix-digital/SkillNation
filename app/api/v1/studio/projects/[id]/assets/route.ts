import { isSameOrigin } from '@/lib/http/origin';
import { enforceRateLimit, STUDIO_UPLOAD_RULE } from '@/lib/rate-limit';
import { fail, ok, serverError } from '@/lib/http/response';
import { MAX_UPLOAD_BYTES, listStudioAssets, uploadStudioAsset } from '@/modules/studio';
import { requireStudioUser, studioRouteFailure } from '../../../respond';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ id: string }> };

/** GET /api/v1/studio/projects/{id}/assets — list own project assets (SN-API-174 read side). */
export async function GET(request: Request, { params }: Params): Promise<Response> {
  try {
    const auth = await requireStudioUser(request);
    if ('response' in auth) return auth.response;
    const { id } = await params;
    const result = await listStudioAssets(auth.actor.id, id);
    const failure = studioRouteFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value);
  } catch {
    return serverError();
  }
}

/**
 * POST /api/v1/studio/projects/{id}/assets (SN-API-174, SN-FS-STU-001 F15–F16).
 * Multipart form with `file` (PNG/JPEG/WebP), `kind` (`upload` or `reference`) and
 * `rightsAttested=true`. The signature is checked, metadata stripped and the object stored
 * privately; only asset metadata and a 5-minute signed URL are returned.
 */
export async function POST(request: Request, { params }: Params): Promise<Response> {
  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');
    const auth = await requireStudioUser(request);
    if ('response' in auth) return auth.response;
    const limited = await enforceRateLimit(
      [{ namespace: 'studio-upload', subject: auth.actor.id }],
      STUDIO_UPLOAD_RULE,
    );
    if (limited) return limited;
    const form = await request.formData().catch(() => null);
    if (!form) {
      return fail(422, 'validation_failed', 'Send the image as multipart form data.');
    }
    const file = form.get('file');
    if (!file || typeof file === 'string' || typeof (file as Blob).arrayBuffer !== 'function') {
      return fail(422, 'validation_failed', 'Choose a PNG, JPEG or WebP image to upload.');
    }
    const blob = file as Blob;
    if (blob.size > MAX_UPLOAD_BYTES) {
      return fail(413, 'validation_failed', 'Images must be 20 MB or smaller.');
    }
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const { id } = await params;
    const kindValue = form.get('kind');
    const rightsValue = form.get('rightsAttested');
    const result = await uploadStudioAsset(auth.actor.id, id, {
      bytes,
      declaredMime: blob.type || null,
      kind: typeof kindValue === 'string' ? kindValue : null,
      rightsAttested: rightsValue === 'true' || rightsValue === 'on' || rightsValue === '1',
    });
    const failure = studioRouteFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return Response.json({ data: result.value }, { status: 201 });
  } catch {
    return serverError();
  }
}

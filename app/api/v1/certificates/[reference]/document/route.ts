import { getActor } from '@/lib/auth/actor';
import { certificateSvg } from '@/lib/certificates/certificate-svg';
import { fail, serverError } from '@/lib/http/response';
import { getMyCertificate } from '@/modules/certificates';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/certificates/{reference}/document (SN-API-092, SN-MOD-014, P8-47).
 *
 * The owner downloads their own certificate as an SVG file. The artwork is generated from the
 * frozen certificate facts, so the download matches the page. A signed-in learner who does not own
 * the certificate gets 404, the same answer as one that does not exist.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ reference: string }> },
): Promise<Response> {
  const { reference } = await params;

  try {
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');

    const certificate = await getMyCertificate(actor.id, reference);
    if (!certificate) return fail(404, 'not_found', 'That certificate does not exist.');

    const svg = certificateSvg({
      reference: certificate.reference,
      learnerName: certificate.learnerName,
      courseTitle: certificate.courseTitle,
      issuedAt: certificate.issuedAt,
      revoked: Boolean(certificate.revokedAt),
    });

    return new Response(svg, {
      status: 200,
      headers: {
        'Content-Type': 'image/svg+xml; charset=utf-8',
        'Content-Disposition': `attachment; filename="${certificate.reference}.svg"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return serverError();
  }
}

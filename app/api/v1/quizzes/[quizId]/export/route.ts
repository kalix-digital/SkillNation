import { getActor } from '@/lib/auth/actor';
import { fail, serverError } from '@/lib/http/response';
import { canAuthorCourses } from '@/lib/instructor/guard';
import { quizFailureResponse } from '@/lib/quiz/failures';
import { buildQuizExport, isQuizExportFormat } from '@/lib/quiz/export';
import { getQuizExportRange } from '@/modules/quiz';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/quizzes/{quizId}/export?format=docx|xlsx|pdf (SN-QZ-001 Phase 1 s7): the quiz
 * results as a Word, Excel or PDF file. The instructor picks the format here.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ quizId: string }> },
): Promise<Response> {
  const { quizId } = await params;
  const search = new URL(request.url).searchParams;
  const format = search.get('format');
  const from = search.get('from');
  const to = search.get('to');

  try {
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');
    if (!canAuthorCourses(actor)) {
      return fail(403, 'instructor_not_approved', 'Instructor access is not active for this account.');
    }
    if (!isQuizExportFormat(format)) {
      return fail(422, 'validation_failed', 'Choose docx, xlsx or pdf as the export format.', {
        format: 'Choose docx, xlsx or pdf.',
      });
    }

    const result = await getQuizExportRange(actor.id, quizId, from, to);
    if (!result.ok) return quizFailureResponse(result);

    const file = buildQuizExport(result.value, format);
    const bytes = new Uint8Array(file.body.byteLength);
    bytes.set(file.body);
    return new Response(bytes, {
      status: 200,
      headers: {
        'Content-Type': file.contentType,
        'Content-Disposition': `attachment; filename="${file.filename}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return serverError();
  }
}

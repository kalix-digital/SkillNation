import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getPageActor } from '@/lib/auth/page-actor';
import { canAuthorCourses } from '@/lib/instructor/guard';
import { listCategories } from '@/modules/admin';
import { createOwnedCourse } from '../actions';

export const metadata = { title: 'New course' };

/** SN-FS-CM-F01's R2 half: create an instructor-owned draft (SN-API-043). */
export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const FIELD = 'mt-1 w-full rounded border border-line-strong bg-surface-raised px-3 py-2 text-sm';
const LABEL = 'text-xs font-medium text-ink-secondary';

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function NewInstructorCoursePage({ searchParams }: { searchParams: SearchParams }) {
  const query = await searchParams;
  const error = first(query.error);

  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/instructor/courses/new');
  if (!canAuthorCourses(actor)) redirect('/instructor');

  const categories = await listCategories(actor.id);
  const active = categories.filter((category) => category.isActive);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      <Link href="/instructor/courses" className="text-sm text-ink-secondary hover:text-ink-primary">
        ← Your courses
      </Link>

      <h1 className="mt-2 text-3xl font-semibold tracking-tight">New course</h1>
      <p className="mt-2 text-sm text-ink-secondary">
        Start with the essentials. Everything else — the description, outcomes, curriculum and lessons —
        is added in the editor, and saves as you work.
      </p>

      {error && (
        <p role="alert" className="mt-4 text-sm text-ink-secondary">
          {error}
        </p>
      )}

      {active.length === 0 ? (
        <p className="mt-6 rounded-card border border-surface-line p-5 text-sm text-ink-secondary">
          No category has been opened yet. A course needs one, so authoring opens as soon as the
          catalogue has an active category.
        </p>
      ) : (
        <form action={createOwnedCourse} className="mt-6 grid gap-4 rounded-card border border-surface-line p-5 sm:grid-cols-2">
          <label className="sm:col-span-2">
            <span className={LABEL}>Title</span>
            <input name="title" required minLength={5} maxLength={120} className={FIELD} />
            <span className="mt-1 block text-xs text-ink-muted">5–120 characters. This becomes the listing title.</span>
          </label>

          <label>
            <span className={LABEL}>Category</span>
            <select name="categoryId" required className={FIELD}>
              {active.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span className={LABEL}>Level</span>
            <select name="level" defaultValue="beginner" className={FIELD}>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </label>

          <label>
            <span className={LABEL}>Language</span>
            <input
              name="language"
              defaultValue="en"
              required
              pattern="[a-z]{2}(-[A-Z]{2})?"
              className={FIELD}
            />
          </label>

          <fieldset className="grid gap-2 rounded border border-surface-line/70 p-3 sm:col-span-2">
            <legend className="px-1 text-xs font-medium text-ink-secondary">
              Assessment and certificate (optional)
            </legend>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="quizEnabled" className="h-4 w-4 accent-violet-accent" />
              Add a final quiz to this course
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="certificateEnabled" className="h-4 w-4 accent-violet-accent" />
              Issue a certificate when the course is completed
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="certificateRequiresQuiz" className="h-4 w-4 accent-violet-accent" />
              The certificate needs a passed quiz
            </label>
          </fieldset>

          <div className="sm:col-span-2">
            <p className="text-xs text-ink-muted">
              Instructor courses are free for now. A course manager can set a price later, when paid
              access opens.
            </p>
            <button type="submit" className="btn-primary mt-3">
              Create draft
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

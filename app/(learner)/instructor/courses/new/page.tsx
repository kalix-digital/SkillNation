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

const FIELD =
  'mt-1 w-full rounded-xl border border-line-strong bg-surface-base px-4 py-2.5 text-sm text-ink-primary';
const LABEL = 'text-xs font-semibold uppercase tracking-wide text-ink-muted';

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
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
      <Link
        href="/instructor/courses"
        className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-surface-raised/70 px-4 py-2 text-xs font-semibold text-ink-secondary transition-colors hover:text-ink-primary"
      >
        ← Your courses
      </Link>

      <section className="relative mt-4 overflow-hidden rounded-3xl border border-white/10 bg-[linear-gradient(115deg,#0D0F1D_0%,#1C1038_52%,#2E1A5E_100%)] p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[radial-gradient(circle,rgba(255,122,24,0.4)_0%,rgba(10,10,15,0)_70%)]"
        />
        <div className="relative z-10">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-accent">Instructor</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">New course</h1>
          <p className="mt-2 max-w-lg text-sm leading-relaxed text-white/75">
            Start with the essentials. Everything else — the description, outcomes, curriculum and
            lessons — is added in the editor, and saves as you work.
          </p>
        </div>
      </section>

      {error && (
        <p role="alert" className="mt-4 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {error}
        </p>
      )}

      {active.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-white/10 bg-surface-raised/80 p-6 text-sm text-ink-secondary">
          No category has been opened yet. A course needs one, so authoring opens as soon as the
          catalogue has an active category.
        </p>
      ) : (
        <form
          action={createOwnedCourse}
          className="mt-6 grid gap-5 rounded-2xl border border-white/10 bg-surface-raised/80 p-5 sm:grid-cols-2 sm:p-6"
        >
          <label className="sm:col-span-2">
            <span className={LABEL}>Title</span>
            <input name="title" required minLength={5} maxLength={120} className={FIELD} />
            <span className="mt-1 block text-xs text-ink-muted">
              5–120 characters. This becomes the listing title.
            </span>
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

          <fieldset className="grid gap-3 rounded-2xl border border-white/10 bg-surface-base/50 p-4 sm:col-span-2">
            <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Assessment and certificate (optional)
            </legend>
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" name="quizEnabled" className="mt-0.5 h-4 w-4 accent-violet-accent" />
              <span>Add a final quiz to this course</span>
            </label>
            <label className="flex items-start gap-3 text-sm">
              <input
                type="checkbox"
                name="certificateEnabled"
                className="mt-0.5 h-4 w-4 accent-violet-accent"
              />
              <span>Issue a certificate when the course is completed</span>
            </label>
            <label className="flex items-start gap-3 text-sm">
              <input
                type="checkbox"
                name="certificateRequiresQuiz"
                className="mt-0.5 h-4 w-4 accent-violet-accent"
              />
              <span>The certificate needs a passed quiz</span>
            </label>
          </fieldset>

          <div className="sm:col-span-2">
            <p className="text-xs text-ink-muted">
              Instructor courses are free for now. A course manager can set a price later, when paid
              access opens.
            </p>
            <button
              type="submit"
              className="mt-4 inline-flex items-center justify-center gap-2 rounded-full bg-[linear-gradient(120deg,#FFA53D_0%,#F05A0B_100%)] px-6 py-3 text-sm font-bold text-white shadow-lg shadow-black/25 transition-transform duration-200 hover:-translate-y-0.5"
            >
              Create draft <span aria-hidden="true">→</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

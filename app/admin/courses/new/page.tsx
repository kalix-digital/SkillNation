import Link from 'next/link';
import { redirect } from 'next/navigation';
import { addCourse } from '../../actions';
import { AdminPageHeader } from '@/components/admin/admin-ui';
import { canAuthor } from '@/lib/admin/guard';
import { getPageActor } from '@/lib/auth/page-actor';
import { listCategories } from '@/modules/admin';

export const metadata = { title: 'New course · Admin' };

/** Create a platform course (SN-FS-CM-F01, SN-FS-ADM-F34). Chapters and lessons follow. */
export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const FIELD = 'mt-1 w-full rounded-xl border border-white/10 bg-surface-base/60 px-3 py-2 text-sm';
const LABEL = 'text-xs font-medium text-ink-secondary';

export default async function NewCoursePage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const error = Array.isArray(params.error) ? params.error[0] : params.error;

  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/admin/courses/new');
  if (!canAuthor(actor)) redirect('/admin/courses?error=forbidden');

  const categories = (await listCategories(actor.id)).filter((category) => category.isActive);

  return (
    <>
      <Link href="/admin/courses" className="text-sm text-ink-secondary hover:text-ink-primary">
        ← Courses
      </Link>
      <div className="mt-4">
        <AdminPageHeader
          title="New course"
          description="The course is created as a draft owned by SkillNation. Add chapters and lessons next, then publish it from the courses list."
        />
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {error}
        </p>
      )}

      <form action={addCourse} className="mt-6 max-w-2xl rounded-2xl border border-white/10 bg-surface-raised/80 p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="sm:col-span-2">
            <span className={LABEL}>Title</span>
            <input name="title" required minLength={5} maxLength={120} className={FIELD} />
          </label>

          <label>
            <span className={LABEL}>Category</span>
            <select name="categoryId" required className={FIELD} defaultValue="">
              <option value="" disabled>
                Choose a category
              </option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span className={LABEL}>Level</span>
            <select name="level" required className={FIELD} defaultValue="beginner">
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </label>

          <label>
            <span className={LABEL}>Language</span>
            <input name="language" defaultValue="en" required pattern="[a-z]{2}(-[A-Z]{2})?" className={FIELD} />
            <span className="mt-1 block text-xs text-ink-muted">For example en or en-NG.</span>
          </label>

          <fieldset className="grid gap-2 rounded-xl border border-white/10 bg-surface-base/40 p-3 sm:col-span-2">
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
        </div>

        <button type="submit" className="btn-primary mt-5" disabled={categories.length === 0}>
          Create draft
        </button>
        {categories.length === 0 && (
          <p className="mt-2 text-xs text-ink-muted">
            Add an active category first — every course belongs to one.
          </p>
        )}
      </form>
    </>
  );
}

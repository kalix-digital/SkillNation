'use client';

import type { AuthoringCourse } from '@/modules/authoring';
import { SaveIndicator, useAutosave } from './autosave';

const FIELD =
  'mt-1 w-full rounded-xl border border-line-strong bg-surface-base px-4 py-2.5 text-sm text-ink-primary';
const LABEL = 'text-xs font-semibold uppercase tracking-wide text-ink-muted';

/** Textareas hold one item per line, matching the API's list shape (SN-FS-CM §7). */
function patchFor(name: string, value: string): Record<string, unknown> {
  if (name === 'outcomes' || name === 'requirements') {
    return {
      [name]: value
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
    };
  }
  return { [name]: value };
}

/**
 * F02's metadata, autosaved per field (F11). Sending only the edited field keeps a half-typed title
 * from blocking an unrelated edit; a rejected value is reported in the save state instead of being
 * silently dropped.
 */
export function CourseMetadataForm({
  course,
  categories,
  editable,
}: {
  course: AuthoringCourse;
  categories: { id: string; name: string }[];
  editable: boolean;
}): React.JSX.Element {
  const { state, message, save } = useAutosave(`/api/v1/instructor/courses/${course.id}`);

  return (
    <form
      onSubmit={(event) => event.preventDefault()}
      onChange={(event) => {
        // The change bubbles from the field to the form; only named controls carry a column.
        const target = event.target as unknown as {
          name?: string;
          type?: string;
          value?: unknown;
          checked?: boolean;
        };
        if (!target.name) return;
        // P8-47: the quiz and certificate switches are checkboxes, saved as booleans.
        if (target.type === 'checkbox') {
          save({ [target.name]: Boolean(target.checked) });
          return;
        }
        if (typeof target.value !== 'string') return;
        save(patchFor(target.name, target.value));
      }}
      className="mt-4 rounded-2xl border border-white/10 bg-surface-raised/80 p-5 sm:p-6"
    >
      <fieldset disabled={!editable} className="grid gap-4 sm:grid-cols-2">
        <label className="sm:col-span-2">
          <span className={LABEL}>Title</span>
          <input
            name="title"
            required
            minLength={5}
            maxLength={120}
            defaultValue={course.title}
            className={FIELD}
          />
        </label>

        <label className="sm:col-span-2">
          <span className={LABEL}>Subtitle</span>
          <input name="subtitle" maxLength={160} defaultValue={course.subtitle ?? ''} className={FIELD} />
        </label>

        <label className="sm:col-span-2">
          <span className={LABEL}>Description</span>
          <textarea
            name="description"
            rows={4}
            maxLength={5000}
            defaultValue={course.description ?? ''}
            className={FIELD}
          />
        </label>

        <label>
          <span className={LABEL}>Category</span>
          <select name="categoryId" defaultValue={course.categoryId} className={FIELD}>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span className={LABEL}>Level</span>
          <select name="level" defaultValue={course.level} className={FIELD}>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
        </label>

        <label>
          <span className={LABEL}>Language</span>
          <input
            name="language"
            defaultValue={course.language}
            required
            pattern="[a-z]{2}(-[A-Z]{2})?"
            className={FIELD}
          />
        </label>

        <label>
          <span className={LABEL}>Thumbnail link</span>
          <input
            name="thumbnailUrl"
            defaultValue={course.thumbnailUrl ?? ''}
            placeholder="https://…"
            className={FIELD}
          />
        </label>

        <label>
          <span className={LABEL}>Promo media link</span>
          <input
            name="promoMediaUrl"
            defaultValue={course.promoMediaUrl ?? ''}
            placeholder="https://…"
            className={FIELD}
          />
        </label>

        <label>
          <span className={LABEL}>Outcomes (one per line)</span>
          <textarea name="outcomes" rows={4} defaultValue={course.outcomes.join('\n')} className={FIELD} />
        </label>

        <label>
          <span className={LABEL}>Requirements (one per line)</span>
          <textarea
            name="requirements"
            rows={4}
            defaultValue={course.requirements.join('\n')}
            className={FIELD}
          />
        </label>
      </fieldset>

      <fieldset
        disabled={!editable}
        className="mt-5 grid gap-3 rounded-2xl border border-white/10 bg-surface-base/50 p-4"
      >
        <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-ink-muted">
          Assessment and certificate (optional)
        </legend>
        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            name="quizEnabled"
            defaultChecked={course.quizEnabled}
            className="mt-0.5 h-4 w-4 accent-violet-accent"
          />
          <span>
            <span className="block font-medium">Add a final quiz to this course</span>
            <span className="block text-xs text-ink-muted">
              A quiz is created for the course and linked to its subject.
            </span>
          </span>
        </label>
        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            name="certificateEnabled"
            defaultChecked={course.certificateEnabled}
            className="mt-0.5 h-4 w-4 accent-violet-accent"
          />
          <span>
            <span className="block font-medium">Issue a certificate when the course is completed</span>
            <span className="block text-xs text-ink-muted">
              The learner receives one certificate per course, listed under My Certificates.
            </span>
          </span>
        </label>
        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            name="certificateRequiresQuiz"
            defaultChecked={course.certificateRequiresQuiz}
            className="mt-0.5 h-4 w-4 accent-violet-accent"
          />
          <span>
            <span className="block font-medium">The certificate needs a passed quiz</span>
            <span className="block text-xs text-ink-muted">
              The certificate is issued when the learner passes the quiz. Needs the quiz and certificate on.
            </span>
          </span>
        </label>
      </fieldset>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-ink-muted">
          Changes save as you type{editable ? '' : ' — this course can no longer be edited'}.
        </p>
        <SaveIndicator state={state} message={message} />
      </div>
    </form>
  );
}

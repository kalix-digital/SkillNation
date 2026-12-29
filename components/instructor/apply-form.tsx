'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { FieldError, fieldA11y, focusFirstInvalid } from '@/components/forms/field-error';
import type { ApplicationPayload } from '@/modules/instructor';

const SUGGESTED_EXPERTISE = ['Project management', 'Digital marketing', 'Web development', 'UI/UX design'];
const MAX_EXPERTISE = 5;
const MAX_LINKS = 5;
const BIO_MIN = 80;
const BIO_MAX = 2000;

const FIELD =
  'mt-1 w-full rounded-xl border border-line-strong bg-surface-base px-4 py-2.5 text-sm text-ink-primary';
const LABEL = 'text-sm font-bold text-ink-primary';
const HINT = 'mt-1 text-xs text-ink-muted';

type Fields = Record<string, string>;

/**
 * The application form (SN-FS-IM-F01, SN-UIS-001 §7).
 *
 * The same limits the API and the SQL function enforce are mirrored here only to keep the counter
 * and the link rows honest; the server remains the authority, and its field errors are rendered
 * through the shared `FieldError` wiring. Consent is a form-level requirement because the endpoint's
 * contract (SN-API-040) has no consent field — the agreement is accepted before the request leaves
 * the browser.
 */
export function ApplyForm({
  initial,
  reviewerNote,
  revision,
}: {
  initial?: ApplicationPayload;
  reviewerNote?: string | null;
  revision?: number;
}) {
  const router = useRouter();
  const [expertise, setExpertise] = useState<string[]>(initial?.expertise ?? []);
  const [customExpertise, setCustomExpertise] = useState('');
  const [biography, setBiography] = useState(initial?.biography ?? '');
  const [links, setLinks] = useState<string[]>(
    initial?.portfolioLinks?.length ? initial.portfolioLinks : [''],
  );
  const [identityReference, setIdentityReference] = useState(initial?.identityReference ?? '');
  const [consent, setConsent] = useState(false);
  const [fields, setFields] = useState<Fields>({});
  const [status, setStatus] = useState<'idle' | 'saving' | 'error'>('idle');
  const [message, setMessage] = useState('');

  function toggleExpertise(area: string) {
    setExpertise((current) => {
      if (current.includes(area)) return current.filter((item) => item !== area);
      if (current.length >= MAX_EXPERTISE) return current;
      return [...current, area];
    });
  }

  function addCustomExpertise() {
    const value = customExpertise.trim();
    if (!value || expertise.length >= MAX_EXPERTISE) return;
    if (expertise.some((item) => item.toLowerCase() === value.toLowerCase())) {
      setCustomExpertise('');
      return;
    }
    setExpertise([...expertise, value]);
    setCustomExpertise('');
  }

  function updateLink(index: number, value: string) {
    setLinks((current) => current.map((link, position) => (position === index ? value : link)));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setFields({});
    setMessage('');

    if (!consent) {
      const next = { consent: 'Accept the Instructor Agreement to apply.' };
      setFields(next);
      setMessage('Please correct the highlighted fields.');
      setStatus('error');
      focusFirstInvalid(form, next);
      return;
    }

    setStatus('saving');
    try {
      const response = await fetch('/api/v1/instructor/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          expertise,
          biography,
          portfolioLinks: links.map((link) => link.trim()).filter(Boolean),
          identityReference,
        }),
      });

      if (response.ok) {
        router.push('/instructor/apply?ok=Application%20submitted');
        router.refresh();
        return;
      }

      const body = (await response.json().catch(() => null)) as
        | { error?: { message?: string; fields?: Fields } }
        | null;
      const next = body?.error?.fields ?? {};
      setFields(next);
      setMessage(body?.error?.message ?? 'Could not submit your application.');
      setStatus('error');
      focusFirstInvalid(form, next);
    } catch {
      setMessage('Could not submit your application. Check your connection and try again.');
      setStatus('error');
    }
  }

  return (
    <form
      onSubmit={submit}
      className="mt-5 space-y-6 rounded-2xl border border-white/10 bg-surface-raised/80 p-5 sm:p-6"
    >
      {reviewerNote && (
        <div className="rounded-xl border border-ember-from/30 bg-ember-from/5 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-ember-from">Reviewer note</p>
          <p className="mt-1 whitespace-pre-line text-sm text-ink-secondary">{reviewerNote}</p>
        </div>
      )}

      <fieldset>
        <legend className={LABEL}>Areas of expertise</legend>
        <p className={HINT}>
          Choose up to five. Pick from the list or add your own ({expertise.length}/{MAX_EXPERTISE} chosen).
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {SUGGESTED_EXPERTISE.map((area) => {
            const checked = expertise.includes(area);
            return (
              <label
                key={area}
                className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  checked
                    ? 'border-violet-accent bg-violet-accent/15 text-ink-primary'
                    : 'border-white/15 text-ink-secondary hover:border-white/30'
                }`}
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={checked}
                  onChange={() => toggleExpertise(area)}
                />
                {area}
              </label>
            );
          })}
        </div>

        {expertise.some((area) => !SUGGESTED_EXPERTISE.includes(area)) && (
          <ul className="mt-3 flex flex-wrap gap-2">
            {expertise
              .filter((area) => !SUGGESTED_EXPERTISE.includes(area))
              .map((area) => (
                <li key={area}>
                  <button
                    type="button"
                    onClick={() => toggleExpertise(area)}
                    className="rounded-full border border-violet-accent bg-violet-accent/15 px-3.5 py-1.5 text-sm font-medium text-ink-primary"
                  >
                    {area} <span aria-hidden="true">×</span>
                    <span className="sr-only">Remove</span>
                  </button>
                </li>
              ))}
          </ul>
        )}

        <div className="mt-3 flex flex-wrap items-end gap-2">
          <div className="min-w-0 flex-1">
            <label htmlFor="customExpertise" className="text-xs text-ink-muted">
              Another area
            </label>
            <input
              id="customExpertise"
              value={customExpertise}
              onChange={(event) => setCustomExpertise(event.target.value)}
              maxLength={60}
              className="mt-1 w-full rounded-xl border border-line-strong bg-surface-base px-4 py-2.5 text-sm"
            />
          </div>
          <button
            type="button"
            onClick={addCustomExpertise}
            disabled={!customExpertise.trim() || expertise.length >= MAX_EXPERTISE}
            className="rounded-full border border-white/15 bg-surface-raised px-5 py-2.5 text-sm font-semibold text-ink-primary transition-colors hover:bg-surface-overlay disabled:opacity-50"
          >
            Add
          </button>
        </div>
        <FieldError field="expertise" message={fields.expertise} />
      </fieldset>

      <div>
        <label htmlFor="biography" className={LABEL}>
          Biography
        </label>
        <textarea
          id="biography"
          name="biography"
          value={biography}
          onChange={(event) => setBiography(event.target.value)}
          maxLength={BIO_MAX}
          minLength={BIO_MIN}
          required
          className="mt-2 min-h-40 w-full rounded-xl border border-line-strong bg-surface-base px-4 py-2.5 text-sm"
          {...fieldA11y('biography', fields.biography)}
        />
        <p className={HINT}>
          {biography.length}/{BIO_MAX} characters · at least {BIO_MIN}
        </p>
        <FieldError field="biography" message={fields.biography} />
      </div>

      <fieldset>
        <legend className={LABEL}>Portfolio links</legend>
        <p className={HINT}>Optional, up to five. Each link needs http:// or https://.</p>
        <div className="mt-3 space-y-2">
          {links.map((link, index) => (
            <div key={index} className="flex flex-wrap items-center gap-2">
              <label htmlFor={`link-${index}`} className="sr-only">
                Portfolio link {index + 1}
              </label>
              <input
                id={`link-${index}`}
                value={link}
                onChange={(event) => updateLink(index, event.target.value)}
                inputMode="url"
                placeholder="https://"
                className="min-w-0 flex-1 rounded-xl border border-line-strong bg-surface-base px-4 py-2.5 text-sm"
              />
              {links.length > 1 && (
                <button
                  type="button"
                  onClick={() => setLinks((current) => current.filter((_, position) => position !== index))}
                  className="rounded-full border border-white/15 bg-surface-raised px-4 py-2 text-xs font-semibold text-ink-primary transition-colors hover:bg-surface-overlay"
                >
                  Remove
                </button>
              )}
            </div>
          ))}
        </div>
        {links.length < MAX_LINKS && (
          <button
            type="button"
            onClick={() => setLinks((current) => [...current, ''])}
            className="mt-3 rounded-full border border-white/15 bg-surface-raised px-4 py-2 text-xs font-semibold text-ink-primary transition-colors hover:bg-surface-overlay"
          >
            Add another link
          </button>
        )}
        <FieldError field="portfolioLinks" message={fields.portfolioLinks} />
      </fieldset>

      <div>
        <label htmlFor="identityReference" className={LABEL}>
          Identity reference
        </label>
        <p id="identityReference-hint" className={HINT}>
          A professional profile URL or a reference we can check. No documents are uploaded in this
          release.
        </p>
        <input
          id="identityReference"
          name="identityReference"
          value={identityReference}
          onChange={(event) => setIdentityReference(event.target.value)}
          maxLength={100}
          minLength={3}
          required
          aria-describedby="identityReference-hint"
          className="mt-2 w-full rounded-xl border border-line-strong bg-surface-base px-4 py-2.5 text-sm"
          {...fieldA11y('identityReference', fields.identityReference)}
        />
        <FieldError field="identityReference" message={fields.identityReference} />
      </div>

      <div>
        <label className="flex items-start gap-3 rounded-xl border border-white/10 bg-surface-base/50 p-4 text-sm">
          <input
            type="checkbox"
            name="consent"
            checked={consent}
            onChange={(event) => setConsent(event.target.checked)}
            className="mt-0.5 h-4 w-4 accent-violet-accent"
            {...fieldA11y('consent', fields.consent)}
          />
          <span>
            I have read and accept the Instructor Agreement, including the commission terms described
            on the teach page.
          </span>
        </label>
        <FieldError field="consent" message={fields.consent} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 rounded-full bg-[linear-gradient(120deg,#FFA53D_0%,#F05A0B_100%)] px-6 py-3 text-sm font-bold text-white shadow-lg shadow-black/25 transition-transform duration-200 hover:-translate-y-0.5 disabled:opacity-60"
          disabled={status === 'saving'}
        >
          {status === 'saving' ? 'Submitting…' : revision ? 'Resubmit application' : 'Submit application'}
          <span aria-hidden="true">→</span>
        </button>
        {message && (
          <p role="status" className="text-sm text-red-400">
            {message}
          </p>
        )}
      </div>
    </form>
  );
}

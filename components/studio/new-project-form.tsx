'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

const MODES: { key: string; name: string; purpose: string }[] = [
  { key: 'create', name: 'Create from text', purpose: 'Describe the design; the Studio plans and builds editable layers.' },
  { key: 'analyse', name: 'Analyse existing', purpose: 'Upload a design and get a professional report with no edit.' },
  { key: 'edit', name: 'Precision edit', purpose: 'Change only chosen regions and keep protected parts unchanged.' },
  { key: 'reference', name: 'Reference-based', purpose: 'Use references tagged layout, colour, typography or photo.' },
  { key: 'consult', name: 'Consultation', purpose: 'Ask for design advice and explanations with no change.' },
];

/**
 * New project form (SN-API-171, SN-UIS-001 §3.11). Sends only title, mode and optional design
 * type; the server sets owner, status and timestamps.
 */
export function NewProjectForm() {
  const router = useRouter();
  const [mode, setMode] = useState('create');
  const [title, setTitle] = useState('');
  const [designType, setDesignType] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      const response = await fetch('/api/v1/studio/projects', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          mode,
          designType: designType.trim() || undefined,
        }),
      });
      const body = (await response.json().catch(() => null)) as {
        data?: { id?: string };
        error?: { message?: string };
      } | null;
      const id = body?.data?.id;
      if (!response.ok || !id) {
        setError(body?.error?.message ?? 'The project could not be created. Please try again.');
        setPending(false);
        return;
      }
      router.push(`/studio/${id}`);
    } catch {
      setError('The project could not be created. Check your connection and try again.');
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-6 space-y-5">
      <fieldset>
        <legend className="text-sm font-bold text-ink-primary">Mode</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {MODES.map((item) => (
            <label
              key={item.key}
              className={`cursor-pointer rounded-xl border p-3 text-sm ${
                mode === item.key ? 'border-violet-accent bg-surface-overlay' : 'border-white/10 bg-surface-raised/60'
              }`}
            >
              <input
                type="radio"
                name="mode"
                value={item.key}
                checked={mode === item.key}
                onChange={() => setMode(item.key)}
                className="sr-only"
              />
              <span className="block font-semibold text-ink-primary">{item.name}</span>
              <span className="mt-1 block text-xs text-ink-secondary">{item.purpose}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="studio-title" className="block text-sm font-bold text-ink-primary">
          Project title
        </label>
        <input
          id="studio-title"
          name="title"
          type="text"
          required
          minLength={1}
          maxLength={120}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          className="mt-1 w-full rounded-xl border border-white/15 bg-surface-raised px-3 py-2 text-sm text-ink-primary"
          placeholder="Ramadan lecture flyer"
        />
      </div>

      <div>
        <label htmlFor="studio-design-type" className="block text-sm font-bold text-ink-primary">
          Design type <span className="font-normal text-ink-muted">(optional)</span>
        </label>
        <input
          id="studio-design-type"
          name="designType"
          type="text"
          maxLength={60}
          value={designType}
          onChange={(event) => setDesignType(event.target.value)}
          className="mt-1 w-full rounded-xl border border-white/15 bg-surface-raised px-3 py-2 text-sm text-ink-primary"
          placeholder="event_flyer"
        />
      </div>

      {error ? (
        <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-sm text-red-100">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="inline-flex items-center rounded-full bg-[linear-gradient(120deg,#FFA53D_0%,#F05A0B_100%)] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60"
      >
        {pending ? 'Creating project…' : 'Create project'}
      </button>
    </form>
  );
}

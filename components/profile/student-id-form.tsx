'use client';

import { useState } from 'react';

/** Choose or change the learner's own student handle (P21-1). */
export function StudentIdForm({ initialHandle }: { initialHandle: string | null }) {
  const isHandle = initialHandle?.startsWith('@') ?? false;
  const [handle, setHandle] = useState(isHandle && initialHandle ? initialHandle.slice(1) : '');
  const [current, setCurrent] = useState(initialHandle);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage(null);
    try {
      const response = await fetch('/api/v1/account/student-id', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ handle }),
      });
      const body = (await response.json().catch(() => ({}))) as {
        data?: { studentId?: string };
        error?: { message?: string };
      };
      if (response.ok && body.data?.studentId) {
        setCurrent(body.data.studentId);
        setHandle(body.data.studentId.slice(1));
        setMessage('Student ID saved.');
        setOk(true);
      } else {
        setMessage(body.error?.message ?? 'Could not save your student ID.');
        setOk(false);
      }
    } catch {
      setMessage('Could not save your student ID.');
      setOk(false);
    }
    setPending(false);
  }

  return (
    <section className="mt-4 rounded-card border border-surface-line bg-surface-raised p-5">
      <h2 className="text-sm font-semibold">Your student ID</h2>
      <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
        Pick a handle you can remember, like @amaka. Share it with your instructor so they can add
        you to a private course. It names you; it is not a password. Your ID stays the same for
        every course.
      </p>
      <form onSubmit={onSubmit} className="mt-4 flex flex-wrap items-end gap-3">
        <label className="min-w-[14rem] flex-1">
          <span className="block text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Handle
          </span>
          <span className="mt-1 flex items-center rounded-xl border border-line-strong bg-surface-base px-3">
            <span aria-hidden="true" className="text-sm text-ink-muted">
              @
            </span>
            <input
              id="profile-student-handle"
              value={handle}
              onChange={(event) => setHandle(event.target.value)}
              minLength={3}
              maxLength={20}
              pattern="[A-Za-z][A-Za-z0-9_]{2,19}"
              autoCapitalize="none"
              autoComplete="off"
              spellCheck={false}
              required
              placeholder="amaka"
              className="w-full bg-transparent px-1.5 py-2 text-sm text-ink-primary outline-none"
            />
          </span>
        </label>
        <button
          type="submit"
          disabled={pending || handle.trim().length === 0}
          className="rounded-full bg-violet-accent px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          {pending ? 'Saving…' : current ? 'Save handle' : 'Set handle'}
        </button>
      </form>
      {current && (
        <p className="mt-3 text-xs text-ink-muted">
          Current student ID:{' '}
          <span className="rounded-md bg-surface-base px-2 py-0.5 font-mono font-semibold tracking-wide text-ink-primary">
            {current}
          </span>
        </p>
      )}
      {message && (
        <p role="status" className={`mt-3 text-sm ${ok ? 'text-emerald-300' : 'text-red-400'}`}>
          {message}
        </p>
      )}
    </section>
  );
}

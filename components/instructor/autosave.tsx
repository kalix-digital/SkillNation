'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * SN-FS-CM-001 §4 F11: drafts save themselves and the state is visible. One debounce window for
 * both the metadata form and each lesson editor, so a burst of typing is one request.
 */
export type SaveState = 'idle' | 'saving' | 'saved' | 'error';

const DELAY_MS = 800;

export function useAutosave(endpoint: string): {
  state: SaveState;
  message: string;
  save: (body: unknown) => void;
} {
  const [state, setState] = useState<SaveState>('idle');
  const [message, setMessage] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Only the newest request may change the indicator, so a slow earlier save cannot overwrite a
  // later one's answer.
  const sequence = useRef(0);

  const send = useCallback(
    async (body: unknown, id: number): Promise<void> => {
      setState('saving');
      setMessage('');
      try {
        const response = await fetch(endpoint, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        });

        if (id !== sequence.current) return;

        if (!response.ok) {
          const payload = (await response.json().catch(() => null)) as {
            error?: { message?: string };
          } | null;
          setState('error');
          setMessage(payload?.error?.message ?? 'That change could not be saved.');
          return;
        }

        setState('saved');
      } catch {
        if (id !== sequence.current) return;
        setState('error');
        setMessage('Could not reach the server. The next edit will try again.');
      }
    },
    [endpoint],
  );

  const save = useCallback(
    (body: unknown): void => {
      if (timer.current) clearTimeout(timer.current);
      const id = ++sequence.current;
      timer.current = setTimeout(() => {
        void send(body, id);
      }, DELAY_MS);
    },
    [send],
  );

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  return { state, message, save };
}

export function SaveIndicator({ state, message }: { state: SaveState; message: string }): React.JSX.Element {
  const text =
    state === 'saving'
      ? 'Saving…'
      : state === 'saved'
        ? 'All changes saved'
        : state === 'error'
          ? message || 'Not saved.'
          : '';

  return (
    <p
      role="status"
      aria-live="polite"
      className={`text-xs ${state === 'error' ? 'text-ember-from' : 'text-ink-muted'}`}
    >
      {text}
    </p>
  );
}

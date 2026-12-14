'use client';

import { useId, useState } from 'react';
import { AuthIcon, type AuthIconName } from './auth-icons';

/**
 * One field of the mock's form card: a rounded dark box with the icon on the left and either a
 * reveal button (password) or nothing on the right.
 *
 * The label is visually hidden, so the field still has an accessible name, and the error is tied
 * to the input with `aria-describedby`, so a screen reader reads why it was refused
 * (SN-A11Y-001). The form owns the values; this component owns only the reveal state.
 */
export function AuthField({
  label,
  name,
  type = 'text',
  icon,
  placeholder,
  autoComplete,
  required = true,
  minLength,
  maxLength,
  error,
  hint,
  inputRef,
  defaultValue,
}: {
  label: string;
  name: string;
  type?: 'text' | 'email' | 'password';
  icon: AuthIconName;
  placeholder: string;
  autoComplete?: string;
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  error?: string;
  hint?: string;
  inputRef?: React.Ref<HTMLInputElement>;
  defaultValue?: string;
}) {
  const generatedId = useId();
  const id = `${name}-${generatedId}`;
  const [revealed, setRevealed] = useState(false);
  const isPassword = type === 'password';
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(' ') || undefined;

  return (
    <div>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <div
        className={`flex items-center gap-3 rounded-2xl border bg-surface-overlay/40 px-4 py-3 transition-colors focus-within:border-violet-accent/70 ${
          error ? 'border-red-400/70' : 'border-white/10'
        }`}
      >
        <span aria-hidden="true" className="shrink-0 text-ink-muted">
          <AuthIcon name={icon} className="h-5 w-5" />
        </span>
        <input
          ref={inputRef}
          id={id}
          name={name}
          type={isPassword && !revealed ? 'password' : isPassword ? 'text' : type}
          placeholder={placeholder}
          autoComplete={autoComplete}
          required={required}
          minLength={minLength}
          maxLength={maxLength}
          defaultValue={defaultValue}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className="min-w-0 flex-1 bg-transparent text-sm text-ink-primary outline-none placeholder:text-ink-muted"
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setRevealed((value) => !value)}
            aria-label={revealed ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
            aria-pressed={revealed}
            className="shrink-0 rounded-full p-1 text-ink-muted transition-colors hover:text-ink-primary"
          >
            <AuthIcon name={revealed ? 'eyeOff' : 'eye'} className="h-5 w-5" />
          </button>
        )}
      </div>
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 px-1 text-xs text-ink-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1.5 px-1 text-xs text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}

/** The card's primary action: the mock's orange-to-violet bar. */
export function AuthSubmit({ pending, children }: { pending: boolean; children: React.ReactNode }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="flex w-full items-center justify-center gap-2 rounded-full bg-[linear-gradient(95deg,#FF7A18_0%,#C026D3_55%,#7C3AED_100%)] px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-violet-accent/25 transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:translate-y-0"
    >
      {children}
    </button>
  );
}

'use client';

import { useState } from 'react';
import { FieldError, fieldA11y, focusFirstInvalid } from '../forms/field-error';

type Fields = { name?: string; email?: string; subject?: string; message?: string };

/** The subjects the support inbox can route; the stored value is the label itself. */
const SUBJECTS = [
  'General enquiry',
  'Course or lesson help',
  'Payment or refund',
  'Instructor application',
  'Technical problem',
  'Report a resource',
  'Something else',
] as const;

function FieldIcon({ name, align = 'center' }: { name: 'user' | 'mail' | 'grid' | 'message'; align?: 'center' | 'top' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`pointer-events-none absolute left-3.5 h-4 w-4 text-ink-muted ${
        align === 'top' ? 'top-4' : 'top-1/2 -translate-y-1/2'
      }`}
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      {name === 'user' && (
        <>
          <circle cx="12" cy="8" r="3.5" />
          <path strokeLinecap="round" d="M4.5 20a7.5 7.5 0 0 1 15 0" />
        </>
      )}
      {name === 'mail' && (
        <>
          <rect x="3" y="5.5" width="18" height="13" rx="2.5" />
          <path strokeLinecap="round" strokeLinejoin="round" d="m4 7 8 6 8-6" />
        </>
      )}
      {name === 'grid' && (
        <>
          <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
          <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
          <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
          <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
        </>
      )}
      {name === 'message' && (
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M20.5 12a8 8 0 0 1-8 8H4.5l2-3.2A8 8 0 1 1 20.5 12Z"
        />
      )}
    </svg>
  );
}

const INPUT_CLASS =
  'mt-2 w-full rounded-xl border border-white/10 bg-surface-overlay/70 py-3 pl-11 pr-4 text-sm text-ink-primary placeholder:text-ink-muted focus:border-violet-accent/60 focus:outline-none';
const LABEL_CLASS = 'text-sm font-semibold text-ink-primary';

export function ContactForm({ reportSlug = '' }: { reportSlug?: string }) {
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [reference, setReference] = useState('');
  const [message, setMessage] = useState('');
  const [fields, setFields] = useState<Fields>({});

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus('sending');
    setMessage('');
    setFields({});

    const form = event.currentTarget;
    const data = new FormData(form);
    const payload = {
      name: String(data.get('name') ?? ''),
      email: String(data.get('email') ?? ''),
      subject: String(data.get('subject') ?? ''),
      message: String(data.get('message') ?? ''),
      website: String(data.get('website') ?? ''), // honeypot
    };

    try {
      const response = await fetch('/api/v1/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = (await response.json().catch(() => null)) as
        | { data?: { reference?: string }; error?: { message?: string; fields?: Fields } }
        | null;

      if (response.ok) {
        setReference(body?.data?.reference ?? '');
        setStatus('sent');
        form.reset();
        return;
      }

      setFields(body?.error?.fields ?? {});
      setMessage(body?.error?.message ?? 'Could not send your message. Please try again.');
      setStatus('error');
      focusFirstInvalid(form, body?.error?.fields ?? {});
    } catch {
      setMessage('Could not send your message. Check your connection and try again.');
      setStatus('error');
    }
  }

  if (status === 'sent') {
    return (
      <div
        id="message-sent"
        className="rounded-2xl border border-white/10 bg-surface-raised/80 p-6 sm:p-8"
        role="status"
      >
        <h2 className="text-xl font-bold text-ink-primary">Message received</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
          Thanks for getting in touch. Your reference ID is{' '}
          <span className="font-semibold text-ink-primary">{reference}</span>. We aim to respond within 2
          business days.
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={submit}
      className="rounded-2xl border border-white/10 bg-surface-raised/80 p-6 sm:p-8"
      noValidate
    >
      <div className="flex items-start gap-4">
        <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-tile-violet text-white shadow-lg shadow-black/25">
          <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true" fill="currentColor">
            <path d="M21.4 3.1 2.9 10.2c-.9.3-.9 1.5.1 1.7l4.6 1.3 1.8 5.3c.3.9 1.4 1.1 1.9.3l2.3-3.3 4.6 3.3c.7.5 1.7.1 1.9-.7l3-13.9c.2-.9-.7-1.6-1.7-1.1ZM9.4 14.2l8.2-6.9-6.6 7.7-.4 3.2-1.2-4Z" />
          </svg>
        </span>
        <div>
          <h2 id="send-message" className="text-xl font-bold tracking-tight text-ink-primary">
            Send Us a Message
          </h2>
          <p className="mt-1 text-sm text-ink-secondary">
            Fill out the form below and we&apos;ll get back to you shortly.
          </p>
        </div>
      </div>

      {reportSlug && (
        <p className="mt-4 rounded-xl border border-violet-accent/30 bg-violet-accent/10 px-4 py-3 text-sm text-ink-secondary">
          Reporting Library resource:{' '}
          <span className="font-semibold text-ink-primary">{reportSlug}</span>
        </p>
      )}

      <div className="hidden" aria-hidden="true">
        <label htmlFor="website">Website</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="name" className={LABEL_CLASS}>
            Your Name <span className="text-ember-to">*</span>
          </label>
          <div className="relative">
            <FieldIcon name="user" />
            <input
              id="name"
              name="name"
              required
              minLength={2}
              maxLength={80}
              autoComplete="name"
              placeholder="Enter your name"
              className={INPUT_CLASS}
              {...fieldA11y('name', fields.name)}
            />
          </div>
          <FieldError field="name" message={fields.name} />
        </div>

        <div>
          <label htmlFor="email" className={LABEL_CLASS}>
            Email Address <span className="text-ember-to">*</span>
          </label>
          <div className="relative">
            <FieldIcon name="mail" />
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="Enter your email"
              className={INPUT_CLASS}
              {...fieldA11y('email', fields.email)}
            />
          </div>
          <FieldError field="email" message={fields.email} />
        </div>

        <div>
          <label htmlFor="subject" className={LABEL_CLASS}>
            Subject <span className="text-ember-to">*</span>
          </label>
          <div className="relative">
            <FieldIcon name="grid" />
            <select
              id="subject"
              name="subject"
              required
              defaultValue={reportSlug ? 'Report a resource' : ''}
              className={`${INPUT_CLASS} appearance-none`}
              {...fieldA11y('subject', fields.subject)}
            >
              <option value="" disabled>
                Select a subject
              </option>
              {SUBJECTS.map((subject) => (
                <option key={subject} value={subject}>
                  {subject}
                </option>
              ))}
            </select>
            <svg
              viewBox="0 0 24 24"
              className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="m6 9 6 6 6-6" />
            </svg>
          </div>
          <FieldError field="subject" message={fields.subject} />
        </div>

        <div>
          <label htmlFor="message" className={LABEL_CLASS}>
            Message <span className="text-ember-to">*</span>
          </label>
          <div className="relative">
            <FieldIcon name="message" align="top" />
            <textarea
              id="message"
              name="message"
              required
              minLength={10}
              maxLength={2000}
              placeholder="Type your message here..."
              defaultValue={reportSlug ? `I want to report this Library resource: ${reportSlug}\n\nReason: ` : ''}
              className={`${INPUT_CLASS} min-h-[9.5rem] resize-y`}
              {...fieldA11y('message', fields.message)}
            />
          </div>
          <FieldError field="message" message={fields.message} />
        </div>
      </div>

      {status === 'error' && message && (
        <p role="alert" className="mt-5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {message}
        </p>
      )}

      <button
        type="submit"
        disabled={status === 'sending'}
        className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-ember-gradient px-6 py-3.5 text-sm font-bold text-surface-base shadow-lg shadow-ember-to/20 transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {status === 'sending' ? 'Sending…' : 'Send Message'}
        {status !== 'sending' && (
          <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="currentColor">
            <path d="M21.4 3.1 2.9 10.2c-.9.3-.9 1.5.1 1.7l4.6 1.3 1.8 5.3c.3.9 1.4 1.1 1.9.3l2.3-3.3 4.6 3.3c.7.5 1.7.1 1.9-.7l3-13.9c.2-.9-.7-1.6-1.7-1.1Z" />
          </svg>
        )}
      </button>
    </form>
  );
}

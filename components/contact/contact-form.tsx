'use client';

import { useState } from 'react';
import { FieldError, fieldA11y, focusFirstInvalid } from '../forms/field-error';

type Fields = { name?: string; email?: string; subject?: string; message?: string };

export function ContactForm() {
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
      <div className="mt-8 rounded-card border border-surface-line bg-surface-raised p-6" role="status">
        <h2 className="text-lg font-semibold">Message received</h2>
        <p className="mt-2 text-sm text-ink-secondary">
          Thanks for getting in touch. Your reference ID is <span className="font-medium text-ink-primary">{reference}</span>.
          We aim to respond within 2 business days.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-8 space-y-4 rounded-card border border-surface-line bg-surface-raised p-6" noValidate>
      <div className="hidden" aria-hidden="true">
        <label htmlFor="website">Website</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div>
        <label htmlFor="name" className="text-sm font-medium">Full name</label>
        <input id="name" name="name" required minLength={2} maxLength={80}
          className="mt-2 w-full rounded-xl border border-line-strong bg-surface-raised px-4 py-2.5 text-sm"
          {...fieldA11y('name', fields.name)} />
        <FieldError field="name" message={fields.name} />
      </div>

      <div>
        <label htmlFor="email" className="text-sm font-medium">Email</label>
        <input id="email" name="email" type="email" required
          className="mt-2 w-full rounded-xl border border-line-strong bg-surface-raised px-4 py-2.5 text-sm"
          {...fieldA11y('email', fields.email)} />
        <FieldError field="email" message={fields.email} />
      </div>

      <div>
        <label htmlFor="subject" className="text-sm font-medium">Subject</label>
        <input id="subject" name="subject" required minLength={3} maxLength={120}
          className="mt-2 w-full rounded-xl border border-line-strong bg-surface-raised px-4 py-2.5 text-sm"
          {...fieldA11y('subject', fields.subject)} />
        <FieldError field="subject" message={fields.subject} />
      </div>

      <div>
        <label htmlFor="message" className="text-sm font-medium">Message</label>
        <textarea id="message" name="message" required minLength={10} maxLength={2000}
          className="mt-2 min-h-36 w-full rounded-xl border border-line-strong bg-surface-raised px-4 py-2.5 text-sm"
          {...fieldA11y('message', fields.message)} />
        <FieldError field="message" message={fields.message} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="btn-primary !py-2.5" disabled={status === 'sending'}>
          {status === 'sending' ? 'Sending…' : 'Send message'}
        </button>
        {status === 'error' && message && <p role="alert" className="text-sm text-red-400">{message}</p>}
      </div>
    </form>
  );
}

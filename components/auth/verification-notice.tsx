import Link from 'next/link';
import { ResendVerification } from './resend-verification';

/** Blocking notice for an unverified account (PRD US-02: no access to protected areas). */
export function VerificationNotice({
  email,
  heading,
  body,
}: {
  email: string;
  heading: string;
  body: string;
}) {
  return (
    <div className="rounded-card border border-surface-line bg-surface-raised p-8 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">{heading}</h1>
      <p className="mx-auto mt-3 max-w-md text-sm text-ink-secondary">{body}</p>
      <div className="mt-5 flex justify-center">
        <ResendVerification email={email} />
      </div>
      <Link className="mt-4 inline-block text-sm text-ink-muted underline" href="/dashboard">
        Back to dashboard
      </Link>
    </div>
  );
}

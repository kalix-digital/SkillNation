import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { formatCertificateDate } from '@/lib/certificates/certificate-svg';
import { verifyCertificate } from '@/modules/certificates';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Verify certificate' };

/**
 * Public certificate verification (SN-MOD-014, SN-FR-006, SN-API-091, P8-47).
 *
 * Shows only the facts the specification allows: learner name, course, issue date, issuer, the
 * reference and the revoked state. The account and course identifiers stay in the database.
 */
export default async function VerifyCertificatePage({
  params,
}: {
  params: Promise<{ reference: string }>;
}) {
  const { reference } = await params;
  const certificate = await verifyCertificate(reference);
  if (!certificate) notFound();

  const valid = !certificate.revokedAt;

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 sm:py-16">
      <section className="rounded-3xl border border-white/10 bg-surface-raised/80 p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
          SkillNation certificate verification
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-extrabold tracking-tight">Certificate of Completion</h1>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
              valid ? 'bg-[#34D399]/15 text-[#34D399]' : 'bg-red-500/15 text-red-300'
            }`}
          >
            {valid ? 'Valid' : 'Revoked'}
          </span>
        </div>
        <p className="mt-3 text-sm text-ink-secondary">
          {valid
            ? 'This certificate is valid and was issued by SkillNation.'
            : 'This certificate has been revoked and is no longer valid.'}
        </p>

        <dl className="mt-6 divide-y divide-white/5 rounded-2xl border border-white/10 px-4">
          <div className="flex flex-wrap items-center justify-between gap-2 py-3">
            <dt className="text-xs text-ink-muted">Awarded to</dt>
            <dd className="text-sm font-bold">{certificate.learnerName}</dd>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 py-3">
            <dt className="text-xs text-ink-muted">Course</dt>
            <dd className="text-right text-sm font-bold">{certificate.courseTitle}</dd>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 py-3">
            <dt className="text-xs text-ink-muted">Issued</dt>
            <dd className="text-sm font-semibold">{formatCertificateDate(certificate.issuedAt)}</dd>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 py-3">
            <dt className="text-xs text-ink-muted">Issuer</dt>
            <dd className="text-sm font-semibold">{certificate.issuerName}</dd>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 py-3">
            <dt className="text-xs text-ink-muted">Certificate ID</dt>
            <dd className="break-all text-sm font-semibold">{certificate.reference}</dd>
          </div>
        </dl>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/courses" className="btn-primary !py-2.5">
            Explore courses
          </Link>
          <Link href="/" className="btn-ghost !py-2.5">
            Back to SkillNation
          </Link>
        </div>
      </section>
    </div>
  );
}

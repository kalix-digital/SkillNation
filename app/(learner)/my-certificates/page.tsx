import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { CertificatePreview } from '@/components/certificates/certificate-preview';
import { getPageActor } from '@/lib/auth/page-actor';
import { formatCertificateDate } from '@/lib/certificates/certificate-svg';
import { listMyCertificates } from '@/modules/certificates';

export const metadata = { title: 'My Certificates' };

/**
 * My Certificates (Product Owner's sample `My_certificate_page.png`, 17 December 2026; SN-MOD-014,
 * SN-FR-023, SN-FR-120…124, P8-47).
 *
 * The page follows the sample in order: the purple "My Certificates" banner with the Keep Learning
 * button, the four counters (Total, Verified, Earned and Last Awarded), then the card grid. Every
 * figure and every card comes from the certificates issued to this learner; the sample's filter
 * dropdown is not drawn because it would filter nothing (one page holds them all).
 */
export const dynamic = 'force-dynamic';

function StatCard({
  label,
  value,
  tone,
  icon,
  foot,
}: {
  label: string;
  value: string;
  tone: string;
  icon: React.ReactNode;
  foot: string;
}) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-surface-raised/80 p-4">
      <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-white ${tone}`}>
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-xs text-ink-secondary">{label}</span>
        <span className="block truncate text-2xl font-extrabold tracking-tight">{value}</span>
        <span className="mt-0.5 block text-[11px] text-ink-muted">{foot}</span>
      </span>
    </div>
  );
}

export default async function MyCertificatesPage() {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/my-certificates');

  const certificates = await listMyCertificates(actor.id);
  const total = certificates.length;
  const verified = certificates.filter((certificate) => !certificate.revokedAt).length;
  const lastAwarded = certificates[0]?.issuedAt ?? null;

  const ribbon = (
    <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="12" cy="9" r="5.5" />
      <path strokeLinecap="round" strokeLinejoin="round" d="m8.6 13.8-1.6 6.2 5-2.6 5 2.6-1.6-6.2" />
      <path strokeLinecap="round" strokeLinejoin="round" d="m10 9 1.4 1.4L14 7.8" />
    </svg>
  );
  const check = (
    <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2">
      <path strokeLinecap="round" strokeLinejoin="round" d="m5 12.5 4.5 4.5L19 7" />
    </svg>
  );
  const star = (
    <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true" fill="currentColor">
      <path d="m12 3 2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 16.9 6.6 19.8l1.1-6.1L3.2 9.4l6.1-.8L12 3Z" />
    </svg>
  );
  const calendar = (
    <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="4" y="5.5" width="16" height="14" rx="2.5" />
      <path strokeLinecap="round" d="M4 10h16M8.5 3.5v4M15.5 3.5v4M8 14h2m4 0h2" />
    </svg>
  );
  const trophy = (
    <svg viewBox="0 0 24 24" className="h-5 w-5 text-[#FBBF24]" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="M8 21h8m-4-4v4m-5-17h10v5a5 5 0 0 1-10 0V4Zm10 1h3a1 1 0 0 1 1 1 4 4 0 0 1-4 4M7 5H4a1 1 0 0 0-1 1 4 4 0 0 0 4 4" />
    </svg>
  );
  const download = (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v11m0 0 4-4m-4 4-4-4M5 20h14" />
    </svg>
  );

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-6 sm:px-6 sm:py-8">
      <section
        aria-label="My certificates"
        className="relative overflow-hidden rounded-3xl border border-white/10 bg-[linear-gradient(115deg,#0D0F1D_0%,#1C1038_52%,#2E1A5E_100%)]"
      >
        <div className="pointer-events-none absolute inset-y-0 left-0 hidden w-[34%] sm:block">
          <Image
            src="/images/certificates-hero.jpg"
            alt=""
            fill
            priority
            sizes="(min-width: 640px) 34vw, 92vw"
            className="object-cover object-left opacity-95 [mask-image:linear-gradient(to_right,black_50%,transparent_100%)]"
          />
        </div>
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-5 p-6 sm:pl-[36%] sm:p-8">
          <div className="min-w-0">
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              My <span className="text-[#FBBF24]">Certificates</span>
            </h1>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-white/80">
              Your achievements, proudly displayed.
            </p>
          </div>
          <Link
            href="/my-courses"
            className="inline-flex items-center gap-2 rounded-full bg-[linear-gradient(120deg,#A855F7_0%,#6D28D9_100%)] px-5 py-3 text-sm font-bold text-white shadow-lg shadow-black/25 transition-transform duration-200 hover:-translate-y-0.5"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="currentColor">
              <path d="M8 5.5v13l11-6.5-11-6.5Z" />
            </svg>
            Keep Learning
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </section>

      <div className="mt-6 grid gap-4 min-[520px]:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Certificates"
          value={String(total)}
          tone="bg-[linear-gradient(140deg,#A855F7_0%,#6D28D9_100%)]"
          icon={ribbon}
          foot="All certificates on this account"
        />
        <StatCard
          label="Verified Certificates"
          value={String(verified)}
          tone="bg-[linear-gradient(140deg,#34D399_0%,#0E9F5B_100%)]"
          icon={check}
          foot="Valid and verifiable"
        />
        <StatCard
          label="Certificates Earned"
          value={String(total)}
          tone="bg-[linear-gradient(140deg,#FBBF24_0%,#F59E0B_100%)]"
          icon={star}
          foot="From completed courses"
        />
        <StatCard
          label="Last Awarded"
          value={lastAwarded ? formatCertificateDate(lastAwarded) : '—'}
          tone="bg-[linear-gradient(140deg,#818CF8_0%,#4F46E5_100%)]"
          icon={calendar}
          foot={lastAwarded ? 'Most recent certificate' : 'No certificate yet'}
        />
      </div>

      <section className="mt-8" aria-labelledby="certificates-heading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="certificates-heading" className="flex items-center gap-2 text-xl font-extrabold tracking-tight">
            {trophy}
            My Certificates
          </h2>
          {total > 0 && (
            <span className="text-xs text-ink-secondary">
              {total} {total === 1 ? 'certificate' : 'certificates'}
            </span>
          )}
        </div>

        {total === 0 ? (
          <div className="mt-5 rounded-2xl border border-dashed border-surface-line p-8 text-center">
            <p className="text-sm font-semibold">No certificates yet</p>
            <p className="mx-auto mt-2 max-w-md text-sm text-ink-secondary">
              A certificate appears here when you complete a course that offers one.
            </p>
            <Link href="/courses" className="btn-primary mt-5">
              Browse courses
            </Link>
          </div>
        ) : (
          <ul className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {certificates.map((certificate) => (
              <li
                key={certificate.id}
                className="flex flex-col rounded-2xl border border-white/10 bg-surface-raised/80 p-4"
              >
                <CertificatePreview
                  reference={certificate.reference}
                  learnerName={certificate.learnerName}
                  courseTitle={certificate.courseTitle}
                  issuedAt={certificate.issuedAt}
                  revoked={Boolean(certificate.revokedAt)}
                />

                <div className="mt-4 flex flex-1 flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-bold leading-snug">{certificate.courseTitle}</h3>
                    {certificate.revokedAt ? (
                      <span className="shrink-0 rounded-full bg-red-500/15 px-2.5 py-1 text-[10px] font-bold text-red-300">
                        Revoked
                      </span>
                    ) : (
                      <span className="shrink-0 rounded-full bg-[#34D399]/15 px-2.5 py-1 text-[10px] font-bold text-[#34D399]">
                        Verified
                      </span>
                    )}
                  </div>

                  <p className="mt-2 flex items-center gap-1.5 text-xs text-ink-secondary">
                    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
                      <rect x="4" y="5.5" width="16" height="14" rx="2.5" />
                      <path strokeLinecap="round" d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
                    </svg>
                    Issued: {formatCertificateDate(certificate.issuedAt)}
                  </p>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <Link
                      href={`/my-certificates/${certificate.reference}`}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-violet-accent/70 bg-violet-accent/10 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-violet-accent/25"
                    >
                      View Certificate
                      <span aria-hidden="true">→</span>
                    </Link>
                    <a
                      href={`/api/v1/certificates/${certificate.reference}/document`}
                      className="inline-flex items-center justify-center gap-1.5 rounded-full border border-white/25 px-4 py-2 text-xs font-bold text-ink-primary transition-colors hover:border-white/50"
                    >
                      {download}
                      Download
                    </a>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

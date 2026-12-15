import Image from 'next/image';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { CertificatePreview } from '@/components/certificates/certificate-preview';
import { ShareButton } from '@/components/certificates/share-button';
import { getPageActor } from '@/lib/auth/page-actor';
import { formatCertificateDate } from '@/lib/certificates/certificate-svg';
import { courseImage } from '@/lib/catalogue/course-image';
import { formatLearningTime } from '@/lib/money';
import { getSiteUrl } from '@/lib/site-url';
import { getMyCertificate } from '@/modules/certificates';

export const metadata = { title: 'Certificate Details' };

/**
 * Certificate details (Product Owner's sample `Certificate_details_page.png`, 17 December 2026;
 * SN-MOD-014, P8-47). The page shows the full certificate, its frozen facts (course, instructor,
 * learner, issue date, reference), the download and share actions, the verification panel, the
 * course information and the share links. Every value is read from the issued certificate row.
 */
export const dynamic = 'force-dynamic';

type Params = Promise<{ reference: string }>;

const ROW_ICON = 'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-accent/20 text-violet-accent';

function InfoRow({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-2">
      <span className={ROW_ICON} aria-hidden="true">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <dt className="text-[11px] text-ink-muted">{label}</dt>
        <dd className="text-sm font-semibold text-ink-primary">{children}</dd>
      </div>
    </div>
  );
}

export default async function CertificateDetailPage({ params }: { params: Params }) {
  const { reference } = await params;
  const actor = await getPageActor();
  if (!actor) redirect(`/login?next=${encodeURIComponent(`/my-certificates/${reference}`)}`);

  const certificate = await getMyCertificate(actor.id, reference);
  if (!certificate) notFound();

  const verified = !certificate.revokedAt;
  const image = courseImage({
    thumbnailUrl: certificate.thumbnailPath,
    category: { slug: certificate.categorySlug ?? '' },
  });
  const duration = certificate.durationSeconds ? formatLearningTime(certificate.durationSeconds) : '—';
  const level = certificate.courseLevel
    ? certificate.courseLevel.charAt(0).toUpperCase() + certificate.courseLevel.slice(1)
    : '—';
  const verifyUrl = `${getSiteUrl()}/certificates/${certificate.reference}`;
  const shareText = `I earned a certificate for ${certificate.courseTitle} on SkillNation!`;

  const icons = {
    book: (
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4H6.5A2.5 2.5 0 0 0 4 6.5v13Z" />
        <path strokeLinecap="round" d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" />
      </svg>
    ),
    user: (
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
        <circle cx="12" cy="8" r="4" />
        <path strokeLinecap="round" d="M4.5 20a7.5 7.5 0 0 1 15 0" />
      </svg>
    ),
    cap: (
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path strokeLinecap="round" strokeLinejoin="round" d="m2.5 9.5 9.5-5 9.5 5-9.5 5-9.5-5Z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M6 12v4.5c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5V12" />
      </svg>
    ),
    calendar: (
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
        <rect x="4" y="5.5" width="16" height="14" rx="2.5" />
        <path strokeLinecap="round" d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
      </svg>
    ),
    id: (
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
        <rect x="3.5" y="5" width="17" height="14" rx="2.5" />
        <path strokeLinecap="round" d="M7.5 10h4m-4 4h9" />
      </svg>
    ),
    tag: (
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3.5 12V4h8l9 9-8 8-9-9Z" />
        <circle cx="7.5" cy="8" r="1.2" fill="currentColor" />
      </svg>
    ),
    bars: (
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
        <path strokeLinecap="round" d="M5 20V11m7 9V5m7 15v-6" />
      </svg>
    ),
    clock: (
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
        <circle cx="12" cy="12" r="8" />
        <path strokeLinecap="round" d="M12 8v4.5l3 1.8" />
      </svg>
    ),
    download: (
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v11m0 0 4-4m-4 4-4-4M5 20h14" />
      </svg>
    ),
    shield: (
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3.5 19 6v5.5c0 4.2-2.9 7.6-7 9-4.1-1.4-7-4.8-7-9V6l7-2.5Z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="m9 12 2.2 2.2L15 10" />
      </svg>
    ),
  };

  const socials: { label: string; href: string; bg: string; path: string }[] = [
    {
      label: 'Share on Facebook',
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(verifyUrl)}`,
      bg: 'bg-[#1877F2]',
      path: 'M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z',
    },
    {
      label: 'Share on X',
      href: `https://twitter.com/intent/tweet?url=${encodeURIComponent(verifyUrl)}&text=${encodeURIComponent(shareText)}`,
      bg: 'bg-black',
      path: 'M17.5 3h3l-6.6 7.6L21.7 21h-6l-4.7-6.2L5.6 21h-3l7-8.1L2.3 3h6.2l4.3 5.7L17.5 3Zm-1.1 16h1.7L7.7 4.7H5.9L16.4 19Z',
    },
    {
      label: 'Share on LinkedIn',
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(verifyUrl)}`,
      bg: 'bg-[#0A66C2]',
      path: 'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.225 0z',
    },
    {
      label: 'Share on WhatsApp',
      href: `https://wa.me/?text=${encodeURIComponent(`${shareText} ${verifyUrl}`)}`,
      bg: 'bg-[#25D366]',
      path: 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.71.306 1.263.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z',
    },
    {
      label: 'Share by email',
      href: `mailto:?subject=${encodeURIComponent('My SkillNation certificate')}&body=${encodeURIComponent(`${shareText} ${verifyUrl}`)}`,
      bg: 'bg-violet-accent',
      path: 'M3 6.5h18v11H3v-11Zm0 .5 9 6 9-6',
    },
  ];

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-6 sm:px-6 sm:py-8">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
        <Link href="/dashboard" className="inline-flex items-center gap-1 hover:text-ink-primary">
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 11.5 12 4l8 7.5V20a1 1 0 0 1-1 1h-4.5v-5.5h-5V21H5a1 1 0 0 1-1-1v-8.5Z" />
          </svg>
          Home
        </Link>
        <span aria-hidden="true">›</span>
        <Link href="/my-certificates" className="hover:text-ink-primary">
          My Certificates
        </Link>
        <span aria-hidden="true">›</span>
        <span className="text-ink-primary">Certificate Details</span>
      </nav>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.15fr_1fr] xl:items-start">
        <section
          aria-label="Certificate preview"
          className="rounded-2xl border border-white/10 bg-surface-raised/70 p-4 sm:p-6"
        >
          <CertificatePreview
            reference={certificate.reference}
            learnerName={certificate.learnerName}
            courseTitle={certificate.courseTitle}
            issuedAt={certificate.issuedAt}
            revoked={!verified}
            className="mx-auto max-w-[660px]"
          />
          {!verified && (
            <p className="mt-3 text-center text-xs text-red-300">
              This certificate has been revoked.
            </p>
          )}
        </section>

        <section
          aria-label="Certificate details"
          className="rounded-2xl border border-white/10 bg-surface-raised/80 p-5 sm:p-6"
        >
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
              verified ? 'bg-[#34D399]/15 text-[#34D399]' : 'bg-red-500/15 text-red-300'
            }`}
          >
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4">
              <path strokeLinecap="round" strokeLinejoin="round" d="m5 12.5 4.5 4.5L19 7" />
            </svg>
            {verified ? 'Verified Certificate' : 'Revoked Certificate'}
          </span>

          <h1 className="mt-3 text-2xl font-extrabold tracking-tight">Certificate of Completion</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
            This certificate is awarded for successfully completing the {certificate.courseTitle} course.
          </p>

          <dl className="mt-4 divide-y divide-white/5">
            <InfoRow icon={icons.book} label="Course Name">
              {certificate.courseTitle}
            </InfoRow>
            <InfoRow icon={icons.user} label="Instructor">
              {certificate.instructorName ?? '—'}
            </InfoRow>
            <InfoRow icon={icons.cap} label="Student">
              {certificate.learnerName}
            </InfoRow>
            <InfoRow icon={icons.calendar} label="Issue Date">
              {formatCertificateDate(certificate.issuedAt)}
            </InfoRow>
            <InfoRow icon={icons.id} label="Certificate ID">
              <span className="break-all">{certificate.reference}</span>
            </InfoRow>
          </dl>

          <div className="mt-5 flex flex-wrap items-stretch gap-3">
            <a
              href={`/api/v1/certificates/${certificate.reference}/document`}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[linear-gradient(120deg,#A855F7_0%,#6D28D9_100%)] px-5 py-3 text-sm font-bold text-white transition-opacity hover:opacity-90"
            >
              {icons.download}
              Download Certificate
            </a>
            <ShareButton
              url={verifyUrl}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-white/25 px-5 py-3 text-sm font-bold text-ink-primary transition-colors hover:border-white/50"
              label="Share Certificate"
            />
          </div>
        </section>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <section
          aria-labelledby="verify-heading"
          className="rounded-2xl border border-white/10 bg-surface-raised/80 p-5"
        >
          <h2 id="verify-heading" className="flex items-center gap-2 text-base font-bold">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-violet-accent text-white" aria-hidden="true">
              {icons.shield}
            </span>
            Verify Certificate
          </h2>
          <p className="mt-3 text-sm text-ink-secondary">
            Anyone can verify this certificate using the ID below.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="min-w-0 flex-1 break-all rounded-full border border-surface-line px-4 py-2 text-xs font-semibold">
              {certificate.reference}
            </span>
            <Link
              href={`/certificates/${certificate.reference}`}
              className="inline-flex items-center gap-1.5 rounded-full bg-violet-accent px-4 py-2 text-xs font-bold text-white transition-opacity hover:opacity-90"
            >
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2">
                <circle cx="11" cy="11" r="6.5" />
                <path strokeLinecap="round" d="m16 16 4.5 4.5" />
              </svg>
              Verify
            </Link>
          </div>
          <p
            className={`mt-4 flex items-center gap-2 rounded-xl px-4 py-3 text-xs font-semibold ${
              verified ? 'bg-[#34D399]/15 text-[#34D399]' : 'bg-red-500/15 text-red-300'
            }`}
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4">
              <path strokeLinecap="round" strokeLinejoin="round" d="m5 12.5 4.5 4.5L19 7" />
            </svg>
            {verified ? 'This certificate is valid and authentic.' : 'This certificate has been revoked.'}
          </p>
        </section>

        <section
          aria-labelledby="course-info-heading"
          className="rounded-2xl border border-white/10 bg-surface-raised/80 p-5"
        >
          <h2 id="course-info-heading" className="flex items-center gap-2 text-base font-bold">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-violet-accent/20 text-violet-accent" aria-hidden="true">
              {icons.cap}
            </span>
            Course Information
          </h2>
          <div className="mt-4 flex items-start gap-3">
            <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-xl">
              <Image
                src={image.src}
                alt=""
                fill
                sizes="80px"
                className="object-cover"
                unoptimized={image.remote}
              />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold leading-snug">
                <Link href={`/courses/${certificate.courseSlug}`} className="hover:underline">
                  {certificate.courseTitle}
                </Link>
              </h3>
              {certificate.instructorName && (
                <p className="mt-1 text-xs text-ink-secondary">by {certificate.instructorName}</p>
              )}
            </div>
          </div>
          <dl className="mt-4 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-3">
              <dt className="flex items-center gap-2 text-ink-secondary">
                <span aria-hidden="true">{icons.tag}</span> Category
              </dt>
              <dd className="font-semibold">{certificate.categoryName ?? '—'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="flex items-center gap-2 text-ink-secondary">
                <span aria-hidden="true">{icons.bars}</span> Level
              </dt>
              <dd className="font-semibold">{level}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="flex items-center gap-2 text-ink-secondary">
                <span aria-hidden="true">{icons.clock}</span> Duration
              </dt>
              <dd className="font-semibold">{duration}</dd>
            </div>
          </dl>
        </section>

        <section
          aria-labelledby="share-heading"
          className="rounded-2xl border border-white/10 bg-surface-raised/80 p-5"
        >
          <h2 id="share-heading" className="flex items-center gap-2 text-base font-bold">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-violet-accent/20 text-violet-accent" aria-hidden="true">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9">
                <circle cx="18" cy="5" r="3" />
                <circle cx="6" cy="12" r="3" />
                <circle cx="18" cy="19" r="3" />
                <path strokeLinecap="round" d="m8.6 10.7 6.8-4M8.6 13.3l6.8 4" />
              </svg>
            </span>
            Share Your Achievement
          </h2>
          <p className="mt-3 text-sm text-ink-secondary">
            Show the world your new skill! Share your certificate on social media.
          </p>
          <ul className="mt-4 flex flex-wrap gap-2">
            {socials.map((social) => (
              <li key={social.label}>
                <a
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={social.label}
                  title={social.label}
                  className={`flex h-10 w-10 items-center justify-center rounded-full text-white transition-opacity hover:opacity-90 ${social.bg}`}
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill={social.label === 'Share by email' ? 'none' : 'currentColor'} stroke={social.label === 'Share by email' ? 'currentColor' : 'none'} strokeWidth="1.8">
                    <path d={social.path} />
                  </svg>
                </a>
              </li>
            ))}
          </ul>
          <div className="mt-5">
            <ShareButton
              url={verifyUrl}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[linear-gradient(120deg,#A855F7_0%,#6D28D9_100%)] px-5 py-3 text-sm font-bold text-white transition-opacity hover:opacity-90"
            />
          </div>
        </section>
      </div>
    </div>
  );
}

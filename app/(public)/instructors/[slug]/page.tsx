import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { getSiteUrl } from '@/lib/site-url';
import { getPublicProfile } from '@/modules/instructor';

/**
 * Public instructor profile (SN-FS-IM-F07, SN-UIS-001 §7). Rendered from the definer projection, so
 * an unapproved, revoked or unknown instructor is a 404 rather than a partial page.
 */
export const dynamic = 'force-dynamic';

type Params = Promise<{ slug: string }>;

// The profile had the site's default title, so every instructor shared one search result (P12 audit).
// A profile that does not exist is not indexed, matching the 404 the page itself answers.
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  try {
    const result = await getPublicProfile(slug);
    if (!result.ok) return { title: 'Instructor not found', robots: { index: false, follow: false } };
    const profile = result.profile;
    const description =
      profile.headline?.trim() ||
      `Courses by ${profile.displayName} on SkillNation.`;
    const url = `${getSiteUrl()}/instructors/${slug}`;
    return {
      title: profile.displayName,
      description,
      alternates: { canonical: url },
      openGraph: { title: profile.displayName, description, url, type: 'profile' },
    };
  } catch {
    return { title: 'Instructor', robots: { index: false, follow: false } };
  }
}

export default async function InstructorProfilePage({ params }: { params: Params }) {
  const { slug } = await params;
  const result = await getPublicProfile(slug);
  if (!result.ok) notFound();

  const profile = result.profile;
  const paragraphs = (profile.biography ?? '').split(/\n{2,}/).filter(Boolean);

  return (
    <main className="mx-auto max-w-4xl px-6 py-14">
      <Link className="text-sm text-ink-secondary hover:text-ink-primary" href="/courses">
        ← All courses
      </Link>

      <header className="mt-6">
        <h1 className="text-4xl font-semibold tracking-tight">{profile.displayName}</h1>
        {profile.headline && <p className="mt-2 text-lg text-ink-secondary">{profile.headline}</p>}
        <p className="mt-3 text-sm text-ink-muted">
          {profile.courses.length} published {profile.courses.length === 1 ? 'course' : 'courses'} ·{' '}
          {profile.learners} {profile.learners === 1 ? 'learner' : 'learners'}
        </p>
      </header>

      {profile.expertise.length > 0 && (
        <ul aria-label="Areas of expertise" className="mt-6 flex flex-wrap gap-2">
          {profile.expertise.map((area) => (
            <li
              key={area}
              className="rounded-full border border-surface-line px-3 py-1 text-xs text-ink-secondary"
            >
              {area}
            </li>
          ))}
        </ul>
      )}

      {paragraphs.length > 0 && (
        <section aria-labelledby="about" className="mt-10">
          <h2 id="about" className="text-2xl font-semibold tracking-tight">
            About
          </h2>
          <div className="mt-3 space-y-3 text-sm text-ink-secondary">
            {paragraphs.map((paragraph) => (
              <p key={paragraph.slice(0, 40)} className="whitespace-pre-line">
                {paragraph}
              </p>
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="courses" className="mt-12">
        <h2 id="courses" className="text-2xl font-semibold tracking-tight">
          Courses by {profile.displayName}
        </h2>
        {profile.courses.length === 0 ? (
          <p className="mt-3 text-sm text-ink-secondary">No published courses yet.</p>
        ) : (
          <ul className="mt-5 grid gap-4 sm:grid-cols-2">
            {profile.courses.map((course) => (
              <li key={course.slug} className="rounded-card border border-surface-line bg-surface-raised p-5">
                <Link href={`/courses/${course.slug}`} className="text-base font-semibold hover:text-ember-from">
                  {course.title}
                </Link>
                <p className="mt-2 text-xs text-ink-muted">
                  {course.lessonCount} {course.lessonCount === 1 ? 'lesson' : 'lessons'}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

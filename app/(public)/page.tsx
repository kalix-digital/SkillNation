import type { Metadata } from 'next';
import Link from 'next/link';
import { CourseCard } from '@/components/catalogue/course-card';
import { getSiteUrl } from '@/lib/site-url';
import { listCategories, listCourses, type Category, type CourseSummary } from '@/modules/catalogue';

/** Home (SN-UIS-001 s3.1): hero, category entry, featured courses. */
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Learn practical skills online',
  description:
    'Build practical skills in design, development, marketing and more with SkillNation courses from Nigerian instructors.',
  alternates: { canonical: `${getSiteUrl()}/` },
  openGraph: {
    title: 'SkillNation — Learn practical skills online',
    description:
      'Build practical skills in design, development, marketing and more with SkillNation courses from Nigerian instructors.',
    url: `${getSiteUrl()}/`,
    type: 'website',
  },
};

const CATEGORY_GRADIENTS: Record<string, string> = {
  'ui-ux-design': 'bg-category-design',
  'web-development': 'bg-category-code',
  'digital-marketing': 'bg-category-growth',
  'practical-learning': 'bg-category-practical',
};

async function loadHomeData(): Promise<{ categories: Category[]; featured: CourseSummary[] }> {
  // Dropping the sections silently made a broken deployment look like a quiet homepage. A failed
  // read is logged and rethrown so the public error boundary answers with a server error instead.
  try {
    const [categories, courses] = await Promise.all([
      listCategories(),
      listCourses({ limit: '6', sort: 'newest' }),
    ]);
    return { categories, featured: courses.result.items };
  } catch (error) {
    console.error('[catalogue] home read failed:', error instanceof Error ? error.message : 'unknown error');
    throw error;
  }
}

export default async function HomePage() {
  const { categories, featured } = await loadHomeData();

  return (
    <main>
      <section className="mx-auto max-w-4xl px-6 pb-14 pt-16 text-center sm:pt-24">
        <h1 className="text-4xl font-semibold leading-[1.1] tracking-tight sm:text-6xl">
          Investing in knowledge
          <span className="block text-violet-accent">and your future.</span>
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-ink-secondary sm:text-lg">
          Learn practical skills from Nigerian instructors, or turn your expertise into a course.
        </p>
        <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link className="btn-primary w-full sm:w-auto" href="/courses">
            Start Learning
          </Link>
          {/* SN-UIS-001 §3.1: the secondary action invites people to teach, not a second link
              to the catalogue. */}
          <Link className="btn-ghost w-full sm:w-auto" href="/teach">
            Teach on SkillNation
          </Link>
        </div>
      </section>

      {categories.length > 0 && (
        <section id="categories" className="mx-auto max-w-6xl scroll-mt-24 px-6 py-8">
          <div className="mb-5 flex items-end justify-between gap-4">
            <h2 className="max-w-md text-2xl font-semibold tracking-tight sm:text-3xl">
              Browse top essential career courses
            </h2>
            <Link className="text-sm text-ink-secondary hover:text-ink-primary" href="/courses">
              Browse all
            </Link>
          </div>
          <div className="grid gap-4 min-[480px]:grid-cols-2 lg:grid-cols-4">
            {categories.map((category) => (
              <Link
                key={category.id}
                href={`/courses?category=${category.slug}`}
                className={`${CATEGORY_GRADIENTS[category.slug] ?? 'bg-category-practical'} flex min-h-[180px] flex-col justify-end rounded-card p-5 transition-transform duration-200 hover:-translate-y-1`}
              >
                <h3 className="text-lg font-semibold text-white">{category.name}</h3>
                {category.description && (
                  <p className="mt-1 text-sm leading-snug text-white">{category.description}</p>
                )}
              </Link>
            ))}
          </div>
        </section>
      )}

      {featured.length > 0 && (
        <section className="mx-auto max-w-6xl px-6 py-10">
          <h2 className="mb-5 text-2xl font-semibold tracking-tight sm:text-3xl">Featured courses</h2>
          <div className="grid gap-4 min-[480px]:grid-cols-2 lg:grid-cols-4">
            {featured.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}

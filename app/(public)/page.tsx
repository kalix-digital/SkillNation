import type { Metadata } from 'next';
import { getSiteUrl } from '@/lib/site-url';
import { listCategories, listCourses, type Category, type CourseSummary } from '@/modules/catalogue';
import { HomeHero } from '@/components/marketing/home/hero';
import { HomeCategories } from '@/components/marketing/home/categories';
import { HomeFeaturedCourses } from '@/components/marketing/home/featured-courses';
import { HomeWhyChoose } from '@/components/marketing/home/why-choose';
import { HomeInstructors, type HomeInstructor } from '@/components/marketing/home/instructors';
import { HomeTestimonials } from '@/components/marketing/home/testimonials-blog';
import { HomeNewsletter } from '@/components/marketing/home/newsletter';
import { HomeFaq } from '@/components/marketing/home/faq';

/**
 * Home (SN-UIS-001 s3.1).
 *
 * Rebuilt to the Product Owner's mock on 12 December 2026: hero, category tiles, featured courses,
 * the "why choose" panel, instructors, testimonial and insights strip, newsletter banner and FAQ.
 * The catalogue keeps ownership of the categories, the courses and the instructors; the marketing
 * copy around them is in the section components.
 */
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

async function loadHomeData(): Promise<{
  categories: Category[];
  featured: CourseSummary[];
  courseCount: number;
}> {
  // Dropping the sections silently made a broken deployment look like a quiet homepage. A failed
  // read is logged and rethrown so the public error boundary answers with a server error instead.
  try {
    const [categories, courses] = await Promise.all([
      listCategories(),
      // One read serves the featured row and the course count in the hero; 50 is the endpoint's cap.
      listCourses({ limit: '50', sort: 'newest' }),
    ]);
    const items = courses.result.items;
    return { categories, featured: items.slice(0, 4), courseCount: items.length };
  } catch (error) {
    console.error('[catalogue] home read failed:', error instanceof Error ? error.message : 'unknown error');
    throw error;
  }
}

function instructorsOf(featured: CourseSummary[]): HomeInstructor[] {
  const seen = new Map<string, HomeInstructor>();
  for (const course of featured) {
    if (!course.instructor) continue;
    if (seen.has(course.instructor.slug)) continue;
    seen.set(course.instructor.slug, {
      slug: course.instructor.slug,
      displayName: course.instructor.displayName,
      categoryName: course.category.name,
    });
  }
  return [...seen.values()].slice(0, 4);
}

export default async function HomePage() {
  const { categories, featured, courseCount } = await loadHomeData();

  return (
    <main>
      <HomeHero courseCount={courseCount} categoryCount={categories.length} />
      <HomeCategories categories={categories} />
      <HomeFeaturedCourses courses={featured} />
      <HomeWhyChoose />
      <HomeInstructors instructors={instructorsOf(featured)} />
      <HomeTestimonials />
      <HomeNewsletter />
      <HomeFaq />
    </main>
  );
}

import type { Metadata } from 'next';
import { getSiteUrl } from '@/lib/site-url';
import { academiesEnabled, toolsEnabled } from '@/lib/settings';
import {
  listAcademies,
  listCategories,
  listCourses,
  searchCourses,
  type Academy,
  type Category,
  type CourseSummary,
} from '@/modules/catalogue';
import { listTools, type Tool } from '@/modules/tools';
import { listPublicInstructors, type InstructorSummary } from '@/modules/instructor';
import { getLatestBlogPosts, type BlogCard } from '@/modules/blog';
import { HomeHero } from '@/components/marketing/home/hero';
import { HomeCategories } from '@/components/marketing/home/categories';
import { HomeFeaturedCourses } from '@/components/marketing/home/featured-courses';
import { HomeInstructorBanner, HomeWhyChoose } from '@/components/marketing/home/why-choose';
import { HomeInstructors } from '@/components/marketing/home/instructors';
import {
  HomeAcademies,
  HomeLatestArticles,
  HomeTools,
} from '@/components/marketing/home/hub-sections';

/**
 * Homepage (home redesign, 29 December 2026; P14-6, SN-FS-CH-001 F15–F29, SN-UIS-001 §3.1).
 *
 * Order: hero (no search box on the home page), popular categories, top courses, why choose,
 * instructor banner, then the flagged hubs: featured academies, popular free tools, latest articles,
 * featured instructors. Every section needs real data and its live flag; absent rows hide the
 * section. R5 renders no testimonials, newsletter, AI Studio, challenge, opportunity or community
 * section.
 */
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Learn practical skills online',
  description:
    'Courses, free tools, a trusted Knowledge Library and practical articles from Nigerian instructors and creators.',
  alternates: { canonical: `${getSiteUrl()}/` },
  openGraph: {
    title: 'ednori — Learn practical skills online',
    description:
      'Courses, free tools, a trusted Knowledge Library and practical articles from Nigerian instructors and creators.',
    url: `${getSiteUrl()}/`,
    type: 'website',
  },
};

async function safe<T>(label: string, fallback: T, run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    console.error(`[home] ${label} read failed:`, error instanceof Error ? error.message : 'unknown error');
    return fallback;
  }
}

export default async function HomePage() {
  const [categories, courseCountResult, featuredCoursesResult, academyFlag, toolsFlag] = await Promise.all([
    safe<Category[]>('categories', [], () => listCategories()),
    safe<{ total: number }>('course count', { total: 0 }, () => searchCourses({ search: '', page: 1, pageSize: 1 })),
    safe<{ items: CourseSummary[] }>('featured courses', { items: [] }, async () => {
      const { result, error } = await listCourses({ sort: 'popular', limit: '4' });
      return { items: error ? [] : result.items };
    }),
    academiesEnabled(),
    toolsEnabled(),
  ]);

  const [freeCountResult, academies, tools, posts, instructors] = await Promise.all([
    safe<{ total: number }>('free course count', { total: 0 }, () =>
      searchCourses({ search: '', price: 'free', page: 1, pageSize: 1 }),
    ),
    academyFlag ? safe<Academy[]>('academies', [], () => listAcademies()) : Promise.resolve([]),
    toolsFlag
      ? safe<Tool[]>('tools', [], async () => {
          const { items, error } = await listTools({});
          return error ? [] : items;
        })
      : Promise.resolve([]),
    safe<BlogCard[]>('articles', [], () => getLatestBlogPosts(3)),
    safe<InstructorSummary[]>('instructors', [], () => listPublicInstructors()),
  ]);

  const featuredInstructors = instructors.filter((item) => item.courseCount > 0).slice(0, 4);

  return (
    <main>
      <HomeHero
        courseCount={courseCountResult.total}
        categoryCount={categories.length}
        freeCount={freeCountResult.total}
      />
      <HomeCategories categories={categories} />
      <HomeFeaturedCourses courses={featuredCoursesResult.items} />
      <HomeWhyChoose />
      <HomeInstructorBanner />
      <HomeAcademies academies={academies} />
      <HomeTools tools={tools} />
      <HomeLatestArticles posts={posts} />
      <HomeInstructors
        instructors={featuredInstructors.map((item) => ({
          slug: item.slug,
          displayName: item.displayName,
          categoryName: item.headline ?? `${item.courseCount} published ${item.courseCount === 1 ? 'course' : 'courses'}`,
        }))}
      />
    </main>
  );
}

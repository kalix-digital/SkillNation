import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/site-url';
import { listCourses } from '@/modules/catalogue';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${siteUrl}/`, lastModified: now, changeFrequency: 'weekly', priority: 1 },
    { url: `${siteUrl}/courses`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${siteUrl}/about`, lastModified: '2026-11-16', changeFrequency: 'monthly', priority: 0.5 },
    { url: `${siteUrl}/contact`, lastModified: '2026-11-16', changeFrequency: 'monthly', priority: 0.5 },
    { url: `${siteUrl}/help`, lastModified: '2026-11-16', changeFrequency: 'monthly', priority: 0.6 },
    { url: `${siteUrl}/terms`, lastModified: '2026-11-16', changeFrequency: 'yearly', priority: 0.3 },
    { url: `${siteUrl}/privacy`, lastModified: '2026-11-16', changeFrequency: 'yearly', priority: 0.3 },
    { url: `${siteUrl}/refunds`, lastModified: '2026-11-16', changeFrequency: 'yearly', priority: 0.3 },
  ];

  const courseRoutes: MetadataRoute.Sitemap = [];
  let cursor: string | null = null;

  try {
    for (;;) {
      const { result } = await listCourses({ limit: '50', sort: 'newest', cursor });
      for (const course of result.items) {
        courseRoutes.push({
          url: `${siteUrl}/courses/${course.slug}`,
          lastModified: now,
          changeFrequency: 'weekly',
          priority: 0.7,
        });
      }
      if (!result.nextCursor) break;
      cursor = result.nextCursor;
    }
  } catch (error) {
    console.error('[sitemap] course listing failed:', error instanceof Error ? error.message : 'unknown error');
  }

  return [...staticRoutes, ...courseRoutes];
}

import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/site-url';
import { academiesEnabled, libraryEnabled, toolsEnabled } from '@/lib/settings';
import { listAcademies, listCourses } from '@/modules/catalogue';
import { listTools } from '@/modules/tools';
import { listPublishedLibrarySitemap } from '@/modules/library';
import { getPublicPage, type PageSlug } from '@/modules/cms';
import { listPublishedBlogSitemap } from '@/modules/blog';

export const dynamic = 'force-dynamic';

/**
 * The six CMS-backed routes and their sitemap hints. `lastModified` is not here: it comes from the
 * page's own record, so a published edit moves the date (SN-SPC-001 §5.5, G7).
 */
const CONTENT_ROUTES: { slug: PageSlug; changeFrequency: 'monthly' | 'yearly'; priority: number }[] = [
  { slug: 'about', changeFrequency: 'monthly', priority: 0.5 },
  { slug: 'contact', changeFrequency: 'monthly', priority: 0.5 },
  { slug: 'help', changeFrequency: 'monthly', priority: 0.6 },
  { slug: 'terms', changeFrequency: 'yearly', priority: 0.3 },
  { slug: 'privacy', changeFrequency: 'yearly', priority: 0.3 },
  { slug: 'refunds', changeFrequency: 'yearly', priority: 0.3 },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${siteUrl}/`, lastModified: now, changeFrequency: 'weekly', priority: 1 },
    { url: `${siteUrl}/courses`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${siteUrl}/categories`, lastModified: now, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${siteUrl}/instructors`, lastModified: now, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${siteUrl}/blog`, lastModified: now, changeFrequency: 'weekly', priority: 0.6 },
    { url: `${siteUrl}/search`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${siteUrl}/faq`, lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
  ];

  // P14-6 / SN-FS-CH-F13: published blog posts only; drafts, archived and future posts stay out.
  const postRoutes: MetadataRoute.Sitemap = [];
  try {
    const posts = await listPublishedBlogSitemap();
    for (const post of posts) {
      postRoutes.push({
        url: `${siteUrl}/blog/${post.slug}`,
        lastModified: post.publishedAt ? new Date(post.publishedAt) : now,
        changeFrequency: 'monthly',
        priority: 0.5,
      });
    }
  } catch (error) {
    console.error('[sitemap] blog listing failed:', error instanceof Error ? error.message : 'unknown error');
  }

  // A page that is a draft, scheduled for later or absent answers `null` and is left out, because
  // the same read is a 404 for a visitor (S2, S3). One failed read does not drop the others.
  const pageRoutes: MetadataRoute.Sitemap = [];
  for (const route of CONTENT_ROUTES) {
    try {
      const page = await getPublicPage(route.slug);
      if (!page) continue;
      pageRoutes.push({
        url: `${siteUrl}/${route.slug}`,
        lastModified: page.lastUpdated,
        changeFrequency: route.changeFrequency,
        priority: route.priority,
      });
    } catch (error) {
      console.error(`[sitemap] ${route.slug} page read failed:`, error instanceof Error ? error.message : 'unknown error');
    }
  }

  // P14-2 / SN-FS-ACA-001 F13: active academy pages only, and only while the hub flag is open.
  // A closed hub answers 404, so its URLs do not belong in the sitemap.
  const academyRoutes: MetadataRoute.Sitemap = [];
  try {
    if (await academiesEnabled()) {
      staticRoutes.push({
        url: `${siteUrl}/academies`,
        lastModified: now,
        changeFrequency: 'weekly',
        priority: 0.7,
      });
      const academies = await listAcademies();
      for (const academy of academies) {
        academyRoutes.push({
          url: `${siteUrl}/academies/${academy.slug}`,
          lastModified: now,
          changeFrequency: 'weekly',
          priority: 0.6,
        });
      }
    }
  } catch (error) {
    console.error('[sitemap] academy listing failed:', error instanceof Error ? error.message : 'unknown error');
  }

  // P14-3 / SN-FS-TOOLS-001 F10/F12: the hub and active tools only while `feature_tools` is on.
  // Inactive tools and a hidden hub answer 404, so neither belongs in the sitemap.
  const toolRoutes: MetadataRoute.Sitemap = [];
  try {
    if (await toolsEnabled()) {
      staticRoutes.push({
        url: `${siteUrl}/tools`,
        lastModified: now,
        changeFrequency: 'weekly',
        priority: 0.7,
      });
      const { items } = await listTools({});
      for (const tool of items) {
        toolRoutes.push({
          url: `${siteUrl}/tools/${tool.slug}`,
          lastModified: now,
          changeFrequency: 'monthly',
          priority: 0.6,
        });
      }
    }
  } catch (error) {
    console.error('[sitemap] tool listing failed:', error instanceof Error ? error.message : 'unknown error');
  }

  // P14-5 / SN-FS-LIB-001 F13/F17: the hub and published resources only while `feature_library` is on.
  // Archived, draft and taken-down resources answer 404 and stay out of the sitemap.
  const libraryRoutes: MetadataRoute.Sitemap = [];
  try {
    if (await libraryEnabled()) {
      staticRoutes.push({
        url: `${siteUrl}/library`,
        lastModified: now,
        changeFrequency: 'weekly',
        priority: 0.7,
      });
      const resources = await listPublishedLibrarySitemap();
      for (const resource of resources) {
        libraryRoutes.push({
          url: `${siteUrl}/library/${resource.slug}`,
          lastModified: resource.publishedAt ? new Date(resource.publishedAt) : now,
          changeFrequency: 'monthly',
          priority: 0.6,
        });
      }
    }
  } catch (error) {
    console.error('[sitemap] library listing failed:', error instanceof Error ? error.message : 'unknown error');
  }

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

  return [
    ...staticRoutes,
    ...academyRoutes,
    ...toolRoutes,
    ...libraryRoutes,
    ...postRoutes,
    ...pageRoutes,
    ...courseRoutes,
  ];
}

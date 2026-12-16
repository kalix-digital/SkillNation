import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getToolDefinition } from '@/components/tools/registry';
import { ToolLayout } from '@/components/tools/tool-layout';
import { getSiteUrl } from '@/lib/site-url';
import { toolsEnabled } from '@/lib/settings';
import { listCourses, type CourseSummary } from '@/modules/catalogue';
import { getToolBySlug, toolCategoryLabel } from '@/modules/tools';

/**
 * Public tool detail (P14-3 framework; tools added in P14-4; SN-FS-TOOLS-001 F02–F08, F10, F12, F13).
 *
 * The page checks the hub flag, loads the active registry row, resolves the on-device component
 * from the registry, and loaded related published courses when real rows exist. A missing
 * component is logged and answered with 404, never a blank card. Inputs never reach this page.
 */
export const dynamic = 'force-dynamic';

async function read<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    console.error(
      '[tools] tool page read failed:',
      error instanceof Error ? error.message : 'unknown error',
    );
    throw error;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (!(await toolsEnabled())) return { title: 'Tool not found' };
  const tool = await getToolBySlug(slug).catch(() => null);
  if (!tool || !getToolDefinition(tool.slug)) return { title: 'Tool not found' };

  const title = tool.seoTitle ?? tool.name;
  const description = tool.seoDescription ?? tool.summary;
  const url = `${getSiteUrl()}/tools/${tool.slug}`;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title: `${tool.name} · SkillNation`,
      description,
      url,
      type: 'website',
    },
  };
}

export default async function ToolPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!(await toolsEnabled())) notFound();

  const tool = await read(() => getToolBySlug(slug));
  if (!tool) notFound();

  const definition = getToolDefinition(tool.slug);
  if (!definition) {
    console.error(`[tools] No component is registered for active tool "${slug}".`);
    notFound();
  }

  let relatedCourses: CourseSummary[] = [];
  if (tool.relatedCategorySlug) {
    try {
      const { result, error } = await listCourses({
        category: tool.relatedCategorySlug,
        sort: 'popular',
        limit: '4',
      });
      if (!error) relatedCourses = result.items;
    } catch (error) {
      console.error(
        '[tools] related course read failed:',
        error instanceof Error ? error.message : 'unknown error',
      );
    }
  }

  const ToolComponent = definition.Component;
  const url = `${getSiteUrl()}/tools/${tool.slug}`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: tool.name,
    description: tool.seoDescription ?? tool.summary,
    url,
    applicationCategory: toolCategoryLabel(tool.categoryKey),
    operatingSystem: 'Any',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'NGN' },
    publisher: { '@type': 'Organization', name: 'SkillNation' },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <ToolLayout
        tool={tool}
        instructions={definition.instructions}
        relatedCourses={relatedCourses}
      >
        <ToolComponent />
      </ToolLayout>
    </>
  );
}

import { cache } from 'react';
import type { Metadata } from 'next';
import { getSiteUrl } from '@/lib/site-url';
import { publicPageMetadata, readPublicPage } from '@/lib/content/public-page';
import { aboutSourceIsWritten } from '@/modules/cms';
import { StaticPage } from '@/components/site/static-page';
import { AboutDesign } from '@/components/marketing/about/about-design';

/**
 * `/about`, with two shapes and one switch (P8-13 follow-up, 12 December 2026).
 *
 * The Product Owner's design is the default. When an Administrator turns on "written page" in the
 * Pages console, this route renders the CMS record instead — the same `StaticPage` component the
 * other five pages use — so the About text becomes editable without a deployment.
 *
 * `aboutSourceIsWritten` is memoised for the request: the metadata pass and the render share one
 * settings read. The route stays dynamic, because the switch must reach the public without a build.
 */
export const dynamic = 'force-dynamic';

const readSource = cache(aboutSourceIsWritten);

export async function generateMetadata(): Promise<Metadata> {
  if (await readSource()) return publicPageMetadata('about');

  return {
    title: 'About SkillNation',
    description:
      'SkillNation makes world-class education accessible to everyone, everywhere, so people can build better futures with practical, career-focused skills.',
    alternates: { canonical: `${getSiteUrl()}/about` },
    openGraph: {
      title: 'About SkillNation',
      description:
        'SkillNation makes world-class education accessible to everyone, everywhere, so people can build better futures.',
      url: `${getSiteUrl()}/about`,
      type: 'website',
    },
  };
}

export default async function AboutPage() {
  if (await readSource()) {
    // A draft, a future schedule and a missing record all answer 404 here, exactly as this route
    // did before the design existed: the switch never publishes text staff have not published.
    return <StaticPage page={await readPublicPage('about')} />;
  }

  return <AboutDesign />;
}

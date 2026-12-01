import type { Metadata } from 'next';
import { StaticPage } from '@/components/site/static-page';
import { publicPageMetadata, readPublicPage } from '@/lib/content/public-page';

/** Reads the CMS record per request, so a published edit needs no deployment (SN-SPC-001 §5.5, D6). */
export const dynamic = 'force-dynamic';

export function generateMetadata(): Promise<Metadata> {
  return publicPageMetadata('about');
}

export default async function AboutPage() {
  return <StaticPage page={await readPublicPage('about')} />;
}

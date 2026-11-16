import type { Metadata } from 'next';
import { StaticPage } from '@/components/site/static-page';
import { getStaticPage } from '@/lib/content/static-pages';
import { getSiteUrl } from '@/lib/site-url';

const page = getStaticPage('help');

export const metadata: Metadata = {
  title: page.title,
  description: page.description,
  alternates: { canonical: `${getSiteUrl()}/help` },
  openGraph: { title: page.title, description: page.description, url: `${getSiteUrl()}/help`, type: 'website' },
};

export default function HelpPage() {
  return <StaticPage page={page} />;
}

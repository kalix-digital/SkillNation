import type { Metadata } from 'next';
import { StaticPage } from '@/components/site/static-page';
import { getStaticPage } from '@/lib/content/static-pages';
import { getSiteUrl } from '@/lib/site-url';

const page = getStaticPage('about');

export const metadata: Metadata = {
  title: page.title,
  description: page.description,
  alternates: { canonical: `${getSiteUrl()}/about` },
  openGraph: { title: page.title, description: page.description, url: `${getSiteUrl()}/about`, type: 'website' },
};

export default function AboutPage() {
  return <StaticPage page={page} />;
}

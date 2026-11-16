import type { Metadata } from 'next';
import { StaticPage } from '@/components/site/static-page';
import { getStaticPage } from '@/lib/content/static-pages';
import { getSiteUrl } from '@/lib/site-url';

const page = getStaticPage('terms');

export const metadata: Metadata = {
  title: page.title,
  description: page.description,
  alternates: { canonical: `${getSiteUrl()}/terms` },
  openGraph: { title: page.title, description: page.description, url: `${getSiteUrl()}/terms`, type: 'website' },
};

export default function TermsPage() {
  return <StaticPage page={page} />;
}

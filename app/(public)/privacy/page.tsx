import type { Metadata } from 'next';
import { StaticPage } from '@/components/site/static-page';
import { getStaticPage } from '@/lib/content/static-pages';
import { getSiteUrl } from '@/lib/site-url';

const page = getStaticPage('privacy');

export const metadata: Metadata = {
  title: page.title,
  description: page.description,
  alternates: { canonical: `${getSiteUrl()}/privacy` },
  openGraph: { title: page.title, description: page.description, url: `${getSiteUrl()}/privacy`, type: 'website' },
};

export default function PrivacyPage() {
  return <StaticPage page={page} />;
}

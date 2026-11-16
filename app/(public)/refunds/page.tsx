import type { Metadata } from 'next';
import { StaticPage } from '@/components/site/static-page';
import { getStaticPage } from '@/lib/content/static-pages';
import { getSiteUrl } from '@/lib/site-url';

const page = getStaticPage('refunds');

export const metadata: Metadata = {
  title: page.title,
  description: page.description,
  alternates: { canonical: `${getSiteUrl()}/refunds` },
  openGraph: { title: page.title, description: page.description, url: `${getSiteUrl()}/refunds`, type: 'website' },
};

export default function RefundsPage() {
  return <StaticPage page={page} />;
}

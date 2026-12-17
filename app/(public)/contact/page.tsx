import type { Metadata } from 'next';
import { ContactDesign } from '@/components/marketing/contact/contact-design';
import { publicPageMetadata } from '@/lib/content/public-page';

/**
 * `/contact`, drawn to the Product Owner's 13 December 2026 mock.
 *
 * The title and description still come from the CMS record, so the console can retitle the page
 * without a deployment. The record's body is no longer drawn: the design has its own copy, as on
 * `/about`. `publicPageMetadata` also keeps the record's publish gate — a draft or a missing record
 * is still this route's 404.
 *
 * SN-FS-LIB-001 F16: a `?resource=<slug>` link from the Library prefills the report subject and
 * message with the resource slug.
 */
export const dynamic = 'force-dynamic';

export function generateMetadata(): Promise<Metadata> {
  return publicPageMetadata('contact');
}

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const raw = Array.isArray(params.resource) ? params.resource[0] : params.resource;
  const resourceSlug = typeof raw === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(raw) ? raw.slice(0, 100) : '';
  return <ContactDesign resourceSlug={resourceSlug} />;
}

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
 */
export const dynamic = 'force-dynamic';

export function generateMetadata(): Promise<Metadata> {
  return publicPageMetadata('contact');
}

export default function ContactPage() {
  return <ContactDesign />;
}

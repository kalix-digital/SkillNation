import type { Metadata } from 'next';
import { HelpCentreDesign } from '@/components/marketing/help/help-centre-design';
import { publicPageMetadata } from '@/lib/content/public-page';

/**
 * `/help` — the help centre, drawn to the Product Owner's mock of 14 December 2026.
 *
 * The title and description still come from the CMS record, so the console can retitle the page
 * without a deployment, and `publicPageMetadata` keeps the record's publish gate: a draft or a
 * missing record is still this route's 404. The record's body is no longer drawn, because the
 * design carries its own copy and points at the real answers on `/faq`, as `/contact` does.
 */
export const dynamic = 'force-dynamic';

export function generateMetadata(): Promise<Metadata> {
  return publicPageMetadata('help');
}

export default function HelpPage() {
  return <HelpCentreDesign />;
}

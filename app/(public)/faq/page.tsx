import type { Metadata } from 'next';
import { FaqDesign } from '@/components/marketing/help/faq-design';
import { FAQ_ITEM_COUNT } from '@/components/marketing/help/faq-content';

/**
 * `/faq` — the FAQ page, drawn to the Product Owner's mock of 14 December 2026.
 *
 * The answers live in `components/marketing/help/faq-content.ts`, next to the help centre that
 * links to them. The CMS has no FAQ page of its own (`PageSlug` is the six policy pages), so the
 * copy is a code change with its own review, as `/teach` is. `q` comes from the help centre's
 * search form, so the FAQ opens already filtered.
 */
export const metadata: Metadata = {
  title: 'Frequently Asked Questions',
  description: `${FAQ_ITEM_COUNT} answers about learning, payments, teaching and your SkillNation account.`,
};

export default async function FaqPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  return <FaqDesign query={typeof q === 'string' ? q.slice(0, 100) : ''} />;
}

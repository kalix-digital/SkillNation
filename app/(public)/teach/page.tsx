import type { Metadata } from 'next';
import { TeachDesign } from '@/components/marketing/teach/teach-design';

/**
 * `/teach` — the teach landing (SN-UIS-001 §7, SN-UJ-005), drawn to the Product Owner's mock of
 * 14 December 2026.
 *
 * The page explains the commission, the process and the requirements, and it sends the visitor to
 * the real application at `/instructor/apply`. The form is not drawn here: it refuses anonymous
 * accounts, so a form on this page would duplicate the write path or bypass the verified-account
 * gate.
 */
export const metadata: Metadata = {
  title: 'Become an Instructor',
  description:
    'Teach on SkillNation: keep 75% of the net course price, reach learners, and publish courses that pass moderation.',
};

export default function TeachPage() {
  return <TeachDesign />;
}

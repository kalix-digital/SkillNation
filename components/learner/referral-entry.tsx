'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { ReferralCapture } from './referral-capture';

/**
 * F02: a shared link is `/?ref=CODE` or `/{courseSlug}?ref=CODE`. The course page renders its own
 * capture with the course context, so this covers every other public page — otherwise a link to
 * the home page recorded nothing and kept no code for registration (P12 audit).
 */
export function ReferralEntry() {
  const params = useSearchParams();
  const pathname = usePathname() || '';
  const code = params.get('ref');

  if (!code || pathname.startsWith('/courses/')) return null;
  return <ReferralCapture code={code} context="link" />;
}

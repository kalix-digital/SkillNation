import { Suspense } from 'react';
import { ReferralEntry } from '@/components/learner/referral-entry';
import { MarketingHeader } from '@/components/marketing/marketing-header';
import { SiteFooter } from '@/components/marketing/site-footer';
import { getPageActor } from '@/lib/auth/page-actor';

/** Marketing shell (SN-UIS-001 s2.1). */
export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const actor = await getPageActor();
  const marketingActor = actor ? { displayName: actor.displayName, email: actor.email } : null;

  return (
    <div className="min-h-screen">
      {/* F02/F03: a `?ref=` link on any public page records its click and keeps the code. */}
      <Suspense fallback={null}>
        <ReferralEntry />
      </Suspense>
      <MarketingHeader actor={marketingActor} />

      {children}

      <SiteFooter />
    </div>
  );
}

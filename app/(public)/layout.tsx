import { Suspense } from 'react';
import { ReferralEntry } from '@/components/learner/referral-entry';
import { MarketingHeader } from '@/components/marketing/marketing-header';
import { SiteFooter } from '@/components/marketing/site-footer';
import { getPageActor } from '@/lib/auth/page-actor';
import { academiesEnabled, libraryEnabled, toolsEnabled } from '@/lib/settings';

/** Marketing shell (SN-UIS-001 s2.1). */
export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const [actor, academiesOpen, toolsOpen, libraryOpen] = await Promise.all([
    getPageActor(),
    academiesEnabled(),
    toolsEnabled(),
    libraryEnabled(),
  ]);
  const marketingActor = actor ? { displayName: actor.displayName, email: actor.email } : null;

  return (
    <div className="min-h-screen">
      {/* F02/F03: a `?ref=` link on any public page records its click and keeps the code. */}
      <Suspense fallback={null}>
        <ReferralEntry />
      </Suspense>
      <MarketingHeader
        actor={marketingActor}
        showAcademies={academiesOpen}
        showTools={toolsOpen}
        showLibrary={libraryOpen}
      />

      {children}

      <SiteFooter />
    </div>
  );
}

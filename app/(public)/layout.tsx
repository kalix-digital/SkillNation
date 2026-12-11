import Link from 'next/link';
import { Suspense } from 'react';
import { ReferralEntry } from '@/components/learner/referral-entry';
import { MarketingHeader } from '@/components/marketing/marketing-header';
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

      <footer className="mt-16 border-t border-surface-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-10 text-sm text-ink-muted sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="font-medium text-ink-secondary">SkillNation. — Learn. Create. Teach. Earn.</p>
            <p className="mt-1">© 2026 Kalix Digital Solutions</p>
          </div>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-x-10 gap-y-2 sm:grid-cols-3">
            <Link className="hover:text-ink-primary" href="/about">About</Link>
            <Link className="hover:text-ink-primary" href="/contact">Contact</Link>
            <Link className="hover:text-ink-primary" href="/help">Help</Link>
            <Link className="hover:text-ink-primary" href="/terms">Terms</Link>
            <Link className="hover:text-ink-primary" href="/privacy">Privacy</Link>
            <Link className="hover:text-ink-primary" href="/refunds">Refunds</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

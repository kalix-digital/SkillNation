import Link from 'next/link';
import { ReactNode } from 'react';
import { AdminMobileDrawer } from '@/components/admin/admin-nav';

function environmentBadge(): string | null {
  const env = (process.env.VERCEL_ENV || process.env.NODE_ENV || 'development').toLowerCase();
  if (env === 'production') return null;
  if (env === 'development') return 'Development';
  if (env === 'preview') return 'Preview';
  if (env === 'test') return 'Test';
  return env;
}

export function AdminShell({
  actorLabel,
  canFinance = false,
  canAcademies = false,
  canTools = false,
  canLibrary = false,
  canBlog = false,
  canAi = false,
  canStudio = false,
  canCommunity = false,
  canOpportunities = false,
  canQuizRetention = false,
  children,
}: {
  actorLabel: string;
  /** The actor may read the finance ledger, so the console shows that destination. */
  canFinance?: boolean;
  /** The actor may manage academies (P14-2, SN-FS-ACA-001 F10), so the console shows that destination. */
  canAcademies?: boolean;
  /** The actor may read the tools admin list (P14-3, SN-FS-TOOLS-001 F09), so the console shows it. */
  canTools?: boolean;
  /** The actor may read the Library admin list (P14-5, SN-FS-LIB-001 F14), so the console shows it. */
  canLibrary?: boolean;
  /** The actor may read the blog console (P14-6, SN-FS-CH-001 F11/F30), so the console shows it. */
  canBlog?: boolean;
  /** The actor may open the AI console (P15-2, SN-FS-AI-001 F14). */
  canAi?: boolean;
  /** The actor may read or manage the Studio console (P16-8, SN-FS-STU-001 §2). */
  canStudio?: boolean;
  /** The actor moderates Community (P17-3, SN-FS-COM-001 §2, §7.1). */
  canCommunity?: boolean;
  /** The actor moderates or manages Opportunities (P17-4, SN-FS-OPP-001 §2, §9). */
  canOpportunities?: boolean;
  /** The actor may change the quiz proctoring retention days (SN-QZ-001 Phase 4 s9). */
  canQuizRetention?: boolean;
  children: ReactNode;
}) {
  // Rendered once, in the header, from `md`; the aside carried a second copy of the same badge (RWD-07).
  const badge = environmentBadge();

  // The admin console always uses the mobile layout: a top bar with the menu button and a drawer,
  // on every screen width. There is no permanent desktop sidebar or icon rail.
  return (
    <div className="min-h-screen bg-surface-base">
      <a
        href="#admin-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-ember-gradient focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-surface-base"
      >
        Skip to content
      </a>

      <div className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-30 border-b border-white/10 bg-surface-base/95 backdrop-blur">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
            <AdminMobileDrawer
              actorLabel={actorLabel}
              environmentBadge={badge}
              canFinance={canFinance}
              canAcademies={canAcademies}
              canTools={canTools}
              canLibrary={canLibrary}
              canBlog={canBlog}
              canAi={canAi}
              canStudio={canStudio}
              canCommunity={canCommunity}
              canOpportunities={canOpportunities}
              canQuizRetention={canQuizRetention}
            />
            <Link href="/admin" className="text-lg font-extrabold tracking-tight">
              ednori<span className="text-ember-from">.</span> admin
            </Link>
            {badge && (
              <span className="rounded-full border border-amber-400/40 bg-amber-400/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-300">
                {badge}
              </span>
            )}
            <div className="ml-auto max-w-[50%] truncate text-xs text-ink-muted" title={actorLabel}>
              {actorLabel}
            </div>
          </div>
        </header>

        <main id="admin-main" className="mx-auto w-full max-w-[1180px] flex-1 px-4 py-6 sm:px-6 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}

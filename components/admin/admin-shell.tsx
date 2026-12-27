import Link from 'next/link';
import { ReactNode } from 'react';
import { AdminMobileDrawer, AdminSidebarNav } from '@/components/admin/admin-nav';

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
  children: ReactNode;
}) {
  // Rendered once, in the header, from `md`; the aside carried a second copy of the same badge (RWD-07).
  const badge = environmentBadge();

  return (
    <div className="min-h-screen bg-surface-base">
      <a
        href="#admin-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-ember-gradient focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-surface-base"
      >
        Skip to content
      </a>

      {/*
        Sidebar: icon rail at md, full 260 px at lg+ (SN-UIS-001 s2.4 and s8 "Sidebar (≥1024 px) 260 px",
        DESIGN-SYSTEM s9 "md: sidebar collapses to rail"). Full width from md left the console 460 px of content
        at 768 px (RWD-07).
      */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden border-r border-white/10 bg-[linear-gradient(180deg,#12121A_0%,#0D0F1D_100%)] md:flex md:w-16 md:flex-col lg:w-[260px]">
        <div className="flex h-16 items-center justify-between gap-2 border-b border-white/10 px-3 lg:px-4">
          <Link href="/admin" className="text-lg font-extrabold tracking-tight">
            <span className="hidden lg:inline">
              SkillNation<span className="text-ember-from">.</span> admin
            </span>
            <span className="lg:hidden" aria-label="SkillNation admin">
              S<span className="text-ember-from">.</span>
            </span>
          </Link>
        </div>
        <div className="hidden flex-1 lg:flex lg:flex-col">
          <AdminSidebarNav canFinance={canFinance} canAcademies={canAcademies} canTools={canTools} canLibrary={canLibrary} canBlog={canBlog} canAi={canAi} canStudio={canStudio} canCommunity={canCommunity} canOpportunities={canOpportunities} />
        </div>
        <div className="flex flex-1 flex-col lg:hidden">
          <AdminSidebarNav compact canFinance={canFinance} canAcademies={canAcademies} canTools={canTools} canLibrary={canLibrary} canBlog={canBlog} canAi={canAi} canStudio={canStudio} canCommunity={canCommunity} canOpportunities={canOpportunities} />
        </div>
        <div className="hidden border-t border-white/10 px-4 py-4 text-xs text-ink-muted lg:block">
          <p className="truncate" title={actorLabel}>
            {actorLabel}
          </p>
          <Link href="/dashboard" className="mt-2 inline-block text-ink-secondary hover:text-ink-primary">
            ← Back to site
          </Link>
        </div>
        <div className="flex justify-center border-t border-white/10 py-3 lg:hidden">
          <Link
            href="/dashboard"
            aria-label="Back to site"
            title="Back to site"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-sm text-ink-muted hover:bg-surface-overlay hover:text-ink-primary"
          >
            <span aria-hidden="true">←</span>
          </Link>
        </div>
      </aside>

      <div className="flex min-h-screen flex-col md:pl-16 lg:pl-[260px]">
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
              canStudio={canStudio}
              canCommunity={canCommunity}
              canOpportunities={canOpportunities}
            />
            <Link href="/admin" className="text-lg font-extrabold tracking-tight md:hidden">
              SkillNation<span className="text-ember-from">.</span> admin
            </Link>
            {badge && (
              <span className="hidden rounded-full border border-amber-400/40 bg-amber-400/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-300 md:inline-flex">
                {badge}
              </span>
            )}
            <div className="ml-auto hidden max-w-[50%] truncate text-xs text-ink-muted sm:block" title={actorLabel}>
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

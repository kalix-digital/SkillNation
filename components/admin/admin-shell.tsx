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
  children,
}: {
  actorLabel: string;
  children: ReactNode;
}) {
  const badge = environmentBadge();

  return (
    <div className="min-h-screen bg-surface-base">
      <a
        href="#admin-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-ember-gradient focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-surface-base"
      >
        Skip to content
      </a>

      {/* Desktop sidebar (SN-UIS-001 s2.4, DESIGN-SYSTEM s5.3). */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-[260px] flex-col border-r border-surface-line/60 bg-surface-raised md:flex">
        <div className="flex h-16 items-center justify-between border-b border-surface-line/60 px-4">
          <Link href="/admin" className="text-lg font-extrabold tracking-tight">
            SkillNation<span className="text-ember-from">.</span> admin
          </Link>
          {badge && (
            <span className="rounded-full border border-amber-400/40 bg-amber-400/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-300">
              {badge}
            </span>
          )}
        </div>
        <AdminSidebarNav />
        <div className="border-t border-surface-line/60 px-4 py-4 text-xs text-ink-muted">
          <p className="truncate" title={actorLabel}>
            {actorLabel}
          </p>
          <Link href="/dashboard" className="mt-2 inline-block text-ink-secondary hover:text-ink-primary">
            ← Back to site
          </Link>
        </div>
      </aside>

      <div className="flex min-h-screen flex-col md:pl-[260px]">
        <header className="sticky top-0 z-10 border-b border-surface-line/60 bg-surface-base/95 backdrop-blur">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
            <AdminMobileDrawer actorLabel={actorLabel} environmentBadge={badge} />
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

        <main id="admin-main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
          {children}
        </main>
      </div>
    </div>
  );
}

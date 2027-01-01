'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { DialogLayer } from '@/components/shells/dialog-layer';
import { useDialogFocus } from '@/components/shells/use-dialog-focus';

/**
 * Admin sidebar groups (SN-IAR-001): Overview first, then labelled groups so 20 destinations stay
 * scannable instead of reading as one long flat list. The order in each group is the order staff
 * use it; role-gated entries keep their existing flags.
 */
const NAV_GROUPS = [
  {
    label: '',
    items: [{ href: '/admin', label: 'Overview', icon: 'overview' }],
  },
  {
    label: 'Catalogue',
    items: [
      { href: '/admin/courses', label: 'Courses', icon: 'courses' },
      { href: '/admin/categories', label: 'Categories', icon: 'categories' },
      // P14-2 / SN-FS-ACA-001 F10: academy taxonomy for Administrator, Course Manager and Content Manager.
      { href: '/admin/academies', label: 'Academies', icon: 'academies', academy: true },
      // P14-3 / SN-FS-TOOLS-001 F09: Free Tools registry; Moderator sees a read-only list.
      { href: '/admin/tools', label: 'Tools', icon: 'tools', tool: true },
      // P14-5 / SN-FS-LIB-001 F14: Knowledge Library; Moderator and Course Manager read only.
      { href: '/admin/library', label: 'Library', icon: 'library', library: true },
    ],
  },
  {
    label: 'People and content',
    items: [
      { href: '/admin/users', label: 'Users', icon: 'users' },
      { href: '/admin/instructors', label: 'Instructors', icon: 'instructors' },
      // P14-6 / SN-FS-CH-001 F11/F30: Blog console; Moderator and Course Manager read only.
      { href: '/admin/content/blog', label: 'Blog', icon: 'blog', blog: true },
      // P16-8 / SN-FS-STU-001 §2, SN-UIS-001 §8: Design Studio console; Finance reads read-only.
      { href: '/admin/studio', label: 'Studio', icon: 'studio', studio: true },
      // P17-3 / SN-FS-COM-001 §2, §7.1, SN-UIS-001 §8: Community console for moderators and Administrators.
      { href: '/admin/community', label: 'Community', icon: 'community', community: true },
      { href: '/admin/opportunities', label: 'Opportunities', icon: 'studio', opportunities: true },
      // P15-2 / SN-FS-AI-001 F14: ednori AI console; Finance reads credits, Moderator reads reports.
      { href: '/admin/ai', label: 'AI', icon: 'ai', ai: true },
      { href: '/admin/pages', label: 'Pages', icon: 'pages' },
    ],
  },
  {
    label: 'Finance',
    items: [
      { href: '/admin/orders', label: 'Orders', icon: 'orders' },
      { href: '/admin/withdrawals', label: 'Withdrawals', icon: 'withdrawals' },
      // Finance and Super Administrator only (SN-FS-ADM-F44, P11-7 D3); the link is hidden for staff the
      // ledger guard would send back to the overview.
      { href: '/admin/ledger', label: 'Ledger', icon: 'ledger', finance: true },
      { href: '/admin/referrals', label: 'Referrals', icon: 'referrals' },
    ],
  },
  {
    label: 'System',
    items: [
      { href: '/admin/quiz-retention', label: 'Quiz retention', icon: 'retention', retention: true },
      { href: '/admin/audit', label: 'Audit', icon: 'audit' },
    ],
  },
] as const;

type NavItem = (typeof NAV_GROUPS)[number]['items'][number];
type IconName = NavItem['icon'];

function Icon({ name }: { name: IconName }) {
  const common = 'h-5 w-5 shrink-0';
  if (name === 'overview') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className={common} fill="none" stroke="currentColor" strokeWidth="1.8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 13.5h6v6h-6v-6Zm9-9h6v6h-6v-6Zm0 9h6v6h-6v-6Zm-9-9h6v6h-6v-6Z" />
      </svg>
    );
  }
  if (name === 'users') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className={common} fill="none" stroke="currentColor" strokeWidth="1.8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M16 19.5v-1.2a4.3 4.3 0 0 0-4.3-4.3H7.3A4.3 4.3 0 0 0 3 18.3v1.2M11.5 10.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm9.5 9v-1.2a4.3 4.3 0 0 0-3.2-4.15M15 3.64a3.5 3.5 0 0 1 0 6.72" />
      </svg>
    );
  }
  if (name === 'courses') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className={common} fill="none" stroke="currentColor" strokeWidth="1.8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 5.5A2 2 0 0 1 6.5 3.5H19v15.5H6.5a2 2 0 0 0-2 2v-15.5Zm0 15.5A2 2 0 0 1 6.5 19H19M8 7.5h7" />
      </svg>
    );
  }
  if (name === 'instructors') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className={common} fill="none" stroke="currentColor" strokeWidth="1.8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.5 9 12 4l9.5 5-9.5 5-9.5-5Zm3 4.3v3.6c0 1.3 2.9 2.6 6.5 2.6s6.5-1.3 6.5-2.6v-3.6" />
      </svg>
    );
  }
  if (name === 'orders') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className={common} fill="none" stroke="currentColor" strokeWidth="1.8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M5.5 3.5h13v17l-2.6-1.7-2.6 1.7-2.6-1.7-2.6 1.7-2.6-1.7V3.5Zm3 5h7m-7 3h7m-7 3h4" />
      </svg>
    );
  }
  if (name === 'withdrawals') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className={common} fill="none" stroke="currentColor" strokeWidth="1.8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3.5 8.5h13a1 1 0 0 1 1 1v2.2M3.5 8.5V16a1 1 0 0 0 1 1h7.5" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M13 11.5h6a1 1 0 0 1 1 1v3.5a1 1 0 0 1-1 1h-6a1 1 0 0 1-1-1v-3.5a1 1 0 0 1 1-1Zm3 1.75v2" />
      </svg>
    );
  }
  if (name === 'ledger') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className={common} fill="none" stroke="currentColor" strokeWidth="1.8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M5.5 4.5h13v15h-13v-15Zm3 4h7m-7 3h7m-7 3h4" />
      </svg>
    );
  }
  if (name === 'referrals') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className={common} fill="none" stroke="currentColor" strokeWidth="1.8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.5 8.5v-1a3.5 3.5 0 0 0-3.5-3.5H5.5A3.5 3.5 0 0 0 2 18.5v1M18 8.5v6m-3-3h6" />
      </svg>
    );
  }
  if (name === 'retention') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className={common} fill="none" stroke="currentColor" strokeWidth="1.8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 7.5V12l3 2M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17Z" />
      </svg>
    );
  }
  if (name === 'ai') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className={common} fill="none" stroke="currentColor" strokeWidth="1.8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3.5 14 9l5.5 2-5.5 2-2 5.5-2-5.5L4.5 11 10 9l2-5.5ZM18.5 16.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z" />
      </svg>
    );
  }
  if (name === 'studio') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className={common} fill="none" stroke="currentColor" strokeWidth="1.8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 5.5h15v13h-15v-13Zm3 3h9m-9 3.5h6m-6 3h4" />
      </svg>
    );
  }
  if (name === 'community') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className={common} fill="none" stroke="currentColor" strokeWidth="1.8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M8.5 11.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.5 0a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM2.5 19v-.8a4.5 4.5 0 0 1 4.5-4.5h3a4.5 4.5 0 0 1 4.5 4.5v.8M16.5 14h.8a3.7 3.7 0 0 1 3.7 3.7v1.3" />
      </svg>
    );
  }
  if (name === 'pages') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className={common} fill="none" stroke="currentColor" strokeWidth="1.8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M7 4.5h7l4 4V19.5A1.5 1.5 0 0 1 16.5 21h-9.5A1.5 1.5 0 0 1 5.5 19.5v-13.5A1.5 1.5 0 0 1 7 4.5Zm1.5 6h7m-7 3h7m-7 3h4" />
      </svg>
    );
  }
  if (name === 'categories') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className={common} fill="none" stroke="currentColor" strokeWidth="1.8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 4.5h6v6h-6v-6Zm9 0h6v6h-6v-6Zm0 9h6v6h-6v-6Zm-9 0h6v6h-6v-6Z" />
      </svg>
    );
  }
  if (name === 'academies') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className={common} fill="none" stroke="currentColor" strokeWidth="1.8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 9.5 12 5l9 4.5-9 4.5-9-4.5Z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M6.5 11.3v4.2c0 1.4 2.5 2.8 5.5 2.8s5.5-1.4 5.5-2.8v-4.2M21 9.5v5" />
      </svg>
    );
  }
  if (name === 'tools') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className={common} fill="none" stroke="currentColor" strokeWidth="1.8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18v2.5h2.5l6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4Z" />
      </svg>
    );
  }
  if (name === 'library') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className={common} fill="none" stroke="currentColor" strokeWidth="1.8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 5.5A2 2 0 0 1 6.5 3.5H19v15.5H6.5a2 2 0 0 0-2 2v-15.5Zm0 15.5A2 2 0 0 1 6.5 19H19M8 7.5h7m-7 3h7m-7 3h4" />
      </svg>
    );
  }
  if (name === 'blog') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className={common} fill="none" stroke="currentColor" strokeWidth="1.8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M5 4.5h14v15H5v-15Zm3 4h8m-8 3h8m-8 3h5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={common} fill="none" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="M7 4.5h7l4 4V19.5A1.5 1.5 0 0 1 16.5 21h-9.5A1.5 1.5 0 0 1 5.5 19.5v-13.5A1.5 1.5 0 0 1 7 4.5Zm4 6v5m-2.5-2.5h5" />
    </svg>
  );
}

function isActive(pathname: string, href: string): boolean {
  if (href === '/admin') return pathname === '/admin';
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Admin destinations. `compact` renders the 64 px rail used between `md` and `lg` (DESIGN-SYSTEM s9:
 * "Sidebar collapses to rail"): icon only, with the label kept for screen readers and as a tooltip.
 */
export function AdminSidebarNav({
  onNavigate,
  compact = false,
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
}: {
  onNavigate?: () => void;
  compact?: boolean;
  canFinance?: boolean;
  canAcademies?: boolean;
  canTools?: boolean;
  canLibrary?: boolean;
  canBlog?: boolean;
  canAi?: boolean;
  canStudio?: boolean;
  canCommunity?: boolean;
  canOpportunities?: boolean;
  canQuizRetention?: boolean;
}) {
  const pathname = usePathname() || '';
  const allowed = (item: NavItem) =>
    (!('finance' in item) || canFinance) &&
    (!('academy' in item) || canAcademies) &&
    (!('tool' in item) || canTools) &&
    (!('library' in item) || canLibrary) &&
    (!('blog' in item) || canBlog) &&
    (!('ai' in item) || canAi) &&
    (!('studio' in item) || canStudio) &&
    (!('community' in item) || canCommunity) &&
    (!('opportunities' in item) || canOpportunities) &&
    (!('retention' in item) || canQuizRetention);
  return (
    <nav aria-label="Admin" className="mt-2 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-2 pb-2">
      {NAV_GROUPS.map((group) => {
        const items = group.items.filter(allowed);
        if (items.length === 0) return null;
        return (
          <div key={group.label || 'primary'} className="contents">
            {group.label && (
              <p className={`px-3 pb-1 pt-4 text-[10px] font-bold uppercase tracking-[0.14em] text-ink-muted ${compact ? 'sr-only' : ''}`}>
                {group.label}
              </p>
            )}
            {items.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  onClick={onNavigate}
                  title={compact ? item.label : undefined}
                  className={`relative mb-0.5 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[linear-gradient(100deg,#A855F7_0%,#7C3AED_60%,#6D28D9_100%)] text-white shadow-lg shadow-violet-accent/20'
                      : 'text-ink-secondary hover:bg-surface-overlay/70 hover:text-ink-primary'
                  } ${compact ? 'justify-center' : ''}`}
                >
                  <Icon name={item.icon} />
                  <span className={compact ? 'sr-only' : ''}>{item.label}</span>
                </Link>
              );
            })}
          </div>
        );
      })}
    </nav>
  );
}

export function AdminMobileDrawer({
  actorLabel,
  environmentBadge,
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
}: {
  actorLabel: string;
  environmentBadge?: string | null;
  canFinance?: boolean;
  canAcademies?: boolean;
  canTools?: boolean;
  canLibrary?: boolean;
  canBlog?: boolean;
  canAi?: boolean;
  canStudio?: boolean;
  canCommunity?: boolean;
  canOpportunities?: boolean;
  canQuizRetention?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const panelRef = useDialogFocus(open);
  const pathname = usePathname();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/10 text-ink-secondary hover:text-ink-primary"
        aria-label={open ? 'Close menu' : 'Open menu'}
        aria-expanded={open}
        aria-controls="admin-drawer"
        onClick={() => setOpen((value) => !value)}
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
          {open ? (
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6 6 18" />
          ) : (
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 7h16M4 12h16M4 17h16" />
          )}
        </svg>
      </button>

      <DialogLayer>
        {open && (
          <div className="fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label="Admin menu">
            <button
              type="button"
              className="absolute inset-0 bg-black/60"
              aria-hidden="true"
              tabIndex={-1}
              onClick={() => setOpen(false)}
            />
            <div
              ref={panelRef}
              id="admin-drawer"
              tabIndex={-1}
              className="absolute inset-y-0 left-0 flex h-full w-full max-w-xs flex-col overflow-y-auto border-r border-white/10 bg-surface-raised shadow-2xl"
            >
              <div className="flex h-16 items-center justify-between border-b border-white/10/60 px-4">
                <div className="flex items-center gap-2">
                  <span className="text-lg font-extrabold tracking-tight">
                    ednori<span className="text-ember-from">.</span> admin
                  </span>
                  {environmentBadge && (
                    <span className="rounded-full border border-amber-400/40 bg-amber-400/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-300">
                      {environmentBadge}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/10 text-ink-secondary"
                  aria-label="Close menu"
                  onClick={() => setOpen(false)}
                >
                  <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6 6 18" />
                  </svg>
                </button>
              </div>
              <AdminSidebarNav
                onNavigate={() => setOpen(false)}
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
              <div className="border-t border-white/10/60 px-4 py-4 text-xs text-ink-muted">
                <p className="truncate">{actorLabel}</p>
                <Link href="/dashboard" className="mt-2 inline-block text-ink-secondary hover:text-ink-primary">
                  ← Back to site
                </Link>
              </div>
            </div>
          </div>
        )}
      </DialogLayer>
    </>
  );
}

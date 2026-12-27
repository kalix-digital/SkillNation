'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';

type IconName =
  | 'dashboard'
  | 'ai'
  | 'courses'
  | 'progress'
  | 'certificates'
  | 'bookmarks'
  | 'reviews'
  | 'quizzes'
  | 'referrals'
  | 'notifications'
  | 'purchases'
  | 'wallet'
  | 'profile'
  | 'security'
  | 'logout'
  | 'community'
  | 'premium';

type NavItem = { href: string; label: string; icon: IconName; badge?: number };

/** The learner menu of the Product Owner's mock (14 December 2026), in its order. */
const NAV: Omit<NavItem, 'badge'>[] = [
  { href: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
  { href: '/my-courses', label: 'My Courses', icon: 'courses' },
  { href: '/my-progress', label: 'My Progress', icon: 'progress' },
  { href: '/my-certificates', label: 'My Certificates', icon: 'certificates' },
  { href: '/my-bookmarks', label: 'My Bookmarks', icon: 'bookmarks' },
  { href: '/my-reviews', label: 'My Reviews', icon: 'reviews' },
  { href: '/my-quiz-results', label: 'My Quiz Results', icon: 'quizzes' },
  { href: '/referrals', label: 'Referral Dashboard', icon: 'referrals' },
  { href: '/notifications', label: 'Notifications', icon: 'notifications' },
  { href: '/dashboard/purchases', label: 'Purchase History', icon: 'purchases' },
  { href: '/my-wallet', label: 'My Wallet', icon: 'wallet' },
  { href: '/profile', label: 'Profile Settings', icon: 'profile' },
  { href: '/account-security', label: 'Account Security', icon: 'security' },
];

function Icon({ name, className = 'h-5 w-5' }: { name: IconName; className?: string }) {
  const common = `${className} shrink-0`;
  const props = {
    viewBox: '0 0 24 24',
    'aria-hidden': true as const,
    className: common,
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
  };
  switch (name) {
    case 'ai':
      return (
        <svg {...props}>
          <path strokeLinecap="round" strokeLinejoin="round" d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Zm6.5 10 .9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9.9-2.6Z" />
        </svg>
      );
    case 'dashboard':
      return (
        <svg {...props}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 11.5 12 4l8 7.5V20a1 1 0 0 1-1 1h-4.5v-5.5h-5V21H5a1 1 0 0 1-1-1v-8.5Z" />
        </svg>
      );
    case 'courses':
      return (
        <svg {...props}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M2.5 8.5 12 4l9.5 4.5L12 13 2.5 8.5Zm3 3.4v4.4c0 .7 1.3 1.3 2.9 1.6M21.5 8.5V14" />
        </svg>
      );
    case 'progress':
      return (
        <svg {...props}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 20V12m5 8V6m5 14v-6m5 6V9" />
        </svg>
      );
    case 'certificates':
      return (
        <svg {...props}>
          <circle cx="12" cy="9.5" r="5.5" />
          <path strokeLinecap="round" strokeLinejoin="round" d="m9 14-1 7 4-2.2L16 21l-1-7" />
        </svg>
      );
    case 'bookmarks':
      return (
        <svg {...props}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M6.5 4h11a1 1 0 0 1 1 1v15l-6.5-4-6.5 4V5a1 1 0 0 1 1-1Z" />
        </svg>
      );
    case 'reviews':
      return (
        <svg {...props}>
          <path strokeLinecap="round" strokeLinejoin="round" d="m12 3.5 2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-3-5.4 3 1.1-6L3.2 9.9l6.1-.8L12 3.5Z" />
        </svg>
      );
    case 'quizzes':
      return (
        <svg {...props}>
          <rect x="4" y="3.5" width="16" height="17" rx="2.5" />
          <path strokeLinecap="round" strokeLinejoin="round" d="m8 11 2.2 2.2L16 8.5" />
        </svg>
      );
    case 'referrals':
      return (
        <svg {...props}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.5 9v-1a3.5 3.5 0 0 0-3.5-3.5H5.5A3.5 3.5 0 0 0 2 19v1M18 8.5v6m-3-3h6" />
        </svg>
      );
    case 'notifications':
      return (
        <svg {...props}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M14.5 18.5a2.5 2.5 0 0 1-5 0m9-1.5-1.7-2.8a5 5 0 0 1-.8-2.7V9a4 4 0 1 0-8 0v2.5a5 5 0 0 1-.8 2.7L5.5 17h13Z" />
        </svg>
      );
    case 'purchases':
      return (
        <svg {...props}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M3.5 5h2l2.2 9.5h9.8L20 8H6.6M9.5 19a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm7.5 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" />
        </svg>
      );
    case 'wallet':
      return (
        <svg {...props}>
          <rect x="3" y="6.5" width="18" height="11" rx="2" />
          <path strokeLinecap="round" d="M3 10h18M16 14h2" />
        </svg>
      );
    case 'profile':
      return (
        <svg {...props}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0" />
        </svg>
      );
    case 'security':
      return (
        <svg {...props}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 3 5 6v6c0 4 3 7.5 7 9 4-1.5 7-5 7-9V6l-7-3Z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="m9.5 12 1.8 1.8 3.4-3.6" />
        </svg>
      );
    case 'logout':
      return (
        <svg {...props}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 7V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-2M11 12h10m-3-3 3 3-3 3" />
        </svg>
      );
    case 'community':
      return (
        <svg {...props}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M8.5 11.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.5 0a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM2.5 19v-.8a4.5 4.5 0 0 1 4.5-4.5h3a4.5 4.5 0 0 1 4.5 4.5v.8M16.5 14h.8a3.7 3.7 0 0 1 3.7 3.7v1.3" />
        </svg>
      );
    case 'premium':
      return (
        <svg {...props}>
          <path strokeLinecap="round" strokeLinejoin="round" d="m3 7 4 3 5-6 5 6 4-3-2 12H5L3 7Zm4 12h10" />
        </svg>
      );
    default:
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="8.5" />
          <path strokeLinecap="round" strokeLinejoin="round" d="m14.8 9.2-1.6 4-4 1.6 1.6-4 4-1.6Z" />
        </svg>
      );
  }
}

function activeFor(pathname: string, item: { href: string }): boolean {
  if (item.href === '/dashboard') return pathname === '/dashboard';
  if (item.href === '/my-courses') return pathname === '/my-courses';
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function initialsFor(name: string, email: string): string {
  const source = (name || email).trim();
  const parts = source.split(/\s+/).filter(Boolean);
  const letters = parts.map((part) => part[0]).filter(Boolean).slice(0, 2);
  return (letters.join('') || 'SN').toUpperCase();
}

export function LearnerSidebarNav({
  compact = false,
  instructor = false,
  isAdmin = false,
  showAi = false,
  showCommunity = false,
  showOpportunities = false,
  displayName,
  email,
  unreadCount = 0,
}: {
  compact?: boolean;
  instructor?: boolean;
  isAdmin?: boolean;
  /** SN-UIS-001 §3.10: the sidebar adds AI only while `feature_ai` is on. */
  showAi?: boolean;
  /** P17-3 / SN-UIS-001 §3.12: the sidebar adds Community only while `feature_community` is on. */
  showCommunity?: boolean;
  /** P17-4 / SN-FS-OPP-001 §1: the sidebar adds Opportunities only while `feature_opportunities` is on. */
  showOpportunities?: boolean;
  displayName: string;
  email: string;
  unreadCount?: number;
}) {
  const pathname = usePathname() || '';
  const inInstructorPortal = pathname.startsWith('/instructor');
  const baseNav: NavItem[] = [
    NAV[0] as NavItem,
    ...(showAi ? [{ href: '/ai', label: 'AI Assistant', icon: 'ai' } as NavItem] : []),
    ...(showCommunity ? [{ href: '/communities', label: 'Community', icon: 'community' } as NavItem] : []),
    ...(showOpportunities ? [{ href: '/opportunities', label: 'Opportunities', icon: 'courses' } as NavItem] : []),
    ...NAV.slice(1),
  ];
  let items: NavItem[];
  if (inInstructorPortal) {
    items = [
      { href: '/instructor', label: 'Overview', icon: 'dashboard' },
      { href: '/instructor/courses', label: 'Courses', icon: 'courses' },
      { href: '/instructor/students', label: 'Students', icon: 'referrals' },
      { href: '/instructor/earnings', label: 'Earnings', icon: 'wallet' },
      { href: '/instructor/withdrawals', label: 'Withdrawals', icon: 'purchases' },
      { href: '/dashboard', label: 'Students Dashboard', icon: 'dashboard' },
    ];
  } else {
    items = [...baseNav];
    if (instructor) {
      items = [{ href: '/instructor', label: 'Instructor Portal', icon: 'dashboard' }, ...items];
    }
    if (isAdmin) {
      items = [{ href: '/admin', label: 'Admin Console', icon: 'dashboard' }, ...items];
    }
    if (!instructor) {
      items = [...items, { href: '/instructor', label: 'Apply to teach', icon: 'courses' }];
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-surface-raised">
      {compact ? (
        <div className="flex justify-center pt-2">
          <Link
            href="/dashboard"
            aria-label="Dashboard"
            title={displayName}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[linear-gradient(140deg,#A855F7_0%,#6D28D9_100%)] text-xs font-bold text-white"
          >
            {initialsFor(displayName, email)}
          </Link>
        </div>
      ) : (
        <Link
          href="/profile"
          className="mx-3 flex items-center gap-3 rounded-2xl border border-white/10 bg-surface-raised/70 p-3 transition-colors hover:border-white/20"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(140deg,#FBBF24_0%,#F97316_100%)] text-sm font-bold text-[#241500]">
            {initialsFor(displayName, email)}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1 text-sm font-semibold text-ink-primary">
              <span className="truncate">{displayName || 'Learner'}</span>
              <svg viewBox="0 0 24 24" aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[#38BDF8]" fill="currentColor">
                <path d="M12 2.5 14.3 4l2.7-.2.9 2.6 2.3 1.5-.9 2.6.9 2.6-2.3 1.5-.9 2.6-2.7-.2L12 19.5 9.7 18l-2.7.2-.9-2.6L3.8 14l.9-2.6L9.7 4 12 2.5Z" />
              </svg>
            </span>
            <span className="block text-xs text-ink-secondary">{inInstructorPortal ? 'Instructor' : 'Student'}</span>
          </span>
          <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 shrink-0 text-ink-muted" fill="none" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="m6 9 6 6 6-6" />
          </svg>
        </Link>
      )}

      <nav aria-label={inInstructorPortal ? 'Instructor' : 'Learner'} className="mt-3 min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {items.map((item) => {
          const active = activeFor(pathname, item);
          const badge = item.label === 'Notifications' ? unreadCount : 0;
          return (
            <Link
              key={`${item.label}-${item.href}`}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              title={compact ? item.label : undefined}
              className={`relative flex items-center rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? 'bg-[linear-gradient(100deg,#A855F7_0%,#7C3AED_60%,#6D28D9_100%)] text-white shadow-lg shadow-violet-accent/20'
                  : 'text-ink-secondary hover:bg-surface-overlay/70 hover:text-ink-primary'
              } ${compact ? 'justify-center' : 'gap-3'} mb-0.5`}
            >
              <Icon name={item.icon} />
              <span className={compact ? 'sr-only' : 'flex-1'}>{item.label}</span>
              {badge > 0 && (
                <span
                  className={`inline-flex min-w-[1.15rem] items-center justify-center rounded-full bg-[#EF4444] px-1 text-[10px] font-bold leading-4 text-white ${
                    compact ? 'absolute right-1 top-1' : 'relative'
                  }`}
                >
                  {badge > 9 ? '9+' : badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {!compact && !inInstructorPortal && (
        <div className="mx-3 mb-3 shrink-0 rounded-2xl border border-violet-accent/30 bg-[linear-gradient(160deg,#3B0764_0%,#1B1035_100%)] p-4 text-center">
          <span aria-hidden="true" className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#FBBF24]/15 text-[#FBBF24]">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path strokeLinecap="round" strokeLinejoin="round" d="m3 8 4 2.5L12 4l5 6.5L21 8l-1.8 10.5H4.8L3 8Z" />
            </svg>
          </span>
          <p className="mt-2 text-sm font-bold text-[#FBBF24]">Go Premium</p>
          <p className="mt-1 text-[11px] leading-relaxed text-ink-secondary">
            Unlock more courses with premium access.
          </p>
          <Link
            href="/courses"
            className="mt-3 inline-flex w-full items-center justify-center gap-1 rounded-full bg-[linear-gradient(120deg,#FFA53D_0%,#F05A0B_100%)] px-4 py-2 text-[11px] font-bold text-white"
          >
            Upgrade Now <span aria-hidden="true">→</span>
          </Link>
        </div>
      )}

      <div className="shrink-0 border-t border-surface-line/60">
        <LogoutLink compact={compact} />
      </div>
    </div>
  );
}

function LogoutLink({ compact }: { compact: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  async function signOut() {
    setBusy(true);
    setConfirmOpen(false);
    try {
      await fetch('/api/v1/auth/logout', { method: 'POST' });
    } finally {
      router.push('/');
      router.refresh();
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setConfirmOpen(true)}
        disabled={busy}
      title={compact ? 'Logout' : undefined}
      className={`m-2 flex w-[calc(100%-1rem)] items-center rounded-xl px-3 py-2.5 text-sm font-medium text-ink-secondary transition-colors hover:bg-surface-overlay/70 hover:text-ink-primary disabled:opacity-60 ${
        compact ? 'justify-center' : 'gap-3'
      }`}
    >
      <Icon name="logout" />
      <span className={compact ? 'sr-only' : ''}>{busy ? 'Logging out…' : 'Logout'}</span>
    </button>

      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Confirm logout">
          <div className="w-full max-w-sm rounded-2xl border border-surface-line bg-surface-raised p-6 shadow-2xl">
            <h2 className="text-lg font-bold text-ink-primary">Log out?</h2>
            <p className="mt-2 text-sm text-ink-secondary">Are you sure you want to log out?</p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className="btn-ghost !py-2" onClick={() => setConfirmOpen(false)}>
                Cancel
              </button>
              <button type="button" className="btn-primary !py-2" onClick={() => void signOut()} disabled={busy}>
                {busy ? 'Logging out…' : 'Log out'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

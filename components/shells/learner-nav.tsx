'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

type NavItem = {
  href: string;
  label: string;
  icon: 'dashboard' | 'learning' | 'explore' | 'earnings' | 'withdrawals' | 'referrals' | 'profile';
};

const NAV: NavItem[] = [
  { href: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
  // A distinct destination: the dashboard carries "My courses" under this anchor, so the two
  // sidebar entries no longer land on the same place (P12 audit).
  { href: '/dashboard#my-courses', label: 'My Learning', icon: 'learning' },
  { href: '/courses', label: 'Explore', icon: 'explore' },
  { href: '/referrals', label: 'Referrals', icon: 'referrals' },
  { href: '/profile', label: 'Profile', icon: 'profile' },
];

/** SN-UIS-001 §2.3/§7: Overview, Courses, Students, Earnings and Withdrawals for an approved
 * instructor; "Switch to learning" sits on the overview itself. */
const INSTRUCTOR_NAV: NavItem[] = [
  { href: '/instructor', label: 'Overview', icon: 'dashboard' },
  { href: '/instructor/courses', label: 'Courses', icon: 'learning' },
  { href: '/instructor/students', label: 'Students', icon: 'explore' },
  { href: '/instructor/earnings', label: 'Earnings', icon: 'earnings' },
  { href: '/instructor/withdrawals', label: 'Withdrawals', icon: 'withdrawals' },
];

const BOTTOM_NAV: NavItem[] = [
  { href: '/dashboard', label: 'Home', icon: 'dashboard' },
  { href: '/dashboard#my-courses', label: 'My Learning', icon: 'learning' },
  { href: '/courses', label: 'Explore', icon: 'explore' },
  { href: '/profile', label: 'Profile', icon: 'profile' },
];

function Icon({ name }: { name: NavItem['icon'] }) {
  const common = 'h-5 w-5 shrink-0';
  if (name === 'dashboard') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className={common} fill="none" stroke="currentColor" strokeWidth="1.8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 11.5 12 4l8 7.5V20a1 1 0 0 1-1 1h-4.5v-5.5h-5V21H5a1 1 0 0 1-1-1v-8.5Z" />
      </svg>
    );
  }
  if (name === 'learning') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className={common} fill="none" stroke="currentColor" strokeWidth="1.8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 6.5 12 3l7.5 3.5L12 10 4.5 6.5Zm0 0V14L12 17.5M19.5 6.5V14M12 10v7.5" />
      </svg>
    );
  }
  if (name === 'explore') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className={common} fill="none" stroke="currentColor" strokeWidth="1.8">
        <circle cx="12" cy="12" r="8.5" />
        <path strokeLinecap="round" strokeLinejoin="round" d="m14.8 9.2-1.6 4-4 1.6 1.6-4 4-1.6Z" />
      </svg>
    );
  }
  if (name === 'earnings') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className={common} fill="none" stroke="currentColor" strokeWidth="1.8">
        <rect x="3" y="6.5" width="18" height="11" rx="2" />
        <circle cx="12" cy="12" r="2.6" />
        <path strokeLinecap="round" d="M6.5 9.5v5M17.5 9.5v5" />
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
  if (name === 'referrals') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className={common} fill="none" stroke="currentColor" strokeWidth="1.8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.5 8.5v-1a3.5 3.5 0 0 0-3.5-3.5H5.5A3.5 3.5 0 0 0 2 18.5v1M18 8.5v6m-3-3h6" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={common} fill="none" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0" />
    </svg>
  );
}

function activeFor(pathname: string, item: NavItem): boolean {
  // The overview must not stay lit on /instructor/courses and /instructor/students.
  if (item.href === '/instructor') return pathname === '/instructor';
  if (item.label === 'My Learning') return pathname.startsWith('/learn');
  if (item.label === 'Explore') return pathname.startsWith('/courses');
  if (item.href === '/dashboard' && item.label === 'Dashboard') {
    return pathname === '/dashboard' || pathname.startsWith('/dashboard/');
  }
  if (item.label === 'Dashboard' || item.label === 'Home') return pathname === '/dashboard';
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function LearnerSidebarNav({
  compact = false,
  instructor = false,
}: {
  compact?: boolean;
  instructor?: boolean;
}) {
  const pathname = usePathname() || '';
  const items = instructor ? [...INSTRUCTOR_NAV, ...NAV] : NAV;
  return (
    <nav aria-label={instructor ? 'Instructor' : 'Learner'} className="mt-2 flex flex-1 flex-col gap-1 px-2">
      {items.map((item) => {
        const active = activeFor(pathname, item);
        return (
          <Link
            key={`${item.label}-${item.href}`}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            title={compact ? item.label : undefined}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
              active
                ? 'bg-surface-overlay text-ink-primary'
                : 'text-ink-secondary hover:bg-surface-overlay/70 hover:text-ink-primary'
            } ${compact ? 'justify-center' : ''}`}
          >
            <Icon name={item.icon} />
            <span className={compact ? 'sr-only' : ''}>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function LearnerBottomTabs() {
  const pathname = usePathname() || '';
  return (
    <nav
      aria-label="Learner tabs"
      className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-surface-line/60 bg-surface-raised/95 backdrop-blur md:hidden"
    >
      {BOTTOM_NAV.map((item) => {
        const active = activeFor(pathname, item);
        return (
          <Link
            key={`${item.label}-tab`}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={`flex flex-col items-center gap-1 px-2 py-2 text-[11px] font-medium ${
              active ? 'text-ember-from' : 'text-ink-secondary'
            }`}
          >
            <Icon name={item.icon} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

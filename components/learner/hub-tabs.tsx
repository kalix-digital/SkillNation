'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export type HubTab = { href: string; label: string };

/** Tabs for the learning hub: one entry point from the sidebar, the sections link to each other. */
export const LEARNING_TABS: HubTab[] = [
  { href: '/my-courses', label: 'Courses' },
  { href: '/my-progress', label: 'Progress' },
  { href: '/my-certificates', label: 'Certificates' },
  { href: '/my-quiz-results', label: 'Quiz Results' },
  { href: '/my-reviews', label: 'Reviews' },
  { href: '/my-bookmarks', label: 'Bookmarks' },
];

/** Tabs for the rewards hub: referrals, wallet and purchase history. */
export const REWARDS_TABS: HubTab[] = [
  { href: '/referrals', label: 'Referrals' },
  { href: '/my-wallet', label: 'Wallet' },
  { href: '/dashboard/purchases', label: 'Purchases' },
];

/** Tabs for the instructor portal: overview and the four working sections share one strip. */
export const INSTRUCTOR_TABS: HubTab[] = [
  { href: '/instructor', label: 'Overview' },
  { href: '/instructor/courses', label: 'Courses' },
  { href: '/instructor/students', label: 'Students' },
  { href: '/instructor/earnings', label: 'Earnings' },
  { href: '/instructor/withdrawals', label: 'Withdrawals' },
];

/** Tabs for the settings hub. */
export const SETTINGS_TABS: HubTab[] = [
  { href: '/settings', label: 'General' },
  { href: '/settings/profile', label: 'Profile' },
  { href: '/settings/preferences', label: 'Preferences' },
  { href: '/settings/security', label: 'Security' },
];

function isActive(pathname: string, href: string): boolean {
  if (href === '/settings') return pathname === '/settings';
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Underline tab strip used by the learning, rewards and settings hubs (YouTube channel tabs and
 * Netflix account tabs pattern). It scrolls sideways on a phone and never wraps into a second row.
 */
export function HubTabs({ label, tabs }: { label: string; tabs: HubTab[] }) {
  const pathname = usePathname() || '';
  return (
    <nav
      aria-label={label}
      className="mb-6 flex gap-1 overflow-x-auto border-b border-white/10 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {tabs.map((tab) => {
        const active = isActive(pathname, tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? 'page' : undefined}
            className={`relative shrink-0 border-b-2 px-3.5 py-2.5 text-sm font-semibold transition-colors ${
              active
                ? 'border-[#FF7A18] text-ink-primary'
                : 'border-transparent text-ink-secondary hover:text-ink-primary'
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}

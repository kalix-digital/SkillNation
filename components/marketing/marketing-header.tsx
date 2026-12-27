'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Brand } from '@/components/marketing/brand';
import { NotificationBell } from '@/components/notifications/bell';
import { AvatarMenu } from '@/components/shells/avatar-menu';
import { DialogLayer } from '@/components/shells/dialog-layer';
import { useDialogFocus } from '@/components/shells/use-dialog-focus';

type MarketingActor = {
  displayName: string;
  email: string;
} | null;

/**
 * Marketing navigation (home redesign, 12 December 2026).
 *
 * Blog opens `/blog` and Instructors opens the `/instructors` directory; each profile is at
 * `/instructors/[slug]`.
 */
const LINKS = [
  { href: '/', label: 'Home' },
  { href: '/courses', label: 'Courses' },
  { href: '/blog', label: 'Blog' },
] as const;

export function MarketingHeader({
  actor,
  showAcademies = false,
  showTools = false,
  showLibrary = false,
  showCommunity = false,
  showOpportunities = false,
}: {
  actor: MarketingActor;
  /** SN-UIS-001 §2.1: show the Academies link only while `feature_academies` is on. */
  showAcademies?: boolean;
  /** SN-UIS-001 §2.1: show the Tools link only while `feature_tools` is on. */
  showTools?: boolean;
  /** SN-UIS-001 §2.1: show the Library link only while `feature_library` is on. */
  showLibrary?: boolean;
  /** P17-3 / SN-UIS-001 §3.12: show the Community link only while `feature_community` is on. */
  showCommunity?: boolean;
  /** P17-4 / SN-FS-OPP-001 §1: show the Opportunities link only while `feature_opportunities` is on. */
  showOpportunities?: boolean;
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

  // Crossing `md` hides the panel with CSS; without this the body would stay scroll-locked with no
  // visible control to release it (RWD-09).
  useEffect(() => {
    const wide = window.matchMedia('(min-width: 768px)');
    function onChange(event: MediaQueryListEvent) {
      if (event.matches) setOpen(false);
    }
    wide.addEventListener('change', onChange);
    return () => wide.removeEventListener('change', onChange);
  }, []);

  const isHome = pathname === '/';
  // SN-UIS-001 §2.1, SN-FS-CH-F25: only live destinations; flagged hubs appear only when open.
  const links = [
    LINKS[0],
    ...(showAcademies ? [{ href: '/academies', label: 'Academies' } as const] : []),
    LINKS[1],
    ...(showTools ? [{ href: '/tools', label: 'Tools' } as const] : []),
    ...(showLibrary ? [{ href: '/library', label: 'Library' } as const] : []),
    ...(showCommunity ? [{ href: '/communities', label: 'Community' } as const] : []),
    ...(showOpportunities ? [{ href: '/opportunities', label: 'Opportunities' } as const] : []),
    LINKS[2],
  ];

  return (
    <header className="relative z-30 border-b border-white/5 bg-surface-base/95 backdrop-blur">
      <div className="mx-auto flex max-w-page items-center gap-4 px-5 py-4 sm:px-8">
        <Brand />

        <nav aria-label="Primary" className="ml-4 hidden items-center gap-1 lg:flex">
          {links.map((link) => {
            const active =
              link.href === '/'
                ? isHome
                : pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? 'page' : undefined}
                className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-violet-accent/20 text-violet-accent'
                    : 'text-ink-secondary hover:text-ink-primary'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <form role="search" action="/search" method="get" className="ml-auto hidden xl:block">
          <label htmlFor="header-course-search" className="sr-only">
            Search SkillNation
          </label>
          <div className="flex items-center gap-2 rounded-full border border-white/10 bg-surface-overlay px-4 py-2">
            <svg viewBox="0 0 24 24" className="h-4 w-4 text-ink-muted" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="7" />
              <path strokeLinecap="round" d="m20 20-3.5-3.5" />
            </svg>
            <input
              id="header-course-search"
              type="search"
              name="q"
              placeholder="Search SkillNation..."
              className="w-44 bg-transparent text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none"
            />
          </div>
        </form>

        <div className="ml-auto flex items-center gap-2 xl:ml-0">
          {actor ? (
            <>
              <NotificationBell />
              <Link href="/dashboard" className="hidden rounded-full bg-ember-gradient px-5 py-2.5 text-sm font-semibold text-surface-base sm:inline-flex">
                Dashboard
              </Link>
              <div className="hidden sm:block">
                <AvatarMenu displayName={actor.displayName} email={actor.email} />
              </div>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="hidden rounded-full border border-white/15 px-5 py-2.5 text-sm font-medium text-ink-primary transition-colors hover:border-white/40 sm:inline-flex"
              >
                Login
              </Link>
              <Link
                href="/register"
                className="hidden rounded-full bg-ember-gradient px-5 py-2.5 text-sm font-semibold text-surface-base sm:inline-flex"
              >
                Sign up
              </Link>
            </>
          )}

          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 text-ink-secondary hover:text-ink-primary lg:hidden"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            aria-controls="marketing-mobile-menu"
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
        </div>
      </div>

      <DialogLayer>
        {open && (
          <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
            <button
              type="button"
              className="absolute inset-0 bg-black/60"
              aria-hidden="true"
              tabIndex={-1}
              onClick={() => setOpen(false)}
            />
            <div
              ref={panelRef}
              id="marketing-mobile-menu"
              tabIndex={-1}
              className="absolute inset-y-0 right-0 flex h-full w-full max-w-sm flex-col overflow-y-auto border-l border-white/10 bg-surface-base p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <Brand />
                <button
                  type="button"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 text-ink-secondary"
                  aria-label="Close menu"
                  onClick={() => setOpen(false)}
                >
                  <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6 6 18" />
                  </svg>
                </button>
              </div>

              <form role="search" action="/search" method="get" className="mt-6">
                <label htmlFor="mobile-course-search" className="sr-only">
                  Search SkillNation
                </label>
                <input
                  id="mobile-course-search"
                  type="search"
                  name="q"
                  placeholder="Search SkillNation..."
                  className="w-full rounded-full border border-white/10 bg-surface-overlay px-4 py-2.5 text-sm text-ink-primary placeholder:text-ink-muted"
                />
              </form>

              <nav aria-label="Mobile" className="mt-4 flex flex-1 flex-col gap-1">
                {links.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="rounded-xl px-4 py-3 text-base font-medium text-ink-secondary hover:bg-surface-raised hover:text-ink-primary"
                    onClick={() => setOpen(false)}
                  >
                    {link.label}
                  </Link>
                ))}
              </nav>

              <div className="mt-6 border-t border-white/10 pt-6">
                {actor ? (
                  <div className="space-y-3">
                    <Link href="/dashboard" className="btn-primary w-full" onClick={() => setOpen(false)}>
                      Dashboard
                    </Link>
                    <Link href="/profile" className="btn-ghost w-full" onClick={() => setOpen(false)}>
                      Profile and settings
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <Link href="/register" className="btn-primary w-full" onClick={() => setOpen(false)}>
                      Sign up
                    </Link>
                    <Link href="/login" className="btn-ghost w-full" onClick={() => setOpen(false)}>
                      Login
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </DialogLayer>
    </header>
  );
}

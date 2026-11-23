'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { NotificationBell } from '@/components/notifications/bell';
import { AvatarMenu } from '@/components/shells/avatar-menu';
import { DialogLayer } from '@/components/shells/dialog-layer';
import { useDialogFocus } from '@/components/shells/use-dialog-focus';

type MarketingActor = {
  displayName: string;
  email: string;
} | null;

const LINKS = [
  { href: '/', label: 'Home' },
  { href: '/#categories', label: 'Categories' },
  { href: '/courses', label: 'Courses' },
  // Not in UI-SPEC s4's four-link nav; it shows from `lg`, where the bar has room for it (RWD-11).
  { href: '/courses?price=free', label: 'Free courses', wideOnly: true },
  { href: '/help', label: 'Help' },
  // SN-UIS-001 s4's secondary nav entry. Shown from `lg` with the other wide-only link so the
  // 768 px bar cannot overflow again (RWD-11).
  { href: '/teach', label: 'Teach on SkillNation', wideOnly: true },
] as const;

export function MarketingHeader({ actor }: { actor: MarketingActor }) {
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

  return (
    <header className="border-b border-surface-line/60">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-6 py-5">
        <Link href="/" className="text-xl font-extrabold tracking-tight">
          SkillNation<span className="text-ember-from">.</span>
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-4 text-sm text-ink-secondary md:flex lg:gap-8">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              className={`transition-colors hover:text-ink-primary ${
                'wideOnly' in link && link.wideOnly ? 'hidden lg:inline' : ''
              }`}
              href={link.href}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {actor ? (
            <>
              <NotificationBell />
              <Link href="/dashboard" className="btn-primary hidden !px-5 !py-2.5 sm:inline-flex">
                Dashboard
              </Link>
              <div className="hidden sm:block">
                <AvatarMenu displayName={actor.displayName} email={actor.email} />
              </div>
            </>
          ) : (
            <>
              <Link href="/login" className="hidden text-sm font-medium text-ink-secondary hover:text-ink-primary sm:inline-flex">
                Log in
              </Link>
              <Link href="/register" className="btn-primary hidden !px-5 !py-2.5 sm:inline-flex">
                Sign up
              </Link>
            </>
          )}

          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-surface-line text-ink-secondary hover:text-ink-primary md:hidden"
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
          <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true" aria-label="Menu">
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
              className="absolute inset-y-0 right-0 flex h-full w-full max-w-sm flex-col overflow-y-auto border-l border-surface-line bg-surface-base p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <span className="text-lg font-extrabold tracking-tight">
                  SkillNation<span className="text-ember-from">.</span>
                </span>
                <button
                  type="button"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-surface-line text-ink-secondary"
                  aria-label="Close menu"
                  onClick={() => setOpen(false)}
                >
                  <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6 6 18" />
                  </svg>
                </button>
              </div>

              <nav aria-label="Mobile" className="mt-8 flex flex-1 flex-col gap-2">
                {LINKS.map((link) => (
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

              <div className="mt-6 border-t border-surface-line pt-6">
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
                      Log in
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

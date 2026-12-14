import type { ReactNode } from 'react';
import Link from 'next/link';
import { Brand, BrandMark } from '@/components/marketing/brand';

/**
 * The auth screens' frame (Product Owner mock, 14 December 2026): the brand and a way out at the
 * top, the story on the left and the form card on the right. It provides the page's `main`
 * landmark, and the card's `h1` is the page heading, so every auth screen has one of each.
 *
 * The card holds the form; the left column is supplied by the page, so each screen tells its own
 * story from the same frame.
 */
export function AuthShell({
  topRight,
  hero,
  title,
  subtitle,
  children,
  cardFooter,
  mark = true,
}: {
  topRight?: ReactNode;
  hero: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  cardFooter?: ReactNode;
  mark?: boolean;
}) {
  return (
    <main className="relative isolate min-h-screen overflow-hidden bg-surface-base">
      {/* Backdrop: the mock's violet field with orange light. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(80%_60%_at_15%_0%,rgba(124,58,237,0.35)_0%,rgba(10,10,15,0)_60%),radial-gradient(60%_50%_at_95%_10%,rgba(124,58,237,0.22)_0%,rgba(10,10,15,0)_60%),radial-gradient(50%_40%_at_80%_100%,rgba(255,122,24,0.22)_0%,rgba(10,10,15,0)_65%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 top-1/3 -z-10 h-72 w-72 rounded-full bg-ember-to/15 blur-3xl"
      />

      <div className="mx-auto w-full max-w-[84rem] px-5 pb-12 sm:px-8">
        <header className="flex flex-wrap items-center justify-between gap-4 py-5">
          <Brand />
          {topRight}
        </header>

        <div className="mt-2 grid gap-10 lg:min-h-[calc(100vh-7rem)] lg:grid-cols-[1.02fr_0.98fr] lg:items-center lg:gap-12">
          {/* On a phone the story is hidden, so the form sits at the top and needs no scrolling. */}
          <div className="relative hidden lg:block">{hero}</div>

          <div className="relative mt-2 rounded-[26px] border border-violet-accent/25 bg-[linear-gradient(160deg,rgba(42,29,74,0.92)_0%,rgba(18,14,32,0.97)_55%,rgba(14,11,26,0.98)_100%)] p-6 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)] sm:p-8">
            <div className="text-center">
              {mark && <BrandMark className="mx-auto h-14 w-14" />}
              <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-ink-primary sm:text-4xl">{title}</h1>
              {subtitle && <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-ink-secondary">{subtitle}</p>}
            </div>

            <div className="mt-7 space-y-5">{children}</div>

            {cardFooter && <div className="mt-6 text-center text-xs text-ink-secondary">{cardFooter}</div>}
          </div>
        </div>
      </div>
    </main>
  );
}

/** The mock's small top-right pill link, used by every auth screen. */
export function AuthPillLink({ href, label, children }: { href: string; label: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 text-sm text-ink-secondary">
      <span className="hidden sm:inline">{label}</span>
      <Link
        href={href}
        className="inline-flex items-center gap-2 rounded-full border border-violet-accent/60 px-5 py-2.5 text-sm font-semibold text-ink-primary transition-colors hover:border-violet-accent hover:bg-violet-accent/10"
      >
        {children}
      </Link>
    </div>
  );
}

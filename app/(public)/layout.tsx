import Link from 'next/link';
import { NotificationBell } from '@/components/notifications/bell';

/** Marketing shell (SN-UIS-001 s2.1). */
export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <header className="border-b border-surface-line/60">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <Link href="/" className="text-xl font-extrabold tracking-tight">
            SkillNation<span className="text-ember-from">.</span>
          </Link>
          <nav aria-label="Primary" className="hidden items-center gap-8 text-sm text-ink-secondary md:flex">
            <Link className="transition-colors hover:text-ink-primary" href="/">Home</Link>
            <Link className="transition-colors hover:text-ink-primary" href="/courses">Courses</Link>
            <Link className="transition-colors hover:text-ink-primary" href="/courses?price=free">Free courses</Link>
            <Link className="transition-colors hover:text-ink-primary" href="/help">Help</Link>
          </nav>
          <div className="flex items-center gap-3">
            <NotificationBell />
            <Link href="/courses" className="btn-primary !px-5 !py-2.5">
              Start learning
            </Link>
          </div>
        </div>
      </header>

      {children}

      <footer className="mt-16 border-t border-surface-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-10 text-sm text-ink-muted sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="font-medium text-ink-secondary">SkillNation. — Learn. Create. Teach. Earn.</p>
            <p className="mt-1">© 2026 Kalix Digital Solutions</p>
          </div>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-x-10 gap-y-2 sm:grid-cols-3">
            <Link className="hover:text-ink-primary" href="/about">About</Link>
            <Link className="hover:text-ink-primary" href="/contact">Contact</Link>
            <Link className="hover:text-ink-primary" href="/help">Help</Link>
            <Link className="hover:text-ink-primary" href="/terms">Terms</Link>
            <Link className="hover:text-ink-primary" href="/privacy">Privacy</Link>
            <Link className="hover:text-ink-primary" href="/refunds">Refunds</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

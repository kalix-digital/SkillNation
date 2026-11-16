import Link from 'next/link';
import { NotificationBell } from '@/components/notifications/bell';

/** Marketing shell (SN-UIS-001 s2.1). Authenticated states arrive with the identity flow. */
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
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-6 py-8 text-sm text-ink-muted sm:flex-row sm:items-center sm:justify-between">
          <span>SkillNation. — Learn. Create. Teach. Earn.</span>
          <span>© 2026 Kalix Digital Solutions</span>
        </div>
      </footer>
    </div>
  );
}

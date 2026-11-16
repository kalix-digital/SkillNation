import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getPageActor } from '@/lib/auth/page-actor';

/** Staff shell (SN-UIS-001 s7). Every admin page sits behind this guard. */
export const dynamic = 'force-dynamic';

const NAV = [
  { href: '/admin', label: 'Overview' },
  { href: '/admin/users', label: 'Users' },
  { href: '/admin/courses', label: 'Courses' },
  { href: '/admin/categories', label: 'Categories' },
  { href: '/admin/audit', label: 'Audit' },
];

const STAFF = ['admin', 'course_manager', 'moderator', 'finance', 'super_admin'];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/admin');
  if (!actor.roles.some((role) => STAFF.includes(role))) redirect('/dashboard');

  return (
    <div className="min-h-screen">
      <header className="border-b border-surface-line/60">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <Link href="/admin" className="text-lg font-extrabold tracking-tight">
            SkillNation<span className="text-ember-from">.</span> admin
          </Link>
          <nav aria-label="Admin" className="flex flex-wrap gap-5 text-sm text-ink-secondary">
            {NAV.map((item) => (
              <Link key={item.href} href={item.href} className="hover:text-ink-primary">
                {item.label}
              </Link>
            ))}
          </nav>
          <span className="text-xs text-ink-muted">
            {actor.displayName || actor.email} · {actor.roles.join(', ') || 'no role'}
          </span>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
    </div>
  );
}

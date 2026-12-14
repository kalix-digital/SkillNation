import Link from 'next/link';
import { redirect } from 'next/navigation';
import { MarkAllButton } from '@/components/notifications/mark-all-button';
import { getPageActor } from '@/lib/auth/page-actor';
import { listMyNotifications } from '@/modules/notifications';

export const metadata = { title: 'Notifications' };
export const dynamic = 'force-dynamic';

function when(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/** All in-app notifications for the signed-in learner (SN-FS-OTH-001 s7). */
export default async function NotificationsPage() {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/notifications');

  const page = await listMyNotifications(actor.id, 50);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Notifications</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            {page.unreadCount > 0 ? `${page.unreadCount} unread` : 'You are all caught up.'}
          </p>
        </div>
        <MarkAllButton disabled={page.unreadCount === 0} />
      </div>

      {page.items.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-white/10 bg-surface-raised/80 p-10 text-center">
          <p className="text-base font-semibold">You have no notifications yet</p>
          <p className="mt-2 text-sm text-ink-secondary">Enrolment notices and account messages appear here.</p>
          <Link className="btn-primary mt-5" href="/courses">
            Browse courses
          </Link>
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {page.items.map((item) => (
            <li key={item.id}>
              <Link
                href={`/notifications/${item.id}`}
                className={`flex gap-3 rounded-2xl border px-4 py-3 transition-colors hover:border-white/25 ${
                  item.readAt === null ? 'border-[#38BDF8]/40 bg-surface-raised' : 'border-surface-line bg-surface-raised/60'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${item.readAt === null ? 'bg-[#38BDF8]' : 'bg-surface-line'}`}
                />
                <span className="min-w-0 flex-1">
                  <span className={`block text-sm ${item.readAt === null ? 'font-semibold text-ink-primary' : 'text-ink-secondary'}`}>
                    {item.title}
                  </span>
                  {item.body && <span className="mt-1 line-clamp-2 block text-xs text-ink-muted">{item.body}</span>}
                </span>
                <span className="shrink-0 text-[11px] text-ink-muted">{when(item.createdAt)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

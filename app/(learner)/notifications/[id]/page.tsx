import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { MarkRead } from '@/components/notifications/mark-read';
import { getPageActor } from '@/lib/auth/page-actor';
import { getMyNotification } from '@/modules/notifications';

export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function when(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/** One notification of the signed-in learner; another account's id is not found. */
export default async function NotificationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await getPageActor();
  const { id } = await params;
  if (!actor) redirect(`/login?next=/notifications/${id}`);
  if (!UUID.test(id)) notFound();

  const item = await getMyNotification(actor.id, id);
  if (!item) notFound();

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <MarkRead ids={[item.id]} />
      <Link href="/notifications" className="inline-flex items-center gap-2 text-xs font-semibold text-ink-secondary hover:text-ink-primary">
        <span aria-hidden="true">←</span> All notifications
      </Link>

      <article className="mt-4 rounded-2xl border border-white/10 bg-surface-raised/80 p-6">
        <p className="text-[11px] uppercase tracking-wide text-ink-muted">{item.kind.replaceAll('_', ' ')}</p>
        <h1 className="mt-2 text-xl font-bold tracking-tight">{item.title}</h1>
        <p className="mt-1 text-xs text-ink-muted">{when(item.createdAt)}</p>
        {item.body && <p className="mt-5 whitespace-pre-line text-sm leading-relaxed text-ink-secondary">{item.body}</p>}
        {item.linkPath && (
          <Link className="btn-primary mt-6" href={item.linkPath}>
            Open
          </Link>
        )}
      </article>
    </div>
  );
}

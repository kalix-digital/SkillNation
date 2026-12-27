import Link from 'next/link';
import type { ReactNode } from 'react';

/**
 * Shared visual primitives for the admin console.
 *
 * These mirror the instructor and student surfaces: a gradient hero header, raised surface panels,
 * gradient icon stat tiles, pill buttons and badge colours. They carry no data logic, so a page only
 * decides what to show and the shell decides how it looks.
 */

export function AdminPageHeader({
  eyebrow = 'Admin',
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-[linear-gradient(115deg,#0D0F1D_0%,#1C1038_52%,#2E1A5E_100%)] p-6 sm:p-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[radial-gradient(circle,rgba(255,122,24,0.4)_0%,rgba(10,10,15,0)_70%)]"
      />
      <div className="relative z-10 flex flex-wrap items-start justify-between gap-5">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-accent">{eyebrow}</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
          {description && (
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/75">{description}</p>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </section>
  );
}

export function AdminStatTile({
  label,
  value,
  tone = 'bg-[linear-gradient(140deg,#A855F7_0%,#6D28D9_100%)]',
  icon,
  href,
}: {
  label: string;
  value: ReactNode;
  tone?: string;
  icon?: ReactNode;
  href?: string;
}) {
  const body = (
    <>
      {icon ? (
        <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-white ${tone}`}>
          {icon}
        </span>
      ) : (
        <span className={`h-10 w-1.5 shrink-0 rounded-full ${tone}`} />
      )}
      <span className="min-w-0">
        <span className="block truncate text-xs text-ink-secondary">{label}</span>
        <span className="block text-2xl font-extrabold tracking-tight">{value}</span>
      </span>
    </>
  );

  const className =
    'flex items-center gap-4 rounded-2xl border border-white/10 bg-surface-raised/80 p-4 transition-colors';
  if (href) {
    return (
      <Link href={href} className={`${className} hover:border-white/25`}>
        {body}
      </Link>
    );
  }
  return <div className={className}>{body}</div>;
}

export function AdminAlert({
  tone = 'info',
  children,
}: {
  tone?: 'info' | 'success' | 'error' | 'warning';
  children: ReactNode;
}) {
  const tones: Record<string, string> = {
    info: 'border-white/10 bg-surface-raised/80 text-ink-secondary',
    success: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200',
    error: 'border-red-500/40 bg-red-500/10 text-red-200',
    warning: 'border-amber-400/40 bg-amber-400/10 text-amber-200',
  };
  return (
    <p
      role={tone === 'error' || tone === 'warning' ? 'alert' : 'status'}
      className={`mt-4 rounded-2xl border px-4 py-3 text-sm ${tones[tone]}`}
    >
      {children}
    </p>
  );
}

/** Pill classes shared by lifecycle/filter links across the console. */
export function filterPill(active: boolean): string {
  return active
    ? 'border-transparent bg-[linear-gradient(100deg,#FFA53D_0%,#F05A0B_100%)] text-white shadow-lg shadow-black/25'
    : 'border-white/10 bg-white/5 text-ink-secondary hover:border-white/25 hover:text-ink-primary';
}

/** Pill classes for state badges. */
export const STATE_BADGE: Record<string, string> = {
  published: 'bg-[#34D399]/20 text-[#6EE7B7]',
  approved: 'bg-[#34D399]/20 text-[#6EE7B7]',
  paid: 'bg-[#34D399]/20 text-[#6EE7B7]',
  fulfilled: 'bg-[#34D399]/20 text-[#6EE7B7]',
  active: 'bg-[#34D399]/20 text-[#6EE7B7]',
  submitted: 'bg-[#FBBF24]/20 text-[#FCD34D]',
  pending: 'bg-[#38C6F4]/20 text-[#7DD3FC]',
  requested: 'bg-[#FBBF24]/20 text-[#FCD34D]',
  changes_requested: 'bg-[#FBBF24]/20 text-[#FCD34D]',
  rejected: 'bg-red-500/20 text-red-300',
  failed: 'bg-red-500/20 text-red-300',
  suspended: 'bg-red-500/20 text-red-300',
  deactivated: 'bg-white/10 text-ink-muted',
  draft: 'bg-white/10 text-ink-secondary',
  unpublished: 'bg-white/10 text-ink-secondary',
  archived: 'bg-white/10 text-ink-muted',
};

export function badgeFor(state: string): string {
  return STATE_BADGE[state] ?? 'bg-white/10 text-ink-secondary';
}

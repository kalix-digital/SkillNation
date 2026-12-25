import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { communityEnabled } from '@/lib/settings';
import { listCommunityGroups } from '@/modules/community';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Community',
  description:
    'SkillNation Community: moderated interest groups where signed-in learners help each other with study, career and creative work.',
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * `/communities` (SN-UIS-001 §3.12, SN-FS-COM-001 §3). Published groups by purpose category with
 * real member and post counts. No global post feed, no ranking and no fake groups.
 */
export default async function CommunitiesPage({ searchParams }: { searchParams: SearchParams }) {
  if (!(await communityEnabled())) notFound();

  const params = await searchParams;
  const selectedSlug = typeof params.category === 'string' ? params.category : null;
  const result = await listCommunityGroups();
  const categories = result.ok ? result.value.categories : [];
  const groups = result.ok ? result.value.groups : [];
  const selected = selectedSlug ? categories.find((item) => item.slug === selectedSlug) ?? null : null;
  const visible = selected ? groups.filter((group) => group.categoryId === selected.id) : groups;
  const categoryOrder = new Map(categories.map((item, index) => [item.id, index]));
  const sorted = [...visible].sort(
    (a, b) => (categoryOrder.get(a.categoryId) ?? 99) - (categoryOrder.get(b.categoryId) ?? 99) || a.title.localeCompare(b.title),
  );

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-accent">SkillNation Community</p>
      <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-ink-primary sm:text-3xl">
        Moderated interest groups
      </h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-secondary">
        Community is a set of moderated interest groups, not an open social network. Anyone can read a
        published group. Signed-in learners aged 18 and over can post, comment, mark Helpful and follow
        a group after accepting the{' '}
        <Link href="/community-guidelines" className="underline">
          Community Guidelines
        </Link>
        .
      </p>

      <nav aria-label="Purpose categories" className="mt-5 flex flex-wrap gap-2">
        <Link
          href="/communities"
          aria-current={selected ? undefined : 'page'}
          className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
            selected ? 'border-line-strong text-ink-secondary hover:text-ink-primary' : 'border-violet-accent bg-violet-accent/15 text-ink-primary'
          }`}
        >
          All groups
        </Link>
        {categories.map((category) => (
          <Link
            key={category.id}
            href={`/communities?category=${encodeURIComponent(category.slug)}`}
            aria-current={selected?.id === category.id ? 'page' : undefined}
            className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
              selected?.id === category.id
                ? 'border-violet-accent bg-violet-accent/15 text-ink-primary'
                : 'border-line-strong text-ink-secondary hover:text-ink-primary'
            }`}
          >
            {category.name}
          </Link>
        ))}
      </nav>

      {!result.ok && (
        <p role="alert" className="mt-6 rounded-lg border border-ember-from/60 bg-surface-raised px-3 py-2 text-sm">
          The groups could not be read right now. Please try again shortly.
        </p>
      )}

      {result.ok && sorted.length === 0 ? (
        <div className="mt-8 rounded-xl border border-surface-line/60 bg-surface-raised p-5 text-sm text-ink-secondary">
          <p className="font-semibold text-ink-primary">No groups yet</p>
          <p className="mt-1">
            Groups are created and published by the SkillNation team. If you would like a group for your
            subject, tell us through the{' '}
            <Link href="/contact" className="underline">
              Contact page
            </Link>
            .
          </p>
        </div>
      ) : (
        <ul className="mt-6 grid gap-3 sm:grid-cols-2">
          {sorted.map((group) => (
            <li key={group.id} className="rounded-xl border border-surface-line/60 bg-surface-raised p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-violet-accent">
                {group.categoryName}
              </p>
              <h2 className="mt-1 text-base font-bold text-ink-primary">
                <Link href={`/communities/${encodeURIComponent(group.slug)}`} className="hover:underline">
                  {group.title}
                </Link>
              </h2>
              <p className="mt-1 line-clamp-3 text-sm text-ink-secondary">{group.description}</p>
              <p className="mt-3 text-xs text-ink-secondary">
                {group.memberCount} {group.memberCount === 1 ? 'member' : 'members'} · {group.postCount}{' '}
                {group.postCount === 1 ? 'post' : 'posts'}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

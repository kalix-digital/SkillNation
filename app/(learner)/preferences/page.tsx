import Link from 'next/link';
import { redirect } from 'next/navigation';
import { PreferencesForm } from '@/components/preferences/preferences-form';
import { readPreferences } from '@/lib/account/preferences';
import { getPageActor } from '@/lib/auth/page-actor';
import { listCategories } from '@/modules/catalogue';

export const metadata = { title: 'Account preferences' };

export const dynamic = 'force-dynamic';

/**
 * `/preferences`, drawn to the Product Owner's mock of 14 December 2026.
 *
 * The rail names the three steps the mock shows, and each step opens the page it belongs to. The
 * card holds the preferences the platform stores (P8-28): the profile fields (SN-API-009) and the
 * learning goal, topic slugs and email switches on `identity.account_preferences`. The topic tiles
 * are the live categories, so a choice always names a category that exists.
 */
const STEPS = [
  { number: 1, title: 'Account Setup', body: 'Your account exists and your email is verified.', href: '/dashboard', done: true },
  { number: 2, title: 'Preferences', body: 'Choose your name, language and profile text.', href: '/preferences', done: false },
  { number: 3, title: 'Complete Profile', body: 'Add the rest of your details in settings.', href: '/profile', done: false },
] as const;

export default async function PreferencesPage() {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/preferences');

  // The topics are the live categories; the stored slugs that no longer match are dropped by the
  // form, because a removed category has no tile to show and no page to open.
  const categories = await listCategories().catch(() => []);
  const preferences = await readPreferences(actor.id);
  const liveSlugs = new Set(categories.map((category) => category.slug));
  const topics = categories.map((category) => ({ slug: category.slug, name: category.name }));

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="grid gap-6 lg:grid-cols-[18rem_1fr] lg:items-start">
        <aside className="rounded-2xl border border-white/10 bg-surface-raised/70 p-5">
          <ol className="space-y-4">
            {STEPS.map((step) => {
              const current = step.number === 2;
              return (
                <li key={step.number} className="flex gap-3">
                  <span
                    aria-hidden="true"
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                      step.done
                        ? 'bg-violet-accent text-white'
                        : current
                          ? 'border border-violet-accent text-violet-accent'
                          : 'border border-white/20 text-ink-muted'
                    }`}
                  >
                    {step.done ? (
                      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.6">
                        <path strokeLinecap="round" strokeLinejoin="round" d="m5 12.5 4.5 4.5L19 7" />
                      </svg>
                    ) : (
                      step.number
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className={`text-sm font-bold ${current ? 'text-ink-primary' : 'text-ink-secondary'}`}>
                      {current ? (
                        step.title
                      ) : (
                        <Link href={step.href} className="hover:text-ink-primary hover:underline">
                          {step.title}
                        </Link>
                      )}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">{step.body}</p>
                  </div>
                </li>
              );
            })}
          </ol>
          <p className="mt-6 rounded-xl border border-white/10 bg-surface-overlay/40 p-4 text-xs leading-relaxed text-ink-secondary">
            Your preferences can be changed at any time. The full set of account settings is on the{' '}
            <Link href="/profile" className="font-semibold text-violet-accent hover:underline">
              profile page
            </Link>
            .
          </p>
        </aside>

        <section className="rounded-2xl border border-white/10 bg-surface-raised/70 p-5 sm:p-6">
          <h1 className="flex items-center gap-3 text-2xl font-extrabold tracking-tight text-ink-primary sm:text-3xl">
            <span aria-hidden="true" className="text-violet-accent">
              <svg viewBox="0 0 24 24" className="h-7 w-7" fill="currentColor">
                <path d="M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.6-2-3.4-2.4 1a7.7 7.7 0 0 0-2.6-1.5L14 2h-4l-.4 2.9a7.7 7.7 0 0 0-2.6 1.5l-2.4-1-2 3.4 2 1.6a7.6 7.6 0 0 0 0 3l-2 1.6 2 3.4 2.4-1a7.7 7.7 0 0 0 2.6 1.5L10 22h4l.4-2.9a7.7 7.7 0 0 0 2.6-1.5l2.4 1 2-3.4ZM12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Z" />
              </svg>
            </span>
            Select Account Preferences
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Keep your details and choices up to date. They shape the courses we suggest and the email
            you receive.
          </p>

          <div className="mt-6">
            <PreferencesForm
              initialDisplayName={actor.displayName}
              initialBio={actor.bio ?? ''}
              initialLocale={actor.locale}
              initialPreferences={{
                ...preferences,
                topicSlugs: preferences.topicSlugs.filter((slug) => liveSlugs.has(slug)),
              }}
              topics={topics}
            />
          </div>
        </section>
      </div>
    </div>
  );
}

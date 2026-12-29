import { redirect } from 'next/navigation';
import { PreferencesForm } from '@/components/preferences/preferences-form';
import { readPreferences } from '@/lib/account/preferences';
import { getPageActor } from '@/lib/auth/page-actor';
import { listCategories } from '@/modules/catalogue';

export const metadata = { title: 'Preferences' };
export const dynamic = 'force-dynamic';

/** Preferences: learning goal, preferred topics and email switches. */
export default async function SettingsPreferencesPage() {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/settings/preferences');

  // The topics are the live categories; stored slugs that no longer match are dropped.
  const categories = await listCategories().catch(() => []);
  const preferences = await readPreferences(actor.id);
  const liveSlugs = new Set(categories.map((category) => category.slug));
  const topics = categories.map((category) => ({ slug: category.slug, name: category.name }));

  return (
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
  );
}

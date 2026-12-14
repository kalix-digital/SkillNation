'use client';

import { useState } from 'react';
import Link from 'next/link';
import { FieldError, fieldA11y, focusFirstInvalid } from '../forms/field-error';

/** The goal values the API accepts (they mirror `LEARNING_GOALS` in `lib/account/preferences`). */
type LearningGoal = 'career' | 'skills' | 'business' | 'personal' | 'other';
type AccountPreferences = {
  learningGoal: LearningGoal | null;
  topicSlugs: string[];
  emailNotifications: boolean;
  promotions: boolean;
};

/**
 * Account preferences (Product Owner mock, 14 December 2026).
 *
 * Everything on this card is stored on `identity.account_preferences` (P8-28): the learning goal,
 * the topic slugs and the email switches, beside the profile fields in `identity.profiles`. One save
 * is one `PATCH /api/v1/me`, which writes both rows.
 *
 * The mock shows a push-notification switch. The platform sends no push notification — there is no
 * device registration and no push worker — so that switch is not drawn; email and promotions are the
 * channels that exist. The email switch is read by the email worker before every send.
 */

const GOALS: { value: LearningGoal; label: string; icon: string }[] = [
  { value: 'career', label: 'Advance My Career', icon: '📈' },
  { value: 'skills', label: 'Learn New Skills', icon: '💡' },
  { value: 'business', label: 'Start a Business', icon: '💼' },
  { value: 'personal', label: 'Personal Growth', icon: '🌱' },
  { value: 'other', label: 'Others', icon: '•••' },
];

const LANGUAGE_OPTIONS = [
  { value: 'en-NG', label: 'English (Nigeria)' },
  { value: 'en-GB', label: 'English (United Kingdom)' },
  { value: 'en-US', label: 'English (United States)' },
] as const;

export function PreferencesForm({
  initialDisplayName,
  initialBio,
  initialLocale,
  initialPreferences,
  topics,
}: {
  initialDisplayName: string;
  initialBio: string;
  initialLocale: string;
  initialPreferences: AccountPreferences;
  topics: { slug: string; name: string }[];
}) {
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [bio, setBio] = useState(initialBio);
  const [locale, setLocale] = useState(initialLocale);
  const [goal, setGoal] = useState<LearningGoal | null>(initialPreferences.learningGoal);
  const [selectedTopics, setSelectedTopics] = useState<string[]>(initialPreferences.topicSlugs);
  const [emailNotifications, setEmailNotifications] = useState(initialPreferences.emailNotifications);
  const [promotions, setPromotions] = useState(initialPreferences.promotions);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [message, setMessage] = useState('');

  function toggleTopic(slug: string) {
    setSelectedTopics((current) =>
      current.includes(slug) ? current.filter((entry) => entry !== slug) : [...current, slug],
    );
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setStatus('saving');
    setFields({});
    setMessage('');

    try {
      const response = await fetch('/api/v1/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName,
          bio,
          locale,
          learningGoal: goal,
          topics: selectedTopics,
          emailNotifications,
          promotions,
        }),
      });

      if (response.ok) {
        setStatus('saved');
        setMessage('Preferences saved.');
        return;
      }

      const body = (await response.json().catch(() => null)) as
        | { error?: { message?: string; fields?: Record<string, string> } }
        | null;
      setFields(body?.error?.fields ?? {});
      setMessage(body?.error?.message ?? 'Could not save your preferences.');
      setStatus('error');
      focusFirstInvalid(formElement, body?.error?.fields ?? {});
    } catch {
      setMessage('Could not save your preferences. Check your connection and try again.');
      setStatus('error');
    }
  }

  return (
    <form onSubmit={save} className="space-y-5">
      {/* Your details */}
      <section aria-labelledby="pref-details" className="rounded-2xl border border-white/10 bg-surface-raised/70 p-5 sm:p-6">
        <h2 id="pref-details" className="flex items-center gap-2 text-lg font-bold text-ink-primary">
          <span aria-hidden="true" className="text-violet-accent">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
              <circle cx="12" cy="8" r="3.4" />
              <path strokeLinecap="round" d="M5 20a7 7 0 0 1 14 0" />
            </svg>
          </span>
          Your Details
        </h2>
        <p className="mt-1 text-sm text-ink-secondary">How your name appears on your profile and in discussions.</p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="displayName" className="text-sm font-medium text-ink-primary">
              Display name
            </label>
            <input
              id="displayName"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              minLength={2}
              maxLength={80}
              required
              className="mt-2 w-full rounded-2xl border border-white/10 bg-surface-overlay/40 px-4 py-3 text-sm text-ink-primary outline-none focus:border-violet-accent/70"
              {...fieldA11y('displayName', fields.displayName)}
            />
            <FieldError field="displayName" message={fields.displayName} />
          </div>
          <div>
            <label htmlFor="locale" className="text-sm font-medium text-ink-primary">
              Language
            </label>
            <select
              id="locale"
              value={locale}
              onChange={(event) => setLocale(event.target.value)}
              className="mt-2 w-full rounded-2xl border border-white/10 bg-surface-overlay/40 px-4 py-3 text-sm text-ink-primary outline-none focus:border-violet-accent/70"
              {...fieldA11y('locale', fields.locale)}
            >
              {LANGUAGE_OPTIONS.map((language) => (
                <option key={language.value} value={language.value} className="bg-surface-raised">
                  {language.label}
                </option>
              ))}
            </select>
            <FieldError field="locale" message={fields.locale} />
          </div>
        </div>

        <div className="mt-4">
          <label htmlFor="bio" className="text-sm font-medium text-ink-primary">
            About you
          </label>
          <textarea
            id="bio"
            value={bio}
            onChange={(event) => setBio(event.target.value)}
            maxLength={1000}
            className="mt-2 min-h-24 w-full rounded-2xl border border-white/10 bg-surface-overlay/40 px-4 py-3 text-sm text-ink-primary outline-none focus:border-violet-accent/70"
            {...fieldA11y('bio', fields.bio)}
          />
          <p className="mt-1 text-xs text-ink-muted">{bio.length}/1000 characters</p>
          <FieldError field="bio" message={fields.bio} />
        </div>
      </section>

      {/* Learning goal */}
      <fieldset className="rounded-2xl border border-white/10 bg-surface-raised/70 p-5 sm:p-6">
        <legend className="px-1 text-lg font-bold text-ink-primary">Your Learning Goals</legend>
        <p className="text-sm text-ink-secondary">What do you want to achieve with SkillNation?</p>
        <div className="mt-4 flex flex-wrap gap-2.5">
          {GOALS.map((option) => {
            const active = goal === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setGoal(active ? null : option.value)}
                aria-pressed={active}
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-semibold transition-colors ${
                  active
                    ? 'border-violet-accent bg-violet-accent text-white'
                    : 'border-white/15 bg-surface-overlay/40 text-ink-secondary hover:border-white/30 hover:text-ink-primary'
                }`}
              >
                <span aria-hidden="true">{option.icon}</span>
                {option.label}
              </button>
            );
          })}
        </div>
        <FieldError field="learningGoal" message={fields.learningGoal} />
      </fieldset>

      {/* Topics */}
      <fieldset className="rounded-2xl border border-white/10 bg-surface-raised/70 p-5 sm:p-6">
        <legend className="px-1 text-lg font-bold text-ink-primary">Preferred Categories</legend>
        <p className="text-sm text-ink-secondary">Select the topics you are most interested in.</p>
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
          {topics.map((topic) => {
            const active = selectedTopics.includes(topic.slug);
            return (
              <button
                key={topic.slug}
                type="button"
                onClick={() => toggleTopic(topic.slug)}
                aria-pressed={active}
                className={`relative flex min-h-20 flex-col items-start justify-between gap-2 rounded-2xl border p-4 text-left text-sm font-semibold transition-colors ${
                  active
                    ? 'border-violet-accent bg-violet-accent/20 text-ink-primary'
                    : 'border-white/10 bg-surface-overlay/40 text-ink-secondary hover:border-white/25 hover:text-ink-primary'
                }`}
              >
                <span className="pr-6">{topic.name}</span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute right-3 top-3 inline-flex h-5 w-5 items-center justify-center rounded-full bg-violet-accent text-white"
                  >
                    <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="3">
                      <path strokeLinecap="round" strokeLinejoin="round" d="m5 12.5 4.5 4.5L19 7" />
                    </svg>
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-ink-muted">{selectedTopics.length} selected</p>
        <FieldError field="topics" message={fields.topics} />
      </fieldset>

      {/* Notifications */}
      <fieldset className="rounded-2xl border border-white/10 bg-surface-raised/70 p-5 sm:p-6">
        <legend className="px-1 text-lg font-bold text-ink-primary">Notification Preferences</legend>
        <p className="text-sm text-ink-secondary">How would you like to stay updated?</p>

        <div className="mt-4 space-y-2.5">
          <NotificationSwitch
            id="emailNotifications"
            title="Email Notifications"
            body="Enrolment confirmations, course decisions and account notices."
            checked={emailNotifications}
            onChange={setEmailNotifications}
          />
          <NotificationSwitch
            id="promotions"
            title="Promotions & Offers"
            body="Offers and announcements. Turn this off to keep only account email."
            checked={promotions}
            onChange={setPromotions}
          />
        </div>
        <p className="mt-3 text-xs leading-relaxed text-ink-muted">
          Turning email notifications off stops every email, including enrolment and course notices. Your
          in-app notifications stay on.
        </p>
      </fieldset>

      {message && (
        <p role="status" className={status === 'saved' ? 'text-sm text-ink-secondary' : 'text-sm text-red-400'}>
          {message}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 rounded-full border border-violet-accent/50 px-6 py-3 text-sm font-semibold text-ink-primary transition-colors hover:border-violet-accent hover:bg-violet-accent/10"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 12H5m6-6-6 6 6 6" />
          </svg>
          Back
        </Link>
        <button
          type="submit"
          disabled={status === 'saving'}
          className="inline-flex items-center gap-2 rounded-full bg-[linear-gradient(95deg,#FF7A18_0%,#C026D3_55%,#7C3AED_100%)] px-8 py-3.5 text-sm font-bold text-white shadow-lg shadow-violet-accent/25 disabled:opacity-70"
        >
          {status === 'saving' ? 'Saving…' : 'Save Preferences'}
          <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
          </svg>
        </button>
      </div>
    </form>
  );
}

function NotificationSwitch({
  id,
  title,
  body,
  checked,
  onChange,
}: {
  id: string;
  title: string;
  body: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-2xl border border-white/10 bg-surface-overlay/40 p-4">
      <div className="min-w-0">
        <p id={`${id}-label`} className="text-sm font-semibold text-ink-primary">
          {title}
        </p>
        <p id={`${id}-body`} className="mt-0.5 text-xs leading-relaxed text-ink-secondary">
          {body}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        id={id}
        aria-checked={checked}
        aria-labelledby={`${id}-label`}
        aria-describedby={`${id}-body`}
        onClick={() => onChange(!checked)}
        className={`relative mt-1 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
          checked ? 'bg-[linear-gradient(95deg,#FF7A18_0%,#C026D3_70%,#7C3AED_100%)]' : 'bg-white/15'
        }`}
      >
        <span
          aria-hidden="true"
          className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}

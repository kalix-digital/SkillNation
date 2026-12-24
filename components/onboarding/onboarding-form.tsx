'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import {
  countryOptions,
  detectedTimeZone,
  supportedTimeZones,
} from '@/lib/account/countries';

type Props = {
  initialDateOfBirth?: string | null;
  initialCountryCode?: string | null;
  initialTimezone?: string | null;
};

/**
 * Onboarding: date of birth, country and time zone (SN-DEC-057).
 *
 * The country is asked with a picker. The time zone is pre-filled from the browser and can be
 * changed; it sets how dates and times are shown on the learner's own screens. All three values
 * save in one step, like the date of birth did before.
 */
export function OnboardingForm({
  initialDateOfBirth,
  initialCountryCode,
  initialTimezone,
}: Props) {
  const router = useRouter();
  const [dateOfBirth, setDateOfBirth] = useState(initialDateOfBirth ?? '');
  const [guardianConsent, setGuardianConsent] = useState(false);
  const [countryCode, setCountryCode] = useState(initialCountryCode ?? '');
  const [timezone, setTimezone] = useState(initialTimezone ?? '');
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const countries = useMemo(() => countryOptions(), []);
  const zones = useMemo(() => supportedTimeZones(), []);

  useEffect(() => {
    if (timezone) return;
    const detected = detectedTimeZone();
    if (detected) setTimezone(detected);
  }, [timezone]);

  const zoneOptions = useMemo(
    () => (timezone && !zones.includes(timezone) ? [timezone, ...zones] : zones),
    [timezone, zones],
  );

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage(null);
    try {
      const ageResponse = await fetch('/api/v1/account/age', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dateOfBirth, guardianConsent }),
      });
      if (!ageResponse.ok) {
        const body = (await ageResponse.json().catch(() => ({}))) as {
          error?: { message?: string };
        };
        setMessage(body.error?.message ?? 'Could not save your date of birth.');
        setPending(false);
        return;
      }

      const regionResponse = await fetch('/api/v1/account/region', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ countryCode, timezone }),
      });
      if (regionResponse.ok) {
        router.push('/dashboard');
        router.refresh();
        return;
      }
      const body = (await regionResponse.json().catch(() => ({}))) as {
        error?: { message?: string };
      };
      setMessage(body.error?.message ?? 'Could not save your country and time zone.');
      setPending(false);
    } catch {
      setMessage('Could not save your profile. Check your connection and try again.');
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <label className="block text-sm font-semibold text-ink-secondary" htmlFor="dateOfBirth">
        Date of birth
      </label>
      <input
        id="dateOfBirth"
        type="date"
        required
        value={dateOfBirth}
        onChange={(event) => setDateOfBirth(event.target.value)}
        className="w-full rounded-xl border border-white/15 bg-surface-base px-3 py-2 text-sm text-ink-primary"
      />

      <label className="flex items-center gap-2 text-sm text-ink-secondary">
        <input
          type="checkbox"
          checked={guardianConsent}
          onChange={(event) => setGuardianConsent(event.target.checked)}
        />
        I have permission from a parent or guardian (required if you are under 18).
      </label>

      <label className="block text-sm font-semibold text-ink-secondary" htmlFor="countryCode">
        Country
      </label>
      <select
        id="countryCode"
        required
        value={countryCode}
        onChange={(event) => setCountryCode(event.target.value)}
        className="w-full rounded-xl border border-white/15 bg-surface-base px-3 py-2 text-sm text-ink-primary"
      >
        <option value="">Select your country</option>
        {countries.map((country) => (
          <option key={country.code} value={country.code}>
            {country.name}
          </option>
        ))}
      </select>

      <label className="block text-sm font-semibold text-ink-secondary" htmlFor="timezone">
        Time zone
      </label>
      {zoneOptions.length > 0 ? (
        <select
          id="timezone"
          required
          value={timezone}
          onChange={(event) => setTimezone(event.target.value)}
          className="w-full rounded-xl border border-white/15 bg-surface-base px-3 py-2 text-sm text-ink-primary"
        >
          <option value="">Select your time zone</option>
          {zoneOptions.map((zone) => (
            <option key={zone} value={zone}>
              {zone}
            </option>
          ))}
        </select>
      ) : (
        <input
          id="timezone"
          required
          value={timezone}
          onChange={(event) => setTimezone(event.target.value)}
          placeholder="Africa/Lagos"
          className="w-full rounded-xl border border-white/15 bg-surface-base px-3 py-2 text-sm text-ink-primary"
        />
      )}
      <p className="text-xs text-ink-muted">
        Dates and times on SkillNation use your country&apos;s time zone.
      </p>

      {message && (
        <p role="alert" className="text-sm text-red-400">
          {message}
        </p>
      )}

      <button
        type="submit"
        disabled={pending || !dateOfBirth || !countryCode || !timezone}
        className="flex w-full items-center justify-center gap-2 rounded-full bg-[linear-gradient(95deg,#FF7A18_0%,#C026D3_55%,#7C3AED_100%)] px-6 py-3.5 text-sm font-bold text-white disabled:opacity-60"
      >
        {pending ? 'Saving…' : 'Save and continue'}
      </button>
    </form>
  );
}

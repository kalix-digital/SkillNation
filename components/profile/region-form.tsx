'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  countryOptions,
  detectedTimeZone,
  supportedTimeZones,
} from '@/lib/account/countries';

/** Profile form for country and time zone (SN-DEC-057). Dates and times follow this time zone. */
export function RegionForm({
  initialCountryCode,
  initialTimezone,
}: {
  initialCountryCode: string | null;
  initialTimezone: string | null;
}) {
  const [countryCode, setCountryCode] = useState(initialCountryCode ?? '');
  const [timezone, setTimezone] = useState(initialTimezone ?? detectedTimeZone());
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [saved, setSaved] = useState(Boolean(initialCountryCode && initialTimezone));
  const countries = useMemo(() => countryOptions(), []);
  const zones = useMemo(() => supportedTimeZones(), []);

  useEffect(() => {
    if (!timezone) {
      const detected = detectedTimeZone();
      if (detected) setTimezone(detected);
    }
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
      const response = await fetch('/api/v1/account/region', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ countryCode, timezone }),
      });
      if (response.ok) {
        setSaved(true);
        setMessage('Country and time zone saved.');
        setPending(false);
        return;
      }
      const body = (await response.json().catch(() => ({}))) as { error?: { message?: string } };
      setMessage(body.error?.message ?? 'Could not save your country and time zone.');
      setPending(false);
    } catch {
      setMessage('Could not save your country and time zone.');
      setPending(false);
    }
  }

  return (
    <section className="mt-6 rounded-card border border-surface-line bg-surface-raised p-6">
      <h2 className="text-lg font-semibold">Country and time zone</h2>
      <p className="mt-1 text-xs text-ink-muted">
        Dates and times on your screens use this time zone.
      </p>
      <form onSubmit={onSubmit} className="mt-4 space-y-4">
        <label className="block text-sm font-semibold text-ink-secondary" htmlFor="profile-country">
          Country
        </label>
        <select
          id="profile-country"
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

        <label className="block text-sm font-semibold text-ink-secondary" htmlFor="profile-timezone">
          Time zone
        </label>
        {zoneOptions.length > 0 ? (
          <select
            id="profile-timezone"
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
            id="profile-timezone"
            required
            value={timezone}
            onChange={(event) => setTimezone(event.target.value)}
            placeholder="Africa/Lagos"
            className="w-full rounded-xl border border-white/15 bg-surface-base px-3 py-2 text-sm text-ink-primary"
          />
        )}

        {message && <p className="text-sm text-emerald-300">{message}</p>}
        <button
          type="submit"
          disabled={pending || !countryCode || !timezone}
          className="rounded-full bg-violet-accent px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          {pending ? 'Saving…' : saved ? 'Update' : 'Save'}
        </button>
      </form>
    </section>
  );
}

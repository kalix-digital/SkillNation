/**
 * Time-zone display helpers (SN-DEC-057, SN-NFR-020).
 *
 * Dates and times are stored in UTC. The learner's profile time zone (recorded with the country
 * during onboarding) decides how they are shown. `validTimeZone` accepts only names the runtime's
 * own `Intl` can resolve, so an invalid value never reaches a formatter.
 */
export function validTimeZone(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (trimmed.length < 1 || trimmed.length > 64) return null;
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone: trimmed }).format(new Date(0));
    return trimmed;
  } catch {
    return null;
  }
}

export function formatInstant(
  instant: string | Date,
  options: Intl.DateTimeFormatOptions = {},
  locale = 'en-GB',
  timeZone?: string | null,
): string {
  const zone = validTimeZone(timeZone);
  return new Intl.DateTimeFormat(locale, zone ? { ...options, timeZone: zone } : options).format(
    instant instanceof Date ? instant : new Date(instant),
  );
}

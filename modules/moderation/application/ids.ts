const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A malformed id can never match a row, so it is answered before the database is asked. */
export function isCourseId(value: string): boolean {
  return UUID.test(value);
}

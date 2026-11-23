const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * A malformed id is answered as `not_found` rather than handed to the database, where `$1::uuid`
 * would raise 22P02 and surface as a 500.
 */
export function isIdentifier(value: string): boolean {
  return UUID.test(value);
}

/** Opaque cursors for list endpoints (SN-API-001 s1, SN-ADR-020). */

export type CourseCursor = { key: string; id: string };

export function encodeCursor(cursor: CourseCursor): string {
  return Buffer.from(JSON.stringify(cursor), 'utf8').toString('base64url');
}

export function decodeCursor(raw: string | null | undefined): CourseCursor | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      typeof (parsed as CourseCursor).key === 'string' &&
      typeof (parsed as CourseCursor).id === 'string'
    ) {
      return parsed as CourseCursor;
    }
    return null;
  } catch {
    return null;
  }
}

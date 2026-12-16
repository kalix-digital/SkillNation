/** Shared result type for deterministic Free Tools calculations (SN-FS-TOOLS-001 F05/F06). */
export type CalcResult<T> = { ok: true; value: T } | { ok: false; error: string };

export function ok<T>(value: T): CalcResult<T> {
  return { ok: true, value };
}

export function fail<T = never>(error: string): CalcResult<T> {
  return { ok: false, error };
}

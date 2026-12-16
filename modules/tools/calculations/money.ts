/**
 * Money rounding and display helpers for Free Tools (SN-FS-TOOLS-001 §6).
 *
 * Rounding is half-up to the requested decimal places. Currency outputs are NGN whole naira with
 * kobo shown where a result is fractional.
 */
export function roundHalfUp(value: number, decimals = 2): number {
  if (!Number.isFinite(value)) return NaN;
  const factor = 10 ** decimals;
  const rounded = Math.floor(Math.abs(value) * factor + 0.5 + 1e-9) / factor;
  const signed = value < 0 ? -rounded : rounded;
  return Object.is(signed, -0) ? 0 : signed;
}

export function formatMoney(value: number): string {
  if (!Number.isFinite(value)) return '—';
  const rounded = roundHalfUp(Math.abs(value), 2);
  const [whole = '0', fraction = '00'] = rounded.toFixed(2).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${value < 0 ? '-' : ''}₦${grouped}.${fraction}`;
}

export function formatPercent(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return '—';
  return `${roundHalfUp(value, decimals).toFixed(decimals)}%`;
}

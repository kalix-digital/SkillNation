/** Money is stored and transported in minor units with an explicit currency (SN-ADR-016). */

export type Money = { amount: number; currency: string };

/** Whole naira display as specified in SN-UIS-001 s9.3: ₦10,000. */
export function formatMoney(money: Money): string {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: money.currency,
    maximumFractionDigits: 0,
  }).format(money.amount / 100);
}

export function formatDuration(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes}m`;
  return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`;
}

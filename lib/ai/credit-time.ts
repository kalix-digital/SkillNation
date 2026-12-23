/**
 * Time display for AI credits (SN-FS-AIC-001 §4, SN-DEC-055).
 *
 * 1 credit = 1 second of AI answer time. Credits stay whole numbers in the ledger; this helper
 * turns a credit amount into a short duration for the interface.
 */
export function formatCreditTime(credits: number): string {
  const total = Math.max(0, Math.floor(credits));
  if (total < 60) return `${total}s`;
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  if (hours > 0) {
    if (minutes === 0 && seconds === 0) return `${hours}h`;
    if (seconds === 0) return `${hours}h ${minutes}m`;
    return `${hours}h ${minutes}m ${seconds}s`;
  }
  return seconds === 0 ? `${minutes}m` : `${minutes}m ${seconds}s`;
}

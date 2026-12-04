import { REFUSAL_MESSAGES, type OrderRefusalCode } from '@/modules/orders';

/**
 * Turns the code a server action put in the query string into the sentence the surface shows
 * (SN-ORD-001 §4.6, SN-API-001 §2.1). An unknown or missing code answers null, so the surface
 * shows nothing rather than a stray error.
 */
export function orderMessage(code: string | string[] | undefined): string | null {
  const value = Array.isArray(code) ? code[0] : code;
  if (!value) return null;
  return REFUSAL_MESSAGES[value as OrderRefusalCode] ?? 'Something went wrong. Please try again.';
}

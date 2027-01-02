/** Brand tokens from SN-DOC-SUITE/04-UI-UX-DESIGN/DESIGN-SYSTEM.md, aligned to the owner's mobile mockups. */
export const colors = {
  background: '#07030F',
  raised: '#130B2B',
  raisedHigh: '#1C113C',
  overlay: '#241649',
  line: '#33225C',
  lineSoft: '#261A47',
  text: '#FFFFFF',
  textSecondary: '#C3B8DE',
  textMuted: '#9086AE',
  ember: '#FF8A1F',
  emberFrom: '#FFC93D',
  emberTo: '#FF7A1A',
  violet: '#A78BFA',
  purple: '#7C3AED',
  purpleDeep: '#3B1D8F',
  success: '#34D399',
  danger: '#F87171',
  gold: '#FFC83D',
};

export type Gradient = [string, string];
export type Gradient3 = [string, string, string];

export const gradients = {
  primary: ['#FFD23F', '#FF8A1F'] as Gradient,
  primaryPressed: ['#FFB82E', '#F06A0F'] as Gradient,
  purple: ['#A855F7', '#6D28D9'] as Gradient,
  violet: ['#8B5CF6', '#5B21B6'] as Gradient,
  hero: ['#3A1E8C', '#231153', '#140B30'] as Gradient3,
  card: ['#261653', '#140C2B'] as Gradient,
  success: ['#34D399', '#059669'] as Gradient,
  rose: ['#FB7185', '#BE185D'] as Gradient,
  sky: ['#38BDF8', '#1D4ED8'] as Gradient,
  amber: ['#FBBF24', '#D97706'] as Gradient,
};

/** Thumbnail palettes chosen from the first character of the course or category name. */
export const thumbnailPalettes: Gradient[] = [
  ['#7C3AED', '#2563EB'],
  ['#F472B6', '#7C3AED'],
  ['#F59E0B', '#EF4444'],
  ['#22D3EE', '#4F46E5'],
  ['#34D399', '#0D9488'],
  ['#A855F7', '#EC4899'],
  ['#FB923C', '#DB2777'],
  ['#818CF8', '#1E3A8A'],
];

export function paletteFor(seed: string): Gradient {
  const text = (seed || 'ednori').trim();
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) hash = (hash * 31 + text.charCodeAt(i)) | 0;
  return thumbnailPalettes[Math.abs(hash) % thumbnailPalettes.length]!;
}

export function initials(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'E';
  const first = parts[0]!.charAt(0);
  const last = parts.length > 1 ? parts[parts.length - 1]!.charAt(0) : '';
  return `${first}${last}`.toUpperCase();
}

/** Price label used on cards and course pages: Free, Free (referral), or the amount with ₦ for NGN. */
export function formatPrice(
  accessType: 'free' | 'free_referral' | 'paid' | string,
  price: { amount: number; currency: string } | null | undefined,
): string {
  if (accessType === 'free') return 'Free';
  if (accessType === 'free_referral') return 'Free with referrals';
  const amount = price?.amount ?? 0;
  const currency = price?.currency ?? 'NGN';
  const value = (amount / 100).toLocaleString('en-US', { maximumFractionDigits: 2 });
  return currency === 'NGN' ? `\u20A6${value}` : `${currency} ${value}`;
}

export function formatMinutes(minutes: number | null | undefined): string {
  if (!minutes || minutes <= 0) return '';
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
}

export function formatSeconds(seconds: number | null | undefined): string {
  if (!seconds || seconds <= 0) return '';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
}

export function formatLearningTime(seconds: number): string {
  if (!seconds || seconds <= 0) return '0h';
  const hours = seconds / 3600;
  if (hours < 1) return `${Math.max(1, Math.round(seconds / 60))}m`;
  return `${hours.toFixed(hours >= 10 ? 0 : 1)}h`;
}

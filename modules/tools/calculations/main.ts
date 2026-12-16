import { roundHalfUp } from './money';
import { fail, ok, type CalcResult } from './result';

/** SN-FS-TOOLS-001 §6.5 rows 15 and 17: password generator and colour palette rules. */
export const PASSWORD_CHAR_SETS = {
  lower: 'abcdefghijklmnopqrstuvwxyz',
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  numbers: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{};:,.?/',
} as const;

export const AMBIGUOUS_CHARACTERS = '0O1lI|';
export type PasswordOptions = {
  length: number;
  lower: boolean;
  upper: boolean;
  numbers: boolean;
  symbols: boolean;
  excludeAmbiguous: boolean;
};

/**
 * Generates a password with a caller-supplied random integer source so the browser can pass a
 * cryptographic generator and tests can pass a deterministic one. Guarantees one character from
 * each selected set when the length allows it (always true for 8–64 with at most four sets).
 */
export function generatePassword(
  options: PasswordOptions,
  randomInt: (maxExclusive: number) => number,
): CalcResult<string> {
  if (!Number.isInteger(options.length) || options.length < 8 || options.length > 64) {
    return fail('Length must be a whole number from 8 to 64.');
  }
  const keys = (['lower', 'upper', 'numbers', 'symbols'] as const).filter((key) => options[key]);
  if (keys.length === 0) return fail('Select at least one character set.');
  const sets = keys.map((key) => {
    const chars: string = PASSWORD_CHAR_SETS[key];
    return options.excludeAmbiguous
      ? Array.from(chars).filter((char) => !AMBIGUOUS_CHARACTERS.includes(char)).join('')
      : chars;
  });
  if (sets.some((set) => set.length === 0)) return fail('A selected character set is empty.');
  const pool = sets.join('');
  const chars: string[] = [];
  for (const set of sets) chars.push(set[randomInt(set.length)] ?? '');
  while (chars.length < options.length) chars.push(pool[randomInt(pool.length)] ?? '');
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    const swap = chars[i] ?? '';
    chars[i] = chars[j] ?? '';
    chars[j] = swap;
  }
  return ok(chars.join(''));
}

export type Rgb = { r: number; g: number; b: number };
export type Hsl = { h: number; s: number; l: number };
export type PaletteRole = 'shade' | 'base' | 'tint';
export type PaletteColour = {
  hex: string;
  role: PaletteRole;
  contrastWithWhite: number;
  contrastWithBlack: number;
  aaOnWhite: boolean;
  aaOnBlack: boolean;
};

export function normalizeHex(input: string): string | null {
  let value = String(input ?? '').trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(value)) {
    value = value
      .split('')
      .map((char) => char + char)
      .join('');
  }
  if (!/^[0-9a-fA-F]{6}$/.test(value)) return null;
  return `#${value.toLowerCase()}`;
}

export function hexToRgb(hex: string): Rgb | null {
  const normal = normalizeHex(hex);
  if (!normal) return null;
  return {
    r: parseInt(normal.slice(1, 3), 16),
    g: parseInt(normal.slice(3, 5), 16),
    b: parseInt(normal.slice(5, 7), 16),
  };
}

function clampChannel(value: number): number {
  return Math.min(255, Math.max(0, Math.round(value)));
}

export function rgbToHex(rgb: Rgb): string {
  const part = (value: number) => clampChannel(value).toString(16).padStart(2, '0');
  return `#${part(rgb.r)}${part(rgb.g)}${part(rgb.b)}`;
}

export function rgbToHsl(rgb: Rgb): Hsl {
  const r = rgb.r / 255;
  const g = rgb.g / 255;
  const b = rgb.b / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const delta = max - min;
  if (delta === 0) return { h: 0, s: 0, l: l * 100 };
  const s = delta / (1 - Math.abs(2 * l - 1));
  let h: number;
  if (max === r) h = ((g - b) / delta) % 6;
  else if (max === g) h = (b - r) / delta + 2;
  else h = (r - g) / delta + 4;
  h *= 60;
  if (h < 0) h += 360;
  return { h, s: s * 100, l: l * 100 };
}

export function hslToRgb(hsl: Hsl): Rgb {
  const h = ((hsl.h % 360) + 360) % 360;
  const s = Math.min(100, Math.max(0, hsl.s)) / 100;
  const l = Math.min(100, Math.max(0, hsl.l)) / 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let rgb: [number, number, number];
  if (h < 60) rgb = [c, x, 0];
  else if (h < 120) rgb = [x, c, 0];
  else if (h < 180) rgb = [0, c, x];
  else if (h < 240) rgb = [0, x, c];
  else if (h < 300) rgb = [x, 0, c];
  else rgb = [c, 0, x];
  return {
    r: Math.round((rgb[0] + m) * 255),
    g: Math.round((rgb[1] + m) * 255),
    b: Math.round((rgb[2] + m) * 255),
  };
}

export function hexToHsl(hex: string): Hsl | null {
  const rgb = hexToRgb(hex);
  return rgb ? rgbToHsl(rgb) : null;
}

export function hslToHex(hsl: Hsl): string {
  return rgbToHex(hslToRgb(hsl));
}

export function relativeLuminance(hex: string): number | null {
  const rgb = hexToRgb(hex);
  if (!rgb) return null;
  const channel = (value: number) => {
    const scaled = value / 255;
    return scaled <= 0.03928 ? scaled / 12.92 : Math.pow((scaled + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b);
}

export function contrastRatio(first: string, second: string): number | null {
  const a = relativeLuminance(first);
  const b = relativeLuminance(second);
  if (a === null || b === null) return null;
  const lighter = Math.max(a, b);
  const darker = Math.min(a, b);
  return roundHalfUp((lighter + 0.05) / (darker + 0.05), 2);
}

const PALETTE_STEPS = [12, 24, 36];

export function generatePalette(input: string): CalcResult<PaletteColour[]> {
  const base = normalizeHex(input);
  if (!base) return fail('Enter a hex colour such as #7c3aed.');
  const hsl = hexToHsl(base);
  if (!hsl) return fail('Enter a hex colour such as #7c3aed.');
  const make = (lightness: number, role: PaletteRole): PaletteColour => {
    const hex = hslToHex({ h: hsl.h, s: hsl.s, l: lightness });
    const white = contrastRatio(hex, '#ffffff') ?? 0;
    const black = contrastRatio(hex, '#000000') ?? 0;
    return {
      hex,
      role,
      contrastWithWhite: white,
      contrastWithBlack: black,
      aaOnWhite: white >= 4.5,
      aaOnBlack: black >= 4.5,
    };
  };
  const shades = [...PALETTE_STEPS].reverse().map((step) => make(Math.max(0, hsl.l - step), 'shade'));
  const tints = PALETTE_STEPS.map((step) => make(Math.min(100, hsl.l + step), 'tint'));
  return ok([...shades, make(hsl.l, 'base'), ...tints]);
}

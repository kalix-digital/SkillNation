import { describe, expect, it } from 'vitest';
import { formatMoney, formatPercent, roundHalfUp } from '@/modules/tools/calculations/money';
import {
  calculateCgpa,
  calculateGpa,
  calculateJamb,
  calculateWaec,
  percentageChange,
  percentageOf,
  percentageShare,
} from '@/modules/tools/calculations/education';
import {
  calculateInvoiceLines,
  calculateLoan,
  calculateProfit,
  calculateVat,
} from '@/modules/tools/calculations/business';
import { countText, formatJson, formatText } from '@/modules/tools/calculations/documents';
import { CAREER_QUESTIONS, CAREER_TYPES, scoreCareerInterests } from '@/modules/tools/calculations/career';
import {
  contrastRatio,
  generatePalette,
  generatePassword,
  hexToHsl,
  hslToHex,
  normalizeHex,
} from '@/modules/tools/calculations/main';
import {
  calculateConstruction,
  calculateFarmProfit,
  calculatePaint,
} from '@/modules/tools/calculations/practical';
import { asciiPdfText, buildTextPdf, wrapText } from '@/modules/tools/calculations/pdf';
import { encodeQr, qrToSvg } from '@/modules/tools/calculations/qr';

function lcg(seed: number): (maxExclusive: number) => number {
  let state = seed;
  return (maxExclusive) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state % maxExclusive;
  };
}

describe('money rounding (SN-FS-TOOLS-001 §6)', () => {
  it('rounds half-up to two decimals', () => {
    expect(roundHalfUp(1.005, 2)).toBe(1.01);
    expect(roundHalfUp(10.075, 2)).toBe(10.08);
    expect(roundHalfUp(-1.005, 2)).toBe(-1.01);
    expect(roundHalfUp(2.5)).toBe(2.5);
  });

  it('formats naira with kobo and separates thousands', () => {
    expect(formatMoney(1075)).toBe('₦1,075.00');
    expect(formatMoney(-200)).toBe('-₦200.00');
    expect(formatPercent(33.333)).toBe('33.33%');
  });
});

describe('education calculators (SN-FS-TOOLS-001 §6.1)', () => {
  it('calculates CGPA from the documented example A(3), B(2), C(1) = 4.33', () => {
    expect(calculateCgpa([{ grade: 'A', units: 3 }, { grade: 'B', units: 2 }, { grade: 'C', units: 1 }])).toEqual({
      ok: true,
      value: { cgpa: 4.33, totalUnits: 6 },
    });
  });

  it('accepts boundary credit units 0.5 and 10 and rejects invalid courses', () => {
    expect(calculateCgpa([{ grade: 'A', units: 0.5 }, { grade: 'F', units: 10 }])).toEqual({
      ok: true,
      value: { cgpa: 0.24, totalUnits: 10.5 },
    });
    expect(calculateCgpa([])).toEqual({ ok: false, error: 'Add at least one course.' });
    expect(calculateCgpa([{ grade: 'G', units: 3 }]).ok).toBe(false);
    expect(calculateCgpa([{ grade: 'A', units: 0.4 }]).ok).toBe(false);
    expect(calculateCgpa([{ grade: 'A', units: 10.1 }]).ok).toBe(false);
  });

  it('calculates GPA on both scales and rejects a grade outside the scale', () => {
    expect(calculateGpa(5, [{ grade: 'A', units: 3 }, { grade: 'B', units: 2 }, { grade: 'C', units: 1 }])).toEqual({
      ok: true,
      value: { gpa: 4.33, totalUnits: 6 },
    });
    expect(calculateGpa(4, [{ grade: 'A', units: 3 }, { grade: 'B', units: 2 }, { grade: 'F', units: 1 }])).toEqual({
      ok: true,
      value: { gpa: 3, totalUnits: 6 },
    });
    expect(calculateGpa(4, [{ grade: 'E', units: 3 }]).ok).toBe(false);
    expect(calculateGpa(6, [{ grade: 'A', units: 3 }]).ok).toBe(false);
  });

  it('calculates WAEC subject count, aggregate and average', () => {
    expect(calculateWaec(['A1', 'B2', 'C4'])).toEqual({
      ok: true,
      value: { subjectCount: 3, average: 2.33, aggregate: 7 },
    });
    expect(calculateWaec(['F9'])).toEqual({
      ok: true,
      value: { subjectCount: 1, average: 9, aggregate: 9 },
    });
    expect(calculateWaec([]).ok).toBe(false);
    expect(calculateWaec(['Z9']).ok).toBe(false);
  });

  it('calculates JAMB total out of 400 and average, refusing out-of-range scores', () => {
    expect(calculateJamb(80, [70, 60, 50])).toEqual({ ok: true, value: { total: 260, average: 65 } });
    expect(calculateJamb(0, [0, 0, 0])).toEqual({ ok: true, value: { total: 0, average: 0 } });
    expect(calculateJamb(100, [100, 100, 100])).toEqual({ ok: true, value: { total: 400, average: 100 } });
    expect(calculateJamb(101, [70, 60, 50]).ok).toBe(false);
    expect(calculateJamb(80, [70, 60]).ok).toBe(false);
    expect(calculateJamb(Number.NaN, [70, 60, 50]).ok).toBe(false);
  });

  it('handles the three percentage modes and refuses division by zero', () => {
    expect(percentageOf(15, 200)).toEqual({ ok: true, value: 30 });
    expect(percentageShare(1, 3)).toEqual({ ok: true, value: 33.3333 });
    expect(percentageShare(25, 0)).toEqual({ ok: false, error: 'Cannot divide by zero.' });
    expect(percentageChange(100, 150)).toEqual({ ok: true, value: 50 });
    expect(percentageChange(100, 50)).toEqual({ ok: true, value: -50 });
    expect(percentageChange(0, 5)).toEqual({ ok: false, error: 'Cannot divide by zero.' });
    expect(percentageOf(Number.NaN, 5).ok).toBe(false);
  });
});

describe('business calculators (SN-FS-TOOLS-001 §6.2)', () => {
  it('calculates profit, margin, markup and loss', () => {
    expect(calculateProfit(1000, 1500)).toEqual({
      ok: true,
      value: { profit: 500, marginPercent: 33.33, markupPercent: 50, isLoss: false },
    });
    expect(calculateProfit(1000, 800)).toEqual({
      ok: true,
      value: { profit: -200, marginPercent: -25, markupPercent: -20, isLoss: true },
    });
    expect(calculateProfit(0, 100)).toEqual({
      ok: true,
      value: { profit: 100, marginPercent: null, markupPercent: null, isLoss: false },
    });
    expect(calculateProfit(-1, 100).ok).toBe(false);
  });

  it('adds and removes 7.5% VAT with half-up money rounding', () => {
    expect(calculateVat(1000, 'add')).toEqual({
      ok: true,
      value: { net: 1000, vat: 75, total: 1075, ratePercent: 7.5 },
    });
    expect(calculateVat(1075, 'remove')).toEqual({
      ok: true,
      value: { net: 1000, vat: 75, total: 1075, ratePercent: 7.5 },
    });
    const rounded = calculateVat(999.99, 'add');
    expect(rounded.ok && rounded.value).toEqual({ net: 999.99, vat: 75, total: 1074.99, ratePercent: 7.5 });
    expect(calculateVat(-1, 'add').ok).toBe(false);
  });

  it('calculates a loan at 0% and at a non-zero rate', () => {
    expect(calculateLoan(100000, 0, 10)).toEqual({
      ok: true,
      value: { monthlyPayment: 10000, totalRepaid: 100000, totalInterest: 0 },
    });
    expect(calculateLoan(100000, 12, 12)).toEqual({
      ok: true,
      value: { monthlyPayment: 8884.88, totalRepaid: 106618.55, totalInterest: 6618.55 },
    });
    expect(calculateLoan(0, 10, 12).ok).toBe(false);
    expect(calculateLoan(1000, -1, 12).ok).toBe(false);
    expect(calculateLoan(1000, 10, 0).ok).toBe(false);
    expect(calculateLoan(1000, 10, 1.5).ok).toBe(false);
  });

  it('totals invoice lines and refuses invalid lines', () => {
    expect(
      calculateInvoiceLines([
        { description: ' Design work ', quantity: 2, unitPrice: 500 },
        { description: 'Hosting', quantity: 1, unitPrice: 250.5 },
      ]),
    ).toEqual({
      ok: true,
      value: {
        lines: [
          { description: 'Design work', quantity: 2, unitPrice: 500, lineTotal: 1000 },
          { description: 'Hosting', quantity: 1, unitPrice: 250.5, lineTotal: 250.5 },
        ],
        total: 1250.5,
      },
    });
    const rounding = calculateInvoiceLines([{ description: 'Unit', quantity: 3, unitPrice: 0.335 }]);
    expect(rounding.ok && rounding.value.total).toBe(1.01);
    expect(calculateInvoiceLines([]).ok).toBe(false);
    expect(calculateInvoiceLines([{ description: ' ', quantity: 1, unitPrice: 10 }]).ok).toBe(false);
    expect(calculateInvoiceLines([{ description: 'x', quantity: 0, unitPrice: 10 }]).ok).toBe(false);
    expect(calculateInvoiceLines([{ description: 'x', quantity: 1, unitPrice: -1 }]).ok).toBe(false);
  });
});

describe('document tools (SN-FS-TOOLS-001 §6.3)', () => {
  it('counts words, characters, sentences, paragraphs and reading time', () => {
    expect(countText('Hello world. This is a test!\n\nSecond paragraph?')).toEqual({
      ok: true,
      value: {
        words: 8,
        charactersWithSpaces: 47,
        charactersWithoutSpaces: 39,
        sentences: 3,
        paragraphs: 2,
        readingMinutes: 1,
      },
    });
    expect(countText('')).toEqual({
      ok: true,
      value: {
        words: 0,
        charactersWithSpaces: 0,
        charactersWithoutSpaces: 0,
        sentences: 0,
        paragraphs: 0,
        readingMinutes: 0,
      },
    });
    const boundary = countText('word '.repeat(200));
    expect(boundary.ok && boundary.value.readingMinutes).toBe(1);
    const over = countText('word '.repeat(201));
    expect(over.ok && over.value.readingMinutes).toBe(2);
  });

  it('formats text deterministically and preserves Unicode', () => {
    expect(formatText('  hi  ', 'trim')).toEqual({ ok: true, value: 'hi' });
    expect(formatText('a   b\t\tc', 'collapse-spaces')).toEqual({ ok: true, value: 'a b c' });
    expect(formatText('a\n\n\n\nb', 'remove-blank-lines')).toEqual({ ok: true, value: 'a\n\nb' });
    expect(formatText('Abc', 'upper')).toEqual({ ok: true, value: 'ABC' });
    expect(formatText('Abc', 'lower')).toEqual({ ok: true, value: 'abc' });
    expect(formatText('hello world. this is fun! ok', 'sentence')).toEqual({
      ok: true,
      value: 'Hello world. This is fun! Ok',
    });
    expect(formatText('hello wORLD', 'title')).toEqual({ ok: true, value: 'Hello World' });
    expect(formatText('café déjà', 'title')).toEqual({ ok: true, value: 'Café Déjà' });
  });

  it('formats and minifies JSON and reports parser errors without guessing', () => {
    expect(formatJson('{"a":1,"b":[1,2]}', 'format')).toEqual({
      ok: true,
      value: '{\n  "a": 1,\n  "b": [\n    1,\n    2\n  ]\n}',
    });
    expect(formatJson('{ "a" : 1 }', 'minify')).toEqual({ ok: true, value: '{"a":1}' });
    expect(formatJson('', 'format')).toEqual({ ok: false, error: 'Paste JSON text.' });
    const invalid = formatJson('{bad', 'format');
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) expect(invalid.error.length).toBeGreaterThan(0);
  });
});

describe('career interest assessment (SN-FS-TOOLS-001 §6.4)', () => {
  it('uses 18 fixed activity statements across six types with three statements each', () => {
    expect(CAREER_QUESTIONS).toHaveLength(9);
    expect(CAREER_QUESTIONS.flatMap((question) => [question.a, question.b])).toHaveLength(18);
    const counts: Record<string, number> = {};
    for (const question of CAREER_QUESTIONS) {
      counts[question.a.type] = (counts[question.a.type] ?? 0) + 1;
      counts[question.b.type] = (counts[question.b.type] ?? 0) + 1;
    }
    for (const type of CAREER_TYPES) expect(counts[type.key]).toBe(3);
  });

  it('scores chosen statements and resolves ties in fixed type order', () => {
    const allA = scoreCareerInterests(CAREER_QUESTIONS.map(() => 0 as const));
    expect(allA).toEqual({
      ok: true,
      value: {
        scores: { realistic: 3, investigative: 2, artistic: 2, social: 2, enterprising: 0, conventional: 0 },
        top: [
          expect.objectContaining({ key: 'realistic', score: 3 }),
          expect.objectContaining({ key: 'investigative', score: 2 }),
          expect.objectContaining({ key: 'artistic', score: 2 }),
        ],
      },
    });
    if (allA.ok) expect(allA.value.scores.investigative).toBe(2);
    const allB = scoreCareerInterests(CAREER_QUESTIONS.map(() => 1 as const));
    expect(allB.ok).toBe(true);
    if (allB.ok) {
      expect(allB.value.scores).toEqual({
        realistic: 0,
        investigative: 1,
        artistic: 1,
        social: 1,
        enterprising: 3,
        conventional: 3,
      });
      expect(allB.value.top.map((item) => item.key)).toEqual(['enterprising', 'conventional', 'investigative']);
    }
  });

  it('refuses incomplete answers', () => {
    expect(scoreCareerInterests([0, 1]).ok).toBe(false);
    expect(scoreCareerInterests(CAREER_QUESTIONS.map(() => null)).ok).toBe(false);
    expect(scoreCareerInterests(CAREER_QUESTIONS.map(() => 0 as const).slice(0, 8)).ok).toBe(false);
  });
});

describe('technology tools (SN-FS-TOOLS-001 §6.5)', () => {
  it('generates a password with one character from each selected set', () => {
    const options = { length: 16, lower: true, upper: true, numbers: true, symbols: true, excludeAmbiguous: false };
    const first = generatePassword(options, lcg(42));
    const second = generatePassword(options, lcg(42));
    expect(first).toEqual(second);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.value).toHaveLength(16);
    expect(first.value).toMatch(/[a-z]/);
    expect(first.value).toMatch(/[A-Z]/);
    expect(first.value).toMatch(/[0-9]/);
    expect(first.value).toMatch(/[^a-zA-Z0-9]/);
    const boundary = generatePassword({ ...options, length: 8 }, lcg(7));
    expect(boundary.ok && boundary.value).toHaveLength(8);
  });

  it('excludes ambiguous characters when asked and validates options', () => {
    const result = generatePassword(
      { length: 64, lower: true, upper: true, numbers: true, symbols: true, excludeAmbiguous: true },
      lcg(99),
    );
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value).not.toMatch(/[0O1lI|]/);
    expect(generatePassword({ length: 7, lower: true, upper: false, numbers: false, symbols: false, excludeAmbiguous: false }, lcg(1)).ok).toBe(false);
    expect(generatePassword({ length: 65, lower: true, upper: false, numbers: false, symbols: false, excludeAmbiguous: false }, lcg(1)).ok).toBe(false);
    expect(generatePassword({ length: 16, lower: false, upper: false, numbers: false, symbols: false, excludeAmbiguous: false }, lcg(1)).ok).toBe(false);
    expect(generatePassword({ length: 8.5, lower: true, upper: false, numbers: false, symbols: false, excludeAmbiguous: false }, lcg(1)).ok).toBe(false);
  });

  it('converts hex and HSL, and computes WCAG contrast', () => {
    expect(normalizeHex('#ABC')).toBe('#aabbcc');
    expect(normalizeHex('7c3aed')).toBe('#7c3aed');
    expect(normalizeHex('xyz')).toBeNull();
    expect(hexToHsl('#ff0000')).toEqual({ h: 0, s: 100, l: 50 });
    expect(hslToHex({ h: 0, s: 100, l: 50 })).toBe('#ff0000');
    expect(hslToHex({ h: 0, s: 0, l: 100 })).toBe('#ffffff');
    expect(contrastRatio('#ffffff', '#000000')).toBe(21);
    expect(contrastRatio('#000000', '#000000')).toBe(1);
    expect(contrastRatio('zzz', '#000000')).toBeNull();
  });

  it('generates shades, base and tints with contrast marks', () => {
    const palette = generatePalette('#7c3aed');
    expect(palette.ok).toBe(true);
    if (!palette.ok) return;
    expect(palette.value).toHaveLength(7);
    expect(palette.value.filter((colour) => colour.role === 'shade')).toHaveLength(3);
    expect(palette.value.filter((colour) => colour.role === 'tint')).toHaveLength(3);
    expect(palette.value.find((colour) => colour.role === 'base')?.hex).toBe('#7c3aed');
    for (const colour of palette.value) {
      expect(colour.hex).toMatch(/^#[0-9a-f]{6}$/);
      expect(colour.contrastWithWhite).toBeGreaterThan(0);
      expect(colour.aaOnWhite).toBe(colour.contrastWithWhite >= 4.5);
      expect(colour.aaOnBlack).toBe(colour.contrastWithBlack >= 4.5);
    }
    expect(generatePalette('zzz').ok).toBe(false);
  });
});

describe('practical calculators (SN-FS-TOOLS-001 §6.6)', () => {
  it('calculates paint area, litres rounded up to 0.5 L and pack suggestion', () => {
    expect(calculatePaint({ perimeter: 20, height: 3, coats: 2, deductions: 6, coverage: 10 })).toEqual({
      ok: true,
      value: {
        wallArea: 60,
        paintedArea: 108,
        litres: 11,
        packs: [{ size: 10, count: 1 }, { size: 4, count: 1 }],
        packLitres: 14,
      },
    });
    const rounded = calculatePaint({ perimeter: 11, height: 2.5, coats: 1, deductions: 0, coverage: 10 });
    expect(rounded.ok && rounded.value.litres).toBe(3);
    const none = calculatePaint({ perimeter: 10, height: 2, coats: 1, deductions: 20, coverage: 10 });
    expect(none.ok && none.value).toEqual({ wallArea: 20, paintedArea: 0, litres: 0, packs: [], packLitres: 0 });
    expect(calculatePaint({ perimeter: 10, height: 2, coats: 1, deductions: 21, coverage: 10 }).ok).toBe(false);
    expect(calculatePaint({ perimeter: 0, height: 2, coats: 1, deductions: 0, coverage: 10 }).ok).toBe(false);
    expect(calculatePaint({ perimeter: 10, height: 2, coats: 0, deductions: 0, coverage: 10 }).ok).toBe(false);
    expect(calculatePaint({ perimeter: 10, height: 2, coats: 1, deductions: 0, coverage: 0 }).ok).toBe(false);
  });

  it('calculates farm revenue, costs, profit, margin and profit per hectare', () => {
    expect(
      calculateFarmProfit({
        area: 2,
        yieldKg: 1000,
        pricePerKg: 500,
        costs: { seed: 50000, fertiliser: 40000, labour: 60000, transport: 20000, other: 30000 },
      }),
    ).toEqual({
      ok: true,
      value: {
        revenue: 500000,
        totalCost: 200000,
        profit: 300000,
        isLoss: false,
        marginPercent: 60,
        profitPerHectare: 150000,
      },
    });
    const loss = calculateFarmProfit({
      yieldKg: 1000,
      pricePerKg: 500,
      costs: { seed: 600000, fertiliser: 0, labour: 0, transport: 0, other: 0 },
    });
    expect(loss.ok && loss.value).toEqual({
      revenue: 500000,
      totalCost: 600000,
      profit: -100000,
      isLoss: true,
      marginPercent: -20,
      profitPerHectare: null,
    });
    expect(calculateFarmProfit({ yieldKg: 0, pricePerKg: 500, costs: { seed: 0, fertiliser: 0, labour: 0, transport: 0, other: 0 } }).ok).toBe(false);
    expect(calculateFarmProfit({ area: -1, yieldKg: 10, pricePerKg: 10, costs: { seed: 0, fertiliser: 0, labour: 0, transport: 0, other: 0 } }).ok).toBe(false);
  });

  it('estimates construction materials with the documented dry-volume factor', () => {
    expect(calculateConstruction({ length: 1, width: 1, thickness: 0.1, ratio: '1:2:4' })).toEqual({
      ok: true,
      value: { wetVolume: 0.1, dryVolume: 0.154, cementBags: 1, sandM3: 0.1, gravelM3: 0.1, ratio: '1:2:4' },
    });
    expect(calculateConstruction({ length: 2, width: 3, thickness: 0.15, ratio: '1:2:4' })).toEqual({
      ok: true,
      value: { wetVolume: 0.9, dryVolume: 1.386, cementBags: 6, sandM3: 0.4, gravelM3: 0.8, ratio: '1:2:4' },
    });
    const other = calculateConstruction({ length: 1, width: 1, thickness: 0.1, ratio: '1:1.5:3' });
    expect(other.ok).toBe(true);
    if (other.ok) expect(other.value).toMatchObject({ dryVolume: 0.154, cementBags: 1, sandM3: 0.1, gravelM3: 0.1 });
    expect(calculateConstruction({ length: 0, width: 1, thickness: 0.1, ratio: '1:2:4' }).ok).toBe(false);
    expect(calculateConstruction({ length: 1, width: 1, thickness: 0.1, ratio: '1:2:9' }).ok).toBe(false);
  });
});

describe('on-device PDF writer (SN-FS-TOOLS-001 F07)', () => {
  it('escapes PDF text and writes a valid one-page document', () => {
    expect(asciiPdfText('Cost (₦1,000) \\ test')).toBe('Cost \\(NGN 1,000\\) \\\\ test');
    expect(wrapText('one two three', 7)).toEqual(['one two', 'three']);
    const bytes = buildTextPdf([
      { text: 'INVOICE', size: 24, bold: true },
      { text: 'Hello (world)', bold: true, size: 18 },
      { text: 'Second line' },
    ]);
    const pdf = new TextDecoder().decode(bytes);
    expect(pdf.startsWith('%PDF-1.4')).toBe(true);
    expect(pdf).toContain('(Hello \\(world\\))');
    expect(pdf).toContain('/Count 1');
    expect(pdf.trimEnd().endsWith('%%EOF')).toBe(true);
  });
});

describe('QR code encoder (SN-FS-TOOLS-001 §6.3)', () => {
  it('encodes short text at version 1 and is deterministic', () => {
    const first = encodeQr('HELLO');
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const again = encodeQr('HELLO');
    expect(again.ok && again.value).toEqual(first.value);
    expect(first.value.version).toBe(1);
    expect(first.value.size).toBe(21);
    expect(first.value.modules).toHaveLength(21);
    expect(first.value.modules[0]?.[0]).toBe(true);
    expect(first.value.modules[0]?.[6]).toBe(true);
    expect(first.value.modules[1]?.[1]).toBe(false);
    expect(first.value.modules[3]?.[3]).toBe(true);
  });

  it('selects a larger version for longer text and refuses invalid input', () => {
    const medium = encodeQr('https://example.com/a-fairly-long-address');
    expect(medium.ok && medium.value.version).toBeGreaterThan(1);
    const boundary = encodeQr('a'.repeat(106));
    expect(boundary.ok && boundary.value.version).toBe(6);
    expect(encodeQr('a'.repeat(107)).ok).toBe(false);
    expect(encodeQr('   ').ok).toBe(false);
  });

  it('renders a valid SVG with a quiet zone', () => {
    const matrix = encodeQr('HELLO');
    expect(matrix.ok).toBe(true);
    if (!matrix.ok) return;
    const svg = qrToSvg(matrix.value);
    expect(svg).toContain('<svg');
    expect(svg).toContain('viewBox="0 0 29 29"');
    expect(svg).toContain('fill="#000000"');
  });
});

import { describe, expect, it } from 'vitest';
import { TOOL_INSTRUCTIONS, TOOL_SLUGS } from '@/components/tools/tool-instructions';

const SEEDED_SLUGS = [
  'cgpa-calculator',
  'gpa-calculator',
  'waec-grade-calculator',
  'jamb-score-calculator',
  'percentage-calculator',
  'profit-calculator',
  'vat-calculator',
  'loan-calculator',
  'invoice-generator',
  'word-counter',
  'text-formatter',
  'qr-code-generator',
  'cv-builder',
  'career-interest-assessment',
  'password-generator',
  'json-formatter',
  'colour-palette-generator',
  'paint-calculator',
  'farm-profit-calculator',
  'construction-material-estimator',
];

describe('Free Tools instructions and slugs (SN-FS-TOOLS-001 §6, SN-BR-412)', () => {
  it('covers every one of the 20 seeded tools with short instructions', () => {
    expect([...TOOL_SLUGS].sort()).toEqual([...SEEDED_SLUGS].sort());
    for (const slug of TOOL_SLUGS) {
      const instructions = TOOL_INSTRUCTIONS[slug];
      expect(instructions.length, slug).toBeGreaterThanOrEqual(3);
      expect(instructions.every((line) => line.trim().length > 0)).toBe(true);
    }
  });
});

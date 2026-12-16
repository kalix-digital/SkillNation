import type { ComponentType } from 'react';
import {
  CgpaCalculator,
  GpaCalculator,
  JambScoreCalculator,
  PercentageCalculator,
  WaecGradeCalculator,
} from '@/components/tools/impl/education-tools';
import {
  InvoiceGenerator,
  LoanCalculator,
  ProfitCalculator,
  VatCalculator,
} from '@/components/tools/impl/business-tools';
import {
  QrCodeGenerator,
  TextFormatter,
  WordCounter,
} from '@/components/tools/impl/documents-tools';
import { CareerInterestAssessment, CvBuilder } from '@/components/tools/impl/career-tools';
import {
  ColourPaletteGenerator,
  JsonFormatter,
  PasswordGenerator,
} from '@/components/tools/impl/technology-tools';
import {
  ConstructionMaterialEstimator,
  FarmProfitCalculator,
  PaintCalculator,
} from '@/components/tools/impl/practical-tools';
import { TOOL_INSTRUCTIONS, type ToolSlug } from '@/components/tools/tool-instructions';

/**
 * Free Tools component registry (SN-FS-TOOLS-001 §7, SN-BR-412).
 *
 * Each entry pairs a seeded registry slug with its deterministic on-device component and the short
 * "How it works" instructions shown on the detail page. P14-4 registers the first 20 tools and
 * their calculation modules. A slug with no entry is logged and answered with 404 by the page,
 * never a blank card.
 */
export type ToolDefinition = {
  slug: string;
  instructions: string[];
  Component: ComponentType;
};

const COMPONENTS: Record<ToolSlug, ComponentType> = {
  'cgpa-calculator': CgpaCalculator,
  'gpa-calculator': GpaCalculator,
  'waec-grade-calculator': WaecGradeCalculator,
  'jamb-score-calculator': JambScoreCalculator,
  'percentage-calculator': PercentageCalculator,
  'profit-calculator': ProfitCalculator,
  'vat-calculator': VatCalculator,
  'loan-calculator': LoanCalculator,
  'invoice-generator': InvoiceGenerator,
  'word-counter': WordCounter,
  'text-formatter': TextFormatter,
  'qr-code-generator': QrCodeGenerator,
  'cv-builder': CvBuilder,
  'career-interest-assessment': CareerInterestAssessment,
  'password-generator': PasswordGenerator,
  'json-formatter': JsonFormatter,
  'colour-palette-generator': ColourPaletteGenerator,
  'paint-calculator': PaintCalculator,
  'farm-profit-calculator': FarmProfitCalculator,
  'construction-material-estimator': ConstructionMaterialEstimator,
};

const REGISTRY: Record<string, ToolDefinition> = Object.fromEntries(
  (Object.keys(COMPONENTS) as ToolSlug[]).map((slug) => [
    slug,
    { slug, instructions: TOOL_INSTRUCTIONS[slug], Component: COMPONENTS[slug] },
  ]),
);

export function getToolDefinition(slug: string): ToolDefinition | null {
  return REGISTRY[slug] ?? null;
}

export const REGISTERED_TOOL_SLUGS = Object.keys(REGISTRY);

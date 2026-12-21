import { randomUUID } from 'node:crypto';
import { isStudioUuid, postgresStudioRepository } from '../adapters/postgres-studio-repository';
import type {
  StudioDesignDocument,
  StudioFont,
  StudioJobRecord,
  StudioQualityCheck,
  StudioQualityReport,
  StudioResult,
} from '../domain/studio';
import type { StudioRepository } from '../ports/studio-repository';
import type { StudioDesignProvider } from '../ports/studio-design-provider';
import { createAiStudioDesignProvider } from '../adapters/ai-design-provider';
import { validateDesignDocument } from './document';

/**
 * Mode 1 text-only creation (P16-4, SN-FS-STU-001 §4.1 F08/F25, SN-DSS-001 §6).
 *
 * Pipeline: brief interpretation (shared AiProvider port) -> deterministic plan and composition
 * into a schema v1 document -> deterministic quality check -> immutable version delivery through
 * the existing version/job/credit functions. Only critical missing facts are asked back; style,
 * palette, font and layout are chosen by the system and stay editable.
 *
 * Visual assets in this build are editable vector shapes and real text layers. Raster image
 * generation and worker-side render checks wait for the image provider and the worker host
 * (SN-DEC-048); the quality report states this limit on every delivery.
 */

export const MODE1_MIN_BRIEF = 20;
export const MODE1_MAX_BRIEF = 4000;

export const STUDIO_MODE1_SYSTEM_PROMPT = `You are the Design Studio brief interpreter for SkillNation.
Return ONE JSON object only, with no markdown fences, matching:
{
  "title": string (1-120 chars),
  "designType": string (short snake_case, e.g. event_flyer, business_flyer, social_post),
  "purpose": string (max 300 chars),
  "audience": string (max 200 chars),
  "style": string (max 200 chars),
  "orientation": "portrait" | "square" | "landscape",
  "palette": [string hex "#RRGGBB", up to 4, first is background],
  "text": [{ "role": "organisation" | "headline" | "subheadline" | "detail" | "contact", "label": string, "value": string }],
  "missingCritical": [{ "field": string, "question": string }]
}
Rules:
- Use only facts from the brief. Put every piece of final text the user supplied into "text" with a role.
- Do not write final body text into an image; all text stays as text.
- "missingCritical" lists ONLY facts without which the design would be wrong (organisation/business name, contact details, and date/time/venue when the user asks for an event). Never ask about colours, fonts, decoration, spacing or layout.
- If the brief has critical facts missing, still return the rest and list the questions.
- Choose a professional palette of 2 to 4 hex colours (first is the background) and a professional orientation.`;

export type Mode1TextRole = 'organisation' | 'headline' | 'subheadline' | 'detail' | 'contact';
export type Mode1TextField = { role: Mode1TextRole; label: string; value: string };
export type Mode1Question = { field: string; question: string };
export type Mode1Orientation = 'portrait' | 'square' | 'landscape';

export type Mode1Interpretation = {
  title: string;
  designType: string;
  purpose: string;
  audience: string;
  style: string;
  orientation: Mode1Orientation;
  palette: string[];
  text: Mode1TextField[];
  missingCritical: Mode1Question[];
};

export type Mode1GenerationValue = {
  job: StudioJobRecord;
  clarifyingQuestions?: Mode1Question[];
  version?: { id: string; version: number; documentHash: string; note: string | null };
  qualityReport?: StudioQualityReport;
};

const TEXT_ROLES: Mode1TextRole[] = ['organisation', 'headline', 'subheadline', 'detail', 'contact'];
const HEX = /^#[0-9a-f]{6}$/i;
const ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function plainText(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

function multiLineText(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ' ')
    .replace(/[<>]/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, max);
}

function defaultPalette(seed: string): string[] {
  const text = seed.toLowerCase();
  if (/green|gold|islamic|ramadan|mosque|eid/.test(text)) return ['#0B3D2E', '#C9A227', '#FFFFFF'];
  if (/black|luxury|premium|elegant/.test(text)) return ['#111111', '#D4AF37', '#FFFFFF'];
  if (/blue|corporate|tech|professional/.test(text)) return ['#0F2A4A', '#2E90FA', '#FFFFFF'];
  if (/red|sale|promo|urgent/.test(text)) return ['#7A1414', '#FDB022', '#FFFFFF'];
  return ['#1D2939', '#F79009', '#FFFFFF'];
}

function normalizePalette(raw: unknown, seed: string): string[] {
  const fallback = defaultPalette(seed);
  const list = Array.isArray(raw)
    ? raw
        .filter((item): item is string => typeof item === 'string')
        .map((item) => (/^#[0-9a-f]{6}$/i.test(item.trim()) ? item.trim().toUpperCase() : ''))
        .filter(Boolean)
        .slice(0, 4)
    : [];
  const out = [...list];
  for (const colour of fallback) {
    if (out.length >= 3) break;
    if (!out.includes(colour)) out.push(colour);
  }
  return out.slice(0, 4);
}

function parseJsonObject(text: string): Record<string, unknown> | null {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```$/i, '').trim();
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    const parsed: unknown = JSON.parse(trimmed.slice(start, end + 1));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Parses the model's JSON brief into a bounded, safe interpretation (untrusted input). */
export function parseMode1Interpretation(
  raw: string,
  fallback: { title: string; designType?: string | null },
): StudioResult<Mode1Interpretation> {
  const parsed = parseJsonObject(raw);
  if (!parsed) {
    return { ok: false, code: 'invalid_output', message: 'The design brief could not be read. Try again.' };
  }
  const rawText = Array.isArray(parsed.text) ? parsed.text : [];
  const text: Mode1TextField[] = [];
  for (const item of rawText.slice(0, 20)) {
    const row = asRecord(item);
    const value = multiLineText(row.value, 4000);
    if (!value) continue;
    const role = TEXT_ROLES.includes(row.role as Mode1TextRole) ? (row.role as Mode1TextRole) : 'detail';
    const label = plainText(row.label, 60) || role;
    text.push({ role, label, value });
  }
  const deduped = text.filter((field, index) => text.findIndex((other) => other.value === field.value && other.role === field.role) === index);
  const fields = deduped.slice(0, 12);
  const missingCritical: Mode1Question[] = [];
  for (const item of Array.isArray(parsed.missingCritical) ? parsed.missingCritical.slice(0, 8) : []) {
    const row = asRecord(item);
    const question = plainText(row.question, 200);
    if (!question) continue;
    missingCritical.push({ field: plainText(row.field, 60) || 'general', question });
  }
  const firstField = fields[0];
  if (firstField && !fields.some((field) => field.role === 'headline')) {
    fields[0] = { ...firstField, role: 'headline' };
  }
  if (fields.length === 0 && missingCritical.length === 0) {
    missingCritical.push({ field: 'text', question: 'What text should appear on the design?' });
  }
  if (fields.length === 0) {
    return {
      ok: true,
      value: {
        title: plainText(parsed.title, 120) || fallback.title.slice(0, 120) || 'Untitled design',
        designType: plainText(parsed.designType, 60) || fallback.designType || 'flyer',
        purpose: plainText(parsed.purpose, 300),
        audience: plainText(parsed.audience, 200),
        style: plainText(parsed.style, 200),
        orientation: 'portrait',
        palette: normalizePalette(parsed.palette, ''),
        text: [],
        missingCritical,
      },
    };
  }
  const seed = [plainText(parsed.style, 200), plainText(parsed.purpose, 300), plainText(parsed.designType, 60)].join(' ');
  const orientationRaw = plainText(parsed.orientation, 20).toLowerCase();
  const orientation: Mode1Orientation =
    orientationRaw === 'square' || orientationRaw === 'landscape' ? orientationRaw : 'portrait';
  return {
    ok: true,
    value: {
      title: plainText(parsed.title, 120) || fallback.title.slice(0, 120) || 'Untitled design',
      designType: plainText(parsed.designType, 60) || fallback.designType || 'flyer',
      purpose: plainText(parsed.purpose, 300),
      audience: plainText(parsed.audience, 200),
      style: plainText(parsed.style, 200),
      orientation,
      palette: normalizePalette(parsed.palette, seed),
      text: fields,
      missingCritical,
    },
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const value = hex.replace('#', '');
  const full = value.length === 3 ? value.split('').map((char) => char + char).join('') : value.slice(0, 6);
  return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
}

export function relativeLuminance(hex: string): number {
  const channels = hexToRgb(hex).map((channel) => {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (channels[0] ?? 0) + 0.7152 * (channels[1] ?? 0) + 0.0722 * (channels[2] ?? 0);
}

/** WCAG contrast ratio between two hex colours (1 to 21). */
export function contrastRatio(first: string, second: string): number {
  const a = relativeLuminance(first);
  const b = relativeLuminance(second);
  const lighter = Math.max(a, b);
  const darker = Math.min(a, b);
  return (lighter + 0.05) / (darker + 0.05);
}

function readableOn(background: string, preferred: string, fallback: string): string {
  if (HEX.test(preferred) && contrastRatio(background, preferred) >= 4.5) return preferred;
  const white = '#FFFFFF';
  const dark = '#111111';
  return contrastRatio(background, white) >= contrastRatio(background, dark) ? white : dark || fallback;
}

function hasFont(fonts: StudioFont[], id: string): boolean {
  return fonts.length === 0 || fonts.some((font) => font.id === id);
}

function pickFont(fonts: StudioFont[], hasArabic: boolean, role: Mode1TextRole): string {
  const candidates = hasArabic
    ? role === 'headline' || role === 'organisation'
      ? ['noto-naskh-arabic-700', 'noto-sans-arabic-700', 'inter-700']
      : ['noto-sans-arabic-400', 'inter-400']
    : role === 'headline'
      ? ['inter-700', 'inter-600']
      : role === 'organisation' || role === 'subheadline'
        ? ['inter-600', 'inter-700']
        : ['inter-400', 'inter-600'];
  return candidates.find((id) => hasFont(fonts, id)) ?? candidates[0] ?? 'inter-400';
}

function joinedRole(fields: Mode1TextField[], role: Mode1TextRole): string {
  return fields
    .filter((field) => field.role === role)
    .map((field) => field.value)
    .join('\n');
}

function estimateLines(text: string, width: number, fontSize: number): number {
  const charsPerLine = Math.max(4, Math.floor(width / (fontSize * 0.52)));
  return text.split('\n').reduce((total, paragraph) => total + Math.max(1, Math.ceil(paragraph.length / charsPerLine)), 0);
}

function fitFontSize(text: string, width: number, maxHeight: number, base: number, lineHeight: number, minimum = 22): number {
  let size = Math.max(minimum, Math.round(base));
  while (size > minimum) {
    const needed = estimateLines(text, width, size) * size * lineHeight;
    if (needed <= maxHeight) break;
    size = Math.round(size * 0.9);
  }
  return Math.max(minimum, size);
}

function uuidFrom(newId: () => string): string {
  const value = newId();
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value) ? value : randomUUID();
}

/**
 * Deterministic layout planner and document composer for Mode 1 (SN-DSS-001 §3 and §6).
 * Every visual choice stays editable; Arabic text gets the approved Arabic fonts and
 * direction "auto" so the canonical renderer applies RTL and bidi.
 */
export function planMode1Document(
  interpretation: Mode1Interpretation,
  input: { projectId: string; title: string; fonts: StudioFont[]; newId?: () => string },
): StudioDesignDocument {
  const newId = input.newId ?? randomUUID;
  const dimensions =
    interpretation.orientation === 'square'
      ? { width: 1080, height: 1080 }
      : interpretation.orientation === 'landscape'
        ? { width: 1200, height: 675 }
        : { width: 1080, height: 1350 };
  const { width, height } = dimensions;
  const palette = normalizePalette(interpretation.palette, `${interpretation.style} ${interpretation.purpose}`);
  const background = palette[0] ?? '#1D2939';
  const accent = palette[1] ?? '#C9A227';
  const preferredInk = palette[2] ?? '#FFFFFF';
  const ink = readableOn(background, preferredInk, '#FFFFFF');
  const accentInk = readableOn(accent, '#111111', '#FFFFFF');
  const margin = Math.round(width * 0.08);
  const contentWidth = width - margin * 2;
  const allText = interpretation.text.map((field) => field.value).join(' ');
  const hasArabic = ARABIC.test(allText);

  const layers: Record<string, unknown>[] = [];
  let z = 1;
  const base = (name: string) => ({
    id: uuidFrom(newId),
    name,
    x: margin,
    y: margin,
    width: contentWidth,
    height: 40,
    opacity: 1,
    radius: 0,
    locked: false,
    hidden: false,
    protection: 'editable' as const,
  });

  const bandHeight = Math.max(48, Math.round(height * 0.11));
  const bandTop = height - bandHeight;
  const fields = interpretation.text;

  // Decorative vector shapes (editable art, never text).
  layers.push({
    ...base('Top accent strip'),
    type: 'shape',
    shape: 'rect',
    x: 0,
    y: 0,
    width,
    height: Math.max(8, Math.round(height * 0.014)),
    fill: accent,
    stroke: null,
    z: z++,
  });
  layers.push({
    ...base('Decorative circle'),
    type: 'shape',
    shape: 'ellipse',
    x: width - margin - Math.round(width * 0.24),
    y: Math.round(height * 0.2),
    width: Math.round(width * 0.24),
    height: Math.round(width * 0.24),
    fill: accent,
    opacity: 0.16,
    stroke: null,
    z: z++,
  });
  layers.push({
    ...base('Contact band'),
    type: 'shape',
    shape: 'rect',
    x: 0,
    y: bandTop,
    width,
    height: bandHeight,
    fill: accent,
    stroke: null,
    z: z++,
  });

  const textLayer = (name: string, text: string, y: number, fontSize: number, lineHeight: number, role: Mode1TextRole, colour = ink) => {
    const lines = estimateLines(text, contentWidth, fontSize);
    const layerHeight = Math.max(Math.round(fontSize * lineHeight), Math.round(lines * fontSize * lineHeight) + 8);
    return {
      ...base(name),
      type: 'text',
      text,
      x: margin,
      y: Math.max(0, Math.round(y)),
      width: contentWidth,
      height: Math.min(layerHeight, Math.max(1, height - Math.round(y))),
      fontId: pickFont(input.fonts, ARABIC.test(text) || hasArabic, role),
      fontSize,
      lineHeight,
      letterSpacing: 0,
      color: colour,
      align: 'start',
      direction: 'auto',
      z: z++,
    };
  };

  let cursor = Math.round(height * 0.05);

  const organisation = joinedRole(fields, 'organisation');
  if (organisation) {
    const size = fitFontSize(organisation, contentWidth, Math.round(height * 0.09), width / 32, 1.3, 20);
    const layer = textLayer('Organisation', organisation, cursor, size, 1.3, 'organisation');
    layers.push(layer);
    cursor += Number(layer.height) + Math.round(height * 0.025);
  }

  const headline = joinedRole(fields, 'headline');
  if (headline) {
    const maxHeight = Math.round(height * 0.28);
    const size = fitFontSize(headline, contentWidth, maxHeight, width / 10, 1.15, 30);
    const layer = textLayer('Headline', headline, cursor, size, 1.15, 'headline');
    layers.push(layer);
    cursor += Number(layer.height) + Math.round(height * 0.02);
  }

  const subheadline = joinedRole(fields, 'subheadline');
  if (subheadline) {
    const size = fitFontSize(subheadline, contentWidth, Math.round(height * 0.1), width / 24, 1.25, 22);
    const layer = textLayer('Subheadline', subheadline, cursor, size, 1.25, 'subheadline');
    layers.push(layer);
    cursor += Number(layer.height) + Math.round(height * 0.025);
  }

  const detail = joinedRole(fields, 'detail');
  if (detail) {
    const available = bandTop - cursor - Math.round(height * 0.03);
    const maxHeight = Math.max(Math.round(height * 0.08), available);
    const size = fitFontSize(detail, contentWidth, maxHeight, width / 30, 1.35, 18);
    const layer = textLayer('Details', detail, cursor, size, 1.35, 'detail');
    layers.push(layer);
    cursor += Number(layer.height) + Math.round(height * 0.02);
  }

  const contact = joinedRole(fields, 'contact');
  if (contact) {
    const size = fitFontSize(contact, contentWidth, bandHeight - 12, width / 34, 1.2, 18);
    const layer = textLayer('Contact', contact, bandTop + (bandHeight - size * 1.2) / 2, size, 1.2, 'contact', accentInk);
    layers.push(layer);
  }

  const document: StudioDesignDocument = {
    schemaVersion: 1,
    id: input.projectId,
    title: (interpretation.title || input.title).slice(0, 200),
    designType: interpretation.designType.slice(0, 60),
    canvas: { width, height, background, bleed: 0 },
    direction: hasArabic ? 'rtl' : 'auto',
    palette: [background, accent, ink],
    layers,
  };
  return document;
}

/** Deterministic Mode 1 quality check (SN-FS-STU-001 §4.1 stage 5, F25). */
export function qualityCheckDesign(
  document: StudioDesignDocument,
  interpretation: Mode1Interpretation,
  fonts: StudioFont[],
): StudioQualityReport {
  const canvas = asRecord(document.canvas);
  const width = Number(canvas.width) || 1080;
  const height = Number(canvas.height) || 1350;
  const background = typeof canvas.background === 'string' && HEX.test(canvas.background) ? canvas.background : '#FFFFFF';
  const layers = Array.isArray(document.layers) ? document.layers.map(asRecord) : [];
  const textLayers = layers.filter((layer) => layer.type === 'text');
  const allText = textLayers.map((layer) => String(layer.text ?? '')).join('\n');
  const checks: StudioQualityCheck[] = [];

  const missingText = interpretation.text.filter((field) => !allText.includes(field.value));
  checks.push({
    id: 'text_accuracy',
    label: 'Text accuracy',
    status: missingText.length === 0 ? 'pass' : 'fail',
    detail: missingText.length === 0
      ? `All ${interpretation.text.length} supplied text values are present as real text.`
      : `${missingText.length} supplied text value(s) are missing from the design.`,
  });

  checks.push({
    id: 'missing_fields',
    label: 'Missing fields',
    status: interpretation.missingCritical.length === 0 ? 'pass' : 'warn',
    detail: interpretation.missingCritical.length === 0
      ? 'No critical facts are missing.'
      : `${interpretation.missingCritical.length} critical fact(s) still need an answer.`,
  });

  const fillShapes = layers.filter((layer) => layer.type === 'shape' && typeof layer.fill === 'string' && HEX.test(layer.fill));
  const backdropFor = (layer: Record<string, unknown>): string => {
    const cx = (Number(layer.x) || 0) + (Number(layer.width) || 0) / 2;
    const cy = (Number(layer.y) || 0) + (Number(layer.height) || 0) / 2;
    const covering = fillShapes.filter((shape) => {
      const sx = Number(shape.x) || 0;
      const sy = Number(shape.y) || 0;
      const sw = Number(shape.width) || 0;
      const sh = Number(shape.height) || 0;
      return cx >= sx && cx <= sx + sw && cy >= sy && cy <= sy + sh && shape.shape !== 'ellipse';
    });
    const top = covering.sort((a, b) => (Number(a.z) || 0) - (Number(b.z) || 0)).at(-1);
    return top && typeof top.fill === 'string' ? top.fill : background;
  };
  let worstContrast = Number.POSITIVE_INFINITY;
  for (const layer of textLayers) {
    const colour = typeof layer.color === 'string' && HEX.test(layer.color) ? layer.color : '#000000';
    worstContrast = Math.min(worstContrast, contrastRatio(colour, backdropFor(layer)));
  }
  const contrastStatus: StudioQualityCheck['status'] =
    textLayers.length === 0 || worstContrast >= 4.5 ? 'pass' : worstContrast >= 3 ? 'warn' : 'fail';
  checks.push({
    id: 'contrast',
    label: 'Contrast',
    status: contrastStatus,
    detail: textLayers.length === 0
      ? 'No text layers to check.'
      : `Lowest text contrast against the background is ${worstContrast.toFixed(2)}:1 (target 4.5:1).`,
  });

  const overflow: string[] = [];
  for (const layer of textLayers) {
    const text = String(layer.text ?? '');
    const layerWidth = Number(layer.width) || 1;
    const layerHeight = Number(layer.height) || 1;
    const fontSize = Number(layer.fontSize) || 24;
    const lineHeight = Number(layer.lineHeight) || 1.2;
    const needed = estimateLines(text, layerWidth, fontSize) * fontSize * lineHeight;
    if (needed > layerHeight * 1.06) overflow.push(String(layer.name ?? layer.id ?? 'text'));
  }
  checks.push({
    id: 'overflow',
    label: 'Text overflow',
    status: overflow.length === 0 ? 'pass' : 'warn',
    detail: overflow.length === 0
      ? 'Estimated text lines fit their layer boxes.'
      : `Check these layers for overflow: ${overflow.join(', ')}.`,
  });

  const outOfBounds = layers.filter((layer) => {
    const x = Number(layer.x) || 0;
    const y = Number(layer.y) || 0;
    const w = Number(layer.width) || 0;
    const h = Number(layer.height) || 0;
    return x < 0 || y < 0 || x + w > width + 1 || y + h > height + 1;
  });
  checks.push({
    id: 'bounds',
    label: 'Canvas fit',
    status: outOfBounds.length === 0 ? 'pass' : 'fail',
    detail: outOfBounds.length === 0
      ? 'Every layer sits inside the canvas.'
      : `${outOfBounds.length} layer(s) extend outside the canvas.`,
  });

  const registryAvailable = fonts.length > 0;
  const missingFonts = textLayers
    .map((layer) => String(layer.fontId ?? ''))
    .filter((fontId) => registryAvailable && !fonts.some((font) => font.id === fontId));
  checks.push({
    id: 'fonts',
    label: 'Approved fonts',
    status: missingFonts.length === 0 && (registryAvailable || textLayers.length === 0) ? 'pass' : 'warn',
    detail: !registryAvailable
      ? 'The font registry returned no fonts; check that the font seed is applied.'
      : missingFonts.length === 0
        ? 'Every text layer uses an approved self-hosted font.'
        : `Unregistered font(s): ${[...new Set(missingFonts)].join(', ')}.`,
  });

  checks.push({
    id: 'images',
    label: 'Image resolution',
    status: 'pass',
    detail: 'No raster images are placed; text and vector shapes stay resolution-independent at every export scale.',
  });

  const consistentAlignment = new Set(textLayers.map((layer) => String(layer.align ?? 'start'))).size <= 1;
  const allEditable = textLayers.every((layer) => layer.protection === 'editable' && layer.locked !== true);
  checks.push({
    id: 'consistency',
    label: 'Design consistency',
    status: consistentAlignment && allEditable ? 'pass' : 'warn',
    detail: consistentAlignment && allEditable
      ? 'One alignment axis; every text layer is editable.'
      : 'Alignment or editability differs between text layers.',
  });

  const unresolvedWarnings: string[] = [];
  if (missingText.length > 0) unresolvedWarnings.push('Some supplied text did not reach the design.');
  if (overflow.length > 0) unresolvedWarnings.push(`Text may overflow in: ${overflow.join(', ')}.`);
  if (outOfBounds.length > 0) unresolvedWarnings.push('Some layers sit outside the canvas.');
  if (missingFonts.length > 0 || (!registryAvailable && textLayers.length > 0)) {
    unresolvedWarnings.push('Font coverage could not be confirmed against the registry.');
  }
  unresolvedWarnings.push('AI image generation is not available in this build; decorative visuals are editable vector shapes.');

  return {
    passed: !checks.some((check) => check.status === 'fail'),
    aiAssisted: true,
    checks,
    unresolvedWarnings,
  };
}

async function failJob(
  repository: StudioRepository,
  actorId: string,
  jobId: string,
  errorCode: string,
  result?: Record<string, unknown>,
): Promise<void> {
  await repository.finishJob(actorId, jobId, 'failed', {
    errorCode,
    result: result ?? { errorCode },
  });
}

/**
 * Mode 1 generation use case (SN-API-175): job + credit hold + pipeline + immutable delivery.
 * Returns the job record with the quality report and result version; a missing critical fact
 * returns the job with `clarifyingQuestions` and releases the hold in full.
 */
export async function generateStudioDesign(
  actorId: string,
  projectId: string,
  body: unknown,
  deps: { repository?: StudioRepository; provider?: StudioDesignProvider; newId?: () => string } = {},
): Promise<StudioResult<Mode1GenerationValue>> {
  const repository = deps.repository ?? postgresStudioRepository;
  const provider = deps.provider ?? createAiStudioDesignProvider();
  if (!isStudioUuid(projectId)) {
    return { ok: false, code: 'not_found', message: 'That Studio item does not exist.' };
  }
  const input = asRecord(body);
  const brief = typeof input.brief === 'string' ? input.brief.trim() : '';
  if (brief.length < MODE1_MIN_BRIEF || brief.length > MODE1_MAX_BRIEF) {
    return {
      ok: false,
      code: 'validation_failed',
      message: `Describe the design in ${MODE1_MIN_BRIEF} to ${MODE1_MAX_BRIEF} characters.`,
    };
  }
  const idempotencyKey =
    typeof input.idempotencyKey === 'string' && input.idempotencyKey.trim()
      ? input.idempotencyKey.trim()
      : randomUUID();
  if (idempotencyKey.length < 3 || idempotencyKey.length > 120) {
    return { ok: false, code: 'validation_failed', message: 'Idempotency key must be 3 to 120 characters.' };
  }

  const projectResult = await repository.getProject(actorId, projectId);
  if (!projectResult.ok) return projectResult;
  const project = projectResult.value;
  if (project.mode !== 'create') {
    return {
      ok: false,
      code: 'validation_failed',
      message: 'Mode 1 creation needs a project in Create from text mode.',
    };
  }

  const created = await repository.createJob(actorId, projectId, 'generate', idempotencyKey, {
    brief,
    mode: 'create',
  });
  if (!created.ok) return created;
  const jobId = created.value.id;
  const existing = await repository.getJob(actorId, projectId, jobId);
  if (!existing.ok) return existing;
  if (['succeeded', 'failed', 'cancelled', 'expired'].includes(existing.value.status)) {
    const result = existing.value.result ?? {};
    const questions = Array.isArray(result.clarifyingQuestions)
      ? (result.clarifyingQuestions as Mode1Question[])
      : undefined;
    return {
      ok: true,
      value: {
        job: existing.value,
        clarifyingQuestions: existing.value.errorCode === 'needs_clarification' ? questions : undefined,
        qualityReport:
          result.qualityReport && typeof result.qualityReport === 'object'
            ? (result.qualityReport as StudioQualityReport)
            : undefined,
      },
    };
  }

  const held = await repository.placeJobHold(actorId, jobId, 'create');
  if (!held.ok) {
    await failJob(repository, actorId, jobId, held.code);
    return held;
  }

  const modelResult = await repository.getDesignModel(actorId);
  if (!modelResult.ok) {
    await failJob(repository, actorId, jobId, modelResult.code);
    return modelResult;
  }
  if (!modelResult.value) {
    await failJob(repository, actorId, jobId, 'model_unavailable');
    return {
      ok: false,
      code: 'provider_unavailable',
      message: 'Design generation is not available right now. No credits were charged.',
    };
  }

  const completion = await provider.complete({
    model: modelResult.value,
    systemPrompt: STUDIO_MODE1_SYSTEM_PROMPT,
    prompt: brief,
  });
  if (!completion.ok) {
    const refused = completion.code === 'safety_refused' || completion.code === 'refused';
    await failJob(repository, actorId, jobId, refused ? 'safety_refused' : completion.code);
    return {
      ok: false,
      code: refused ? 'refused' : completion.code === 'invalid_output' ? 'invalid_output' : 'provider_error',
      message: completion.message,
    };
  }

  const parsed = parseMode1Interpretation(completion.text, {
    title: project.title,
    designType: project.designType,
  });
  if (!parsed.ok) {
    await failJob(repository, actorId, jobId, 'invalid_brief_output');
    return {
      ok: false,
      code: 'invalid_output',
      message: 'The design brief could not be read. Try again. No credits were charged.',
    };
  }
  const interpretation = parsed.value;

  if (interpretation.missingCritical.length > 0) {
    const finished = await repository.finishJob(actorId, jobId, 'failed', {
      errorCode: 'needs_clarification',
      result: {
        stage: 'brief',
        clarifyingQuestions: interpretation.missingCritical,
        interpretation: { title: interpretation.title, designType: interpretation.designType },
      },
    });
    if (!finished.ok) return finished;
    return {
      ok: true,
      value: { job: finished.value, clarifyingQuestions: interpretation.missingCritical },
    };
  }

  const fonts = await repository.listFonts();
  const document = planMode1Document(interpretation, {
    projectId,
    title: project.title,
    fonts,
    newId: deps.newId,
  });
  const validated = validateDesignDocument(document);
  if (!validated.ok) {
    await failJob(repository, actorId, jobId, 'invalid_document');
    return { ok: false, code: 'validation_failed', message: validated.message ?? 'The generated design was not valid. No credits were charged.' };
  }
  const qualityReport = qualityCheckDesign(validated.value, interpretation, fonts);
  if (!qualityReport.passed) {
    await failJob(repository, actorId, jobId, 'quality_check_failed', { qualityReport });
    return {
      ok: false,
      code: 'quality_failed',
      message: 'The generated design did not pass the quality check. No credits were charged.',
    };
  }

  const saved = await repository.saveVersion(
    actorId,
    projectId,
    validated.value,
    `AI-assisted: created from text brief (${interpretation.designType}).`,
  );
  if (!saved.ok) {
    await failJob(repository, actorId, jobId, 'save_failed', { qualityReport });
    return saved;
  }

  const captured = await repository.captureJobHold(actorId, jobId);
  if (!captured.ok) {
    await failJob(repository, actorId, jobId, 'credit_capture_failed', { qualityReport });
    return captured;
  }

  const finished = await repository.finishJob(actorId, jobId, 'succeeded', {
    versionId: saved.value.id,
    result: {
      aiAssisted: true,
      qualityReport,
      interpretation: {
        title: interpretation.title,
        designType: interpretation.designType,
        purpose: interpretation.purpose,
        audience: interpretation.audience,
        style: interpretation.style,
        orientation: interpretation.orientation,
        palette: interpretation.palette,
      },
      assets: {
        generatedImages: 0,
        vectorShapes: validated.value.layers
          ? (validated.value.layers as unknown[]).filter((layer) => asRecord(layer).type === 'shape').length
          : 0,
        note: 'Editable vector shapes and real text; raster image generation is not available in this build.',
      },
      creditsCharged: captured.value.creditsCharged,
    },
  });
  if (!finished.ok) return finished;

  return {
    ok: true,
    value: {
      job: finished.value,
      version: {
        id: saved.value.id,
        version: saved.value.version,
        documentHash: saved.value.documentHash,
        note: saved.value.note,
      },
      qualityReport,
    },
  };
}

export async function getStudioJob(
  actorId: string,
  projectId: string,
  jobId: string,
  deps: { repository?: StudioRepository } = {},
): Promise<StudioResult<StudioJobRecord>> {
  const repository = deps.repository ?? postgresStudioRepository;
  if (!isStudioUuid(projectId) || !isStudioUuid(jobId)) {
    return { ok: false, code: 'not_found', message: 'That Studio item does not exist.' };
  }
  return repository.getJob(actorId, projectId, jobId);
}

export async function cancelStudioJob(
  actorId: string,
  projectId: string,
  jobId: string,
  deps: { repository?: StudioRepository } = {},
): Promise<StudioResult<StudioJobRecord>> {
  const repository = deps.repository ?? postgresStudioRepository;
  if (!isStudioUuid(projectId) || !isStudioUuid(jobId)) {
    return { ok: false, code: 'not_found', message: 'That Studio item does not exist.' };
  }
  const job = await repository.getJob(actorId, projectId, jobId);
  if (!job.ok) return job;
  return repository.cancelJob(actorId, jobId);
}

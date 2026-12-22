import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { validateAssetUpload } from '@/modules/studio/application/assets';
import { validateDesignDocument } from '@/modules/studio/application/document';
import { parseMode1Interpretation, planMode1Document, qualityCheckDesign } from '@/modules/studio/application/generate';
import { parseStudioReport } from '@/modules/studio/application/analyse';
import {
  applyMode3Edit,
  detectMode3DiffFlags,
  parseMode3Plan,
  type Mode3Plan,
} from '@/modules/studio/application/precision';
import { planMode4Document, type Mode4Interpretation, type StudioReferenceRole } from '@/modules/studio/application/reference';
import { renderDocument } from '@/modules/studio/render/render-document';
import type { StudioDesignDocument, StudioFont, StudioResult } from '@/modules/studio/domain/studio';

/**
 * QA corpus runner (SN-DSS-001 §11, SN-FS-STU-001 §10 criterion 8; P16-8).
 *
 * Runs `tests/studio-evals/corpus.json` v1 through the deterministic app layer: Mode 1 planning
 * and quality checks, Mode 2/5 report parsing, Mode 3 apply/diff, Mode 4 role separation, the
 * canonical renderer, upload guards and the database suite evidence markers. No provider call is
 * made. Cases that need a browser, a worker container or a human reviewer are listed under
 * `pending` in the corpus and are never reported as green.
 */

type CorpusCase = Record<string, unknown> & { id: string; group: string; title: string };
type Corpus = {
  version: number;
  thresholds: Record<string, number | boolean>;
  fixtures: Record<string, StudioDesignDocument>;
  cases: CorpusCase[];
  pending: { id: string; title: string; reason: string }[];
};

const corpus = JSON.parse(
  readFileSync(join(process.cwd(), 'tests/studio-evals/corpus.json'), 'utf8'),
) as Corpus;

const FONTS: StudioFont[] = [
  { id: 'inter-400', family: 'Inter', weight: 400, style: 'normal', scripts: ['Latin'], filePath: '/fonts/studio/inter-latin-400-normal.woff2', licence: 'OFL-1.1', licenceSourceUrl: 'https://example.test', version: '5.1.0' },
  { id: 'inter-600', family: 'Inter', weight: 600, style: 'normal', scripts: ['Latin'], filePath: '/fonts/studio/inter-latin-600-normal.woff2', licence: 'OFL-1.1', licenceSourceUrl: 'https://example.test', version: '5.1.0' },
  { id: 'inter-700', family: 'Inter', weight: 700, style: 'normal', scripts: ['Latin'], filePath: '/fonts/studio/inter-latin-700-normal.woff2', licence: 'OFL-1.1', licenceSourceUrl: 'https://example.test', version: '5.1.0' },
  { id: 'noto-sans-arabic-400', family: 'Noto Sans Arabic', weight: 400, style: 'normal', scripts: ['Arabic'], filePath: '/fonts/studio/noto-sans-arabic-arabic-400-normal.woff2', licence: 'OFL-1.1', licenceSourceUrl: 'https://example.test', version: '5.1.0' },
  { id: 'noto-sans-arabic-700', family: 'Noto Sans Arabic', weight: 700, style: 'normal', scripts: ['Arabic'], filePath: '/fonts/studio/noto-sans-arabic-arabic-700-normal.woff2', licence: 'OFL-1.1', licenceSourceUrl: 'https://example.test', version: '5.1.0' },
  { id: 'noto-naskh-arabic-700', family: 'Noto Naskh Arabic', weight: 700, style: 'normal', scripts: ['Arabic'], filePath: '/fonts/studio/noto-naskh-arabic-arabic-700-normal.woff2', licence: 'OFL-1.1', licenceSourceUrl: 'https://example.test', version: '5.1.0' },
];

const PROJECT = '11111111-1111-4111-8111-111111111111';

function idFactory() {
  let counter = 0;
  return () => `33333333-3333-4333-8333-${String((counter += 1)).padStart(12, '0')}`;
}

function layersOf(document: StudioDesignDocument): Record<string, unknown>[] {
  return Array.isArray(document.layers) ? (document.layers as Record<string, unknown>[]) : [];
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function pngBytes(width: number, height: number): Uint8Array {
  const head = new Uint8Array(33);
  head.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  head.set([0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52], 8);
  const view = new DataView(head.buffer);
  view.setUint32(16, width);
  view.setUint32(20, height);
  head.set([8, 6, 0, 0, 0], 24);
  return head;
}

const CASES = corpus.cases;
const mode1 = CASES.filter((item) => item.group === 'mode1');
const mode2 = CASES.filter((item) => item.group === 'mode2');
const mode3 = CASES.filter((item) => item.group === 'mode3');
const mode3Diff = CASES.filter((item) => item.group === 'mode3-diff');
const mode4 = CASES.filter((item) => item.group === 'mode4');
const mode5 = CASES.filter((item) => item.group === 'mode5');
const renderer = CASES.filter((item) => item.group === 'renderer');
const adverse = CASES.filter((item) => item.group === 'adverse');

describe('Studio QA corpus v1 structure', () => {
  it('holds at least 24 automated cases across all groups, and lists pending cases honestly', () => {
    expect(corpus.version).toBe(1);
    expect(CASES.length).toBeGreaterThanOrEqual(24);
    expect(mode1.length).toBeGreaterThanOrEqual(5);
    expect(mode2.length).toBeGreaterThanOrEqual(1);
    expect(mode3.length + mode3Diff.length).toBeGreaterThanOrEqual(6);
    expect(mode4.length).toBeGreaterThanOrEqual(4);
    expect(mode5.length).toBeGreaterThanOrEqual(3);
    expect(renderer.length).toBeGreaterThanOrEqual(5);
    expect(adverse.length).toBeGreaterThanOrEqual(6);
    expect(corpus.pending.length).toBeGreaterThan(0);
    for (const item of corpus.pending) {
      expect(item.reason.length).toBeGreaterThan(10);
    }
  });
});

describe('Studio QA corpus — Mode 1 (create from text)', () => {
  for (const item of mode1) {
    it(`${item.id} ${item.title}`, () => {
      const complete = parseMode1Interpretation(JSON.stringify(item.complete), { title: 'fallback', designType: 'flyer' });
      expect(complete.ok).toBe(true);
      if (!complete.ok) return;
      expect(complete.value.missingCritical).toEqual([]);
      const document = planMode1Document(complete.value, {
        projectId: PROJECT,
        title: complete.value.title,
        fonts: FONTS,
        newId: idFactory(),
      });
      expect(validateDesignDocument(document)).toMatchObject({ ok: true });
      expect(layersOf(document).length).toBeGreaterThanOrEqual(Number(corpus.thresholds.mode1MinLayers));
      const texts = layersOf(document).filter((layer) => layer.type === 'text').map((layer) => String(layer.text ?? ''));
      for (const expected of item.expectText as string[]) {
        expect(texts).toContain(expected);
      }
      const report = qualityCheckDesign(document, complete.value, FONTS);
      expect(report.aiAssisted).toBe(true);
      expect(report.passed).toBe(true);
      expect(report.unresolvedWarnings.length).toBeGreaterThan(0);

      const incomplete = parseMode1Interpretation(JSON.stringify(item.incomplete), { title: 'fallback', designType: 'flyer' });
      expect(incomplete.ok).toBe(true);
      if (!incomplete.ok) return;
      expect(incomplete.value.missingCritical.length).toBeGreaterThan(0);
      expect(incomplete.value.missingCritical[0]?.question.length).toBeGreaterThan(5);
    });
  }
});

describe('Studio QA corpus — Mode 2 (analysis, no edit)', () => {
  for (const item of mode2) {
    it(`${item.id} ${item.title}`, () => {
      const result = parseStudioReport(JSON.stringify(item.modelOutput), 'analysis', {
        title: 'Flyer',
        imageSupplied: true,
      });
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      const expectSpec = item.expect as { kind: string; minSections: number };
      expect(result.value.kind).toBe(expectSpec.kind);
      expect(result.value.sections.length).toBeGreaterThanOrEqual(expectSpec.minSections);
      expect(result.value.edited).toBe(false);
      expect(result.value.aiAssisted).toBe(true);
      expect(result.value.limits.some((limit) => limit.includes('not changed'))).toBe(true);
      expect(result.value.priorities.length).toBeGreaterThan(0);
    });
  }
});

describe('Studio QA corpus — Mode 3 (precision editing and protected regions)', () => {
  for (const item of mode3) {
    it(`${item.id} ${item.title}`, () => {
      const base = clone(corpus.fixtures[String(item.fixture)]) as StudioDesignDocument;
      const plan = parseMode3Plan(JSON.stringify(item.plan), { fonts: FONTS });
      expect(plan.ok).toBe(true);
      if (!plan.ok) return;
      const result = applyMode3Edit({ document: base, plan: plan.value, regions: [], fonts: FONTS });
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      const expectSpec = item.expect as {
        applied: number;
        protectedTargets: number;
        diffFlags: number;
        changedText?: { layerId: string; text: string };
        changedField?: { layerId: string; field: string; value: unknown };
        preservedLayer?: string;
        optionalSuggestionFor?: string;
      };
      expect(result.value.applied).toHaveLength(expectSpec.applied);
      expect(result.value.protectedTargets).toHaveLength(expectSpec.protectedTargets);
      expect(result.value.diffFlags).toHaveLength(expectSpec.diffFlags);
      expect(validateDesignDocument(result.value.document)).toMatchObject({ ok: true });
      const baseLayers = layersOf(base);
      const afterLayers = layersOf(result.value.document);
      if (expectSpec.changedText) {
        expect(afterLayers.find((layer) => layer.id === expectSpec.changedText?.layerId)?.text).toBe(
          expectSpec.changedText.text,
        );
      }
      if (expectSpec.changedField) {
        const layer = afterLayers.find((entry) => entry.id === expectSpec.changedField?.layerId);
        expect(layer?.[expectSpec.changedField.field]).toBe(expectSpec.changedField.value);
      }
      if (expectSpec.preservedLayer) {
        expect(afterLayers.find((layer) => layer.id === expectSpec.preservedLayer)).toEqual(
          baseLayers.find((layer) => layer.id === expectSpec.preservedLayer),
        );
      }
      if (expectSpec.optionalSuggestionFor) {
        expect(result.value.optionalSuggestions.some((entry) => entry.elementId === expectSpec.optionalSuggestionFor)).toBe(
          true,
        );
      }
      for (const layer of baseLayers) {
        if (layer.protection !== 'protected') continue;
        expect(afterLayers.find((entry) => entry.id === layer.id)).toEqual(layer);
      }
    });
  }

  for (const item of mode3Diff) {
    it(`${item.id} ${item.title}`, () => {
      const base = clone(corpus.fixtures[String(item.fixture)]) as StudioDesignDocument;
      const after = clone(base);
      const mutate = item.mutate as { layerId: string; field: string; value: unknown };
      const changed = layersOf(after).map((layer) =>
        layer.id === mutate.layerId ? { ...layer, [mutate.field]: mutate.value } : layer,
      );
      const result = validateDesignDocument({ ...after, layers: changed });
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      const flags = detectMode3DiffFlags(base, result.value, {
        authorizedLayerIds: item.authorizedLayerIds as string[],
        confirmedLayerIds: [],
      });
      expect(flags.length).toBeGreaterThanOrEqual(Number(item.expectFlagsMin));
      expect(flags.some((flag) => flag.kind === 'protected_changed')).toBe(true);
    });
  }
});

describe('Studio QA corpus — Mode 4 (role-tagged references)', () => {
  for (const item of mode4) {
    it(`${item.id} ${item.title}`, () => {
      const role = String(item.role) as StudioReferenceRole;
      const baseInterpretation: Mode4Interpretation = {
        title: 'Open day flyer',
        designType: 'event_flyer',
        purpose: 'Open day',
        audience: 'Families',
        style: 'clean modern',
        orientation: 'portrait',
        palette: ['#1D2939', '#F79009', '#FFFFFF'],
        text: [
          { role: 'organisation', label: 'Organisation', value: 'Nur Centre' },
          { role: 'headline', label: 'Headline', value: 'Open Day 2027' },
          { role: 'detail', label: 'Detail', value: 'Saturday 10 April, 10 am' },
          { role: 'contact', label: 'Contact', value: 'hello@example.test' },
        ],
        missingCritical: [],
        roles: [role],
        signals: { [role]: item.signal },
      };
      const plainInterpretation: Mode4Interpretation = { ...baseInterpretation, roles: [], signals: {} };
      const plain = planMode4Document(plainInterpretation, {
        projectId: PROJECT,
        title: 'Open day flyer',
        fonts: FONTS,
        newId: idFactory(),
      });
      const styled = planMode4Document(baseInterpretation, {
        projectId: PROJECT,
        title: 'Open day flyer',
        fonts: FONTS,
        newId: idFactory(),
      });
      expect(validateDesignDocument(plain)).toMatchObject({ ok: true });
      expect(validateDesignDocument(styled)).toMatchObject({ ok: true });
      const plainLayers = layersOf(plain);
      const styledLayers = layersOf(styled);
      expect(styledLayers.map((layer) => layer.id)).toEqual(plainLayers.map((layer) => layer.id));

      if (role === 'colour') {
        expect(styled.palette).not.toEqual(plain.palette);
        const shape = (layer: Record<string, unknown>) => [
          layer.type,
          layer.name,
          layer.x,
          layer.y,
          layer.width,
          layer.height,
          layer.fontId,
          layer.align,
          layer.text,
        ];
        expect(styledLayers.map(shape)).toEqual(plainLayers.map(shape));
      } else if (role === 'layout') {
        expect(styled.palette).toEqual(plain.palette);
        for (let index = 0; index < styledLayers.length; index += 1) {
          const a = styledLayers[index] as Record<string, unknown>;
          const b = plainLayers[index] as Record<string, unknown>;
          expect(a.type).toBe(b.type);
          if (a.type !== 'text') {
            expect([a.x, a.y, a.width, a.height]).toEqual([b.x, b.y, b.width, b.height]);
          } else {
            expect(a.text).toBe(b.text);
            expect(a.fontId).toBe(b.fontId);
          }
        }
        const textChanged = styledLayers.some((layer, index) =>
          layer.type === 'text' &&
          (layer.align !== plainLayers[index]?.align || layer.x !== plainLayers[index]?.x || layer.width !== plainLayers[index]?.width),
        );
        expect(textChanged).toBe(true);
      } else if (role === 'typography') {
        expect(styled.palette).toEqual(plain.palette);
        for (let index = 0; index < styledLayers.length; index += 1) {
          const a = styledLayers[index] as Record<string, unknown>;
          const b = plainLayers[index] as Record<string, unknown>;
          const { fontId: aFont, ...aRest } = a;
          const { fontId: bFont, ...bRest } = b;
          expect(aRest).toEqual(bRest);
          if (a.type === 'text') {
            expect(FONTS.some((font) => font.id === aFont)).toBe(true);
            expect(aFont).toBeTruthy();
            void bFont;
          }
        }
        const fontChanged = styledLayers.some(
          (layer, index) => layer.type === 'text' && layer.fontId !== plainLayers[index]?.fontId,
        );
        expect(fontChanged).toBe(true);
      } else if (role === 'photo') {
        expect(styled).toEqual(plain);
      } else {
        throw new Error(`Unexpected role in corpus: ${role}`);
      }
    });
  }
});

describe('Studio QA corpus — Mode 5 (consultation, no edit)', () => {
  for (const item of mode5) {
    it(`${item.id} ${item.title}`, () => {
      const result = parseStudioReport(JSON.stringify(item.modelOutput), 'consultation', {
        title: 'Consultation',
        imageSupplied: false,
      });
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      const expectSpec = item.expect as { kind: string; minSections: number };
      expect(result.value.kind).toBe(expectSpec.kind);
      expect(result.value.sections.length).toBeGreaterThanOrEqual(expectSpec.minSections);
      expect(result.value.edited).toBe(false);
      expect(result.value.limits.some((limit) => limit.includes('not changed'))).toBe(true);
    });
  }
});

describe('Studio QA corpus — renderer and export text checks', () => {
  for (const item of renderer) {
    it(`${item.id} ${item.title}`, () => {
      if (item.kind === 'quality') {
        const document = item.document as StudioDesignDocument;
        expect(validateDesignDocument(document)).toMatchObject({ ok: true });
        const report = qualityCheckDesign(document, item.interpretation as never, FONTS);
        const expectCheck = item.expectCheck as { id: string; status: string };
        expect(report.checks.find((check) => check.id === expectCheck.id)?.status).toBe(expectCheck.status);
        return;
      }
      if (item.kind === 'warnings') {
        const document = item.document as StudioDesignDocument;
        const rendered = renderDocument(document, { fonts: FONTS });
        expect(rendered.warnings.some((warning) => warning.includes(String(item.expectWarningIncludes)))).toBe(true);
        return;
      }
      if (item.kind === 'stress') {
        const count = Number(item.elementCount);
        const layers = Array.from({ length: count }, (_, index) => {
          const id = `33333333-3333-4333-8333-${String(index + 1).padStart(12, '0')}`;
          if (index % 2 === 0) {
            return {
              id,
              type: 'text',
              name: `Text ${index + 1}`,
              text: `Layer ${index + 1}`,
              x: (index % 20) * 50,
              y: Math.floor(index / 20) * 60,
              width: 240,
              height: 40,
              fontId: 'inter-400',
              fontSize: 18,
              lineHeight: 1.2,
              letterSpacing: 0,
              color: '#FFFFFF',
              align: 'start',
              direction: 'ltr',
              z: index + 1,
              locked: false,
              hidden: false,
              protection: 'editable',
            };
          }
          return {
            id,
            type: 'shape',
            name: `Shape ${index + 1}`,
            shape: 'rect',
            x: (index % 20) * 50,
            y: Math.floor(index / 20) * 60,
            width: 40,
            height: 40,
            fill: '#C9A227',
            stroke: null,
            z: index + 1,
            locked: false,
            hidden: false,
            protection: 'editable',
          };
        });
        const document = {
          schemaVersion: 1,
          title: 'Stress document',
          canvas: { width: 1080, height: 1350, background: '#0B3D2E' },
          direction: 'auto',
          palette: ['#0B3D2E', '#C9A227', '#FFFFFF'],
          layers,
        };
        expect(validateDesignDocument(document)).toMatchObject({ ok: true });
        const rendered = renderDocument(document, { fonts: FONTS });
        expect(rendered.html).toContain('data-sn-studio-doc="1"');
        expect(rendered.html.length).toBeGreaterThan(1000);
        return;
      }
      const document = corpus.fixtures[String(item.fixture)] as StudioDesignDocument;
      expect(validateDesignDocument(document)).toMatchObject({ ok: true });
      const rendered = renderDocument(document, { fonts: FONTS });
      const expectSpec = item.expect as { contains: string[]; warnings: number };
      for (const needle of expectSpec.contains) {
        expect(rendered.html).toContain(needle);
      }
      expect(rendered.warnings).toHaveLength(expectSpec.warnings);
    });
  }
});

describe('Studio QA corpus — adverse cases', () => {
  for (const item of adverse) {
    it(`${item.id} ${item.title}`, () => {
      if (item.kind === 'upload-guard') {
        const file = String(item.file);
        let result: StudioResult<unknown>;
        if (file === 'oversize') {
          const bytes = new Uint8Array(20 * 1024 * 1024 + 1);
          bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
          result = validateAssetUpload({ bytes });
        } else if (file === 'fake-extension') {
          result = validateAssetUpload({ bytes: pngBytes(10, 10), declaredMime: 'image/jpeg' });
        } else if (file === 'svg') {
          const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
          result = validateAssetUpload({ bytes: svg, declaredMime: 'image/svg+xml' });
        } else {
          throw new Error(`Unexpected upload fixture: ${file}`);
        }
        expect(result.ok).toBe(false);
        if (!result.ok) expect(result.code).toBe(String(item.expectCode));
        return;
      }
      if (item.kind === 'db-evidence') {
        const path = join(process.cwd(), String(item.suite));
        expect(existsSync(path)).toBe(true);
        const source = readFileSync(path, 'utf8');
        expect(source).toContain(String(item.marker));
        return;
      }
      throw new Error(`Unexpected adverse kind: ${String(item.kind)}`);
    });
  }
});

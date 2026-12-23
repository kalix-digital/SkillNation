import type { StudioDesignDocument, StudioFont } from '../domain/studio';

/**
 * Canonical Studio renderer, schema v1 (SN-DSS-001 §3, §4, SN-ADR-030).
 *
 * One module turns a validated document into one HTML snippet with inline CSS and SVG for shapes.
 * The browser editor, the print/PDF view and the raster export all render this same markup; no
 * second layout engine exists. Text stays real HTML text, so Arabic shaping and bidi come from the
 * browser using the self-hosted OFL fonts. Scripts, remote URLs, HTML and unsafe CSS are refused.
 */

export const STUDIO_RENDER_CSP =
  "default-src 'none'; img-src data: blob: 'self'; font-src data: 'self'; style-src 'unsafe-inline'";

export type RenderOptions = {
  /** Approved font registry rows from `studio.fonts`. */
  fonts?: StudioFont[];
  /** Signed asset URLs keyed by asset id (5-minute URLs from the server). */
  assetUrls?: Record<string, string>;
  /** Optional source override per font id (for example an inlined data URL for standalone export). */
  fontSources?: Record<string, string>;
  /** Extra document title used only by the standalone page. */
  title?: string;
};

export type RenderResult = { html: string; warnings: string[]; width: number; height: number };

const MAX_GROUP_DEPTH = 3;
const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const GRADIENT = /^linear-gradient\(\s*\d{1,3}deg(?:\s*,\s*#[0-9a-f]{3,8}){2,5}\s*\)$/i;
const SAFE_SHADOW = /^[0-9a-z#.,()%\s-]{1,120}$/i;
const SAFE_FONT_URL = /^(?:\/fonts\/studio\/[a-z0-9./-]+\.woff2|data:font\/woff2;base64,[A-Za-z0-9+/=]+)$/;
const SAFE_ASSET_URL = /^(?:https:\/\/[^\s"'<>()]+|data:image\/[a-z+.-]+;base64,[A-Za-z0-9+/=]+|blob:[^\s"'<>()]+)$/i;
const SVG_PATH = /^[MmLlHhVvCcSsQqTtZz0-9.,\s+-]+$/;

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function num(value: unknown, fallback: number): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeAttr(value: string): string {
  return escapeHtml(value).replace(/`/g, '&#96;');
}

export function safeColour(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (trimmed === 'transparent' || trimmed === 'none') return trimmed;
  if (HEX.test(trimmed) || GRADIENT.test(trimmed)) return trimmed;
  return fallback;
}

function cssUrl(value: string, pattern: RegExp): string | null {
  if (!pattern.test(value)) return null;
  return value.replace(/[)'"\\\s]/g, (char) => encodeURIComponent(char));
}

function fontFaceCss(fonts: StudioFont[], sources: Record<string, string> | undefined): string {
  return fonts
    .map((font) => {
      const source = sources?.[font.id] ?? font.filePath;
      const url = cssUrl(source, SAFE_FONT_URL);
      if (!url) return '';
      const family = font.family.replace(/['"\\<>;{}]/g, '');
      const weight = clamp(Math.round(num(font.weight, 400)), 100, 900);
      const style = font.style === 'italic' ? 'italic' : 'normal';
      return `@font-face{font-family:'${family}';font-weight:${weight};font-style:${style};font-display:swap;src:url('${url}') format('woff2');}`;
    })
    .join('\n');
}

function renderText(layer: Record<string, unknown>, fontsById: Map<string, StudioFont>, warnings: string[]): string {
  const fontId = typeof layer.fontId === 'string' ? layer.fontId : '';
  const font = fontsById.get(fontId);
  if (fontId && !font && fontsById.size > 0) {
    warnings.push(`Text layer "${String(layer.name ?? layer.id)}" uses an unknown font id (${fontId}).`);
  } else if (!fontId) {
    warnings.push(`Text layer "${String(layer.name ?? layer.id)}" has no approved font.`);
  }
  const family = font ? `${font.family}, sans-serif` : 'sans-serif';
  const weight = font ? clamp(Math.round(num(font.weight, 400)), 100, 900) : 400;
  const style = font?.style === 'italic' ? 'italic' : 'normal';
  const fontSize = clamp(Math.round(num(layer.fontSize, 32)), 4, 2000);
  const lineHeight = clamp(num(layer.lineHeight, 1.2), 0.5, 5);
  const letterSpacing = clamp(num(layer.letterSpacing, 0), -50, 200);
  const colour = safeColour(layer.color, '#000000');
  const alignRaw = String(layer.align ?? 'start');
  const align = ['start', 'end', 'center', 'left', 'right'].includes(alignRaw) ? alignRaw : 'start';
  const dirRaw = String(layer.direction ?? 'auto');
  const direction = dirRaw === 'rtl' || dirRaw === 'ltr' ? dirRaw : null;

  const styleParts = [
    'width:100%',
    'height:100%',
    'display:flex',
    'flex-direction:column',
    `justify-content:flex-start`,
    `font-family:${escapeAttr(family)}`,
    `font-weight:${weight}`,
    `font-style:${style}`,
    `font-size:${fontSize}px`,
    `line-height:${lineHeight}`,
    `letter-spacing:${letterSpacing}px`,
    `color:${colour}`,
    `text-align:${align}`,
    direction ? `direction:${direction}` : 'direction:ltr;unicode-bidi:plaintext',
    'white-space:pre-wrap',
    'overflow-wrap:break-word',
    'overflow:hidden',
  ];

  const runs = Array.isArray(layer.runs) ? layer.runs : null;
  let content: string;
  if (runs && runs.length > 0) {
    content = runs
      .map((run) => {
        const item = asRecord(run);
        if (typeof item.text !== 'string') return '';
        const overrides: string[] = [];
        if (typeof item.color === 'string') overrides.push(`color:${safeColour(item.color, colour)}`);
        if (item.fontSize !== undefined) overrides.push(`font-size:${clamp(Math.round(num(item.fontSize, fontSize)), 4, 2000)}px`);
        if (item.fontWeight !== undefined) overrides.push(`font-weight:${clamp(Math.round(num(item.fontWeight, weight)), 100, 900)}`);
        if (item.fontStyle === 'italic') overrides.push('font-style:italic');
        return overrides.length > 0
          ? `<span style="${escapeAttr(overrides.join(';'))}">${escapeHtml(item.text)}</span>`
          : escapeHtml(item.text);
      })
      .join('');
  } else {
    content = escapeHtml(typeof layer.text === 'string' ? layer.text : '');
  }

  const dirAttr = direction ? ` dir="${direction}"` : ' dir="auto"';
  return `<div class="sn-st-text"${dirAttr} style="${escapeAttr(styleParts.join(';'))}">${content}</div>`;
}

function renderShape(layer: Record<string, unknown>, width: number, height: number, warnings: string[]): string {
  const shapeRaw = String(layer.shape ?? 'rect');
  const fill = safeColour(layer.fill, '#000000');
  const hasStroke = typeof layer.stroke === 'string' && layer.stroke !== '';
  const stroke = hasStroke ? safeColour(layer.stroke, '#000000') : 'none';
  const strokeWidth = clamp(num(layer.strokeWidth, 0), 0, 200);
  const radius = clamp(num(layer.radius, 0), 0, 3000);
  const paint = `fill="${escapeAttr(fill)}" stroke="${escapeAttr(stroke)}" stroke-width="${strokeWidth}"`;
  const common = `${paint} vector-effect="non-scaling-stroke"`;

  if (shapeRaw === 'ellipse') {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" aria-hidden="true"><ellipse cx="${width / 2}" cy="${height / 2}" rx="${width / 2}" ry="${height / 2}" ${common}/></svg>`;
  }
  if (shapeRaw === 'line') {
    const lineColour = hasStroke ? stroke : fill;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" aria-hidden="true"><line x1="0" y1="${height / 2}" x2="${width}" y2="${height / 2}" stroke="${escapeAttr(lineColour)}" stroke-width="${Math.max(1, strokeWidth || Math.max(2, Math.round(height / 2)))}"/></svg>`;
  }
  if (shapeRaw === 'polygon') {
    const raw = typeof layer.points === 'string' ? layer.points.trim() : '';
    const points = /^[0-9.,\s-]+$/.test(raw) && raw.length > 0 ? raw : `${width / 2},0 ${width},${height} 0,${height}`;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" aria-hidden="true"><polygon points="${escapeAttr(points)}" ${common}/></svg>`;
  }
  if (shapeRaw === 'path') {
    const raw = typeof layer.path === 'string' ? layer.path.trim() : '';
    if (raw && SVG_PATH.test(raw) && raw.length <= 20_000) {
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" aria-hidden="true"><path d="${escapeAttr(raw)}" ${common}/></svg>`;
    }
    warnings.push(`Shape layer "${String(layer.name ?? layer.id)}" has an unsupported SVG path and was skipped.`);
    return '';
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" aria-hidden="true"><rect x="0" y="0" width="${width}" height="${height}" rx="${Math.min(radius, Math.min(width, height) / 2)}" ${common}/></svg>`;
}

function renderImage(
  layer: Record<string, unknown>,
  width: number,
  height: number,
  assetUrls: Record<string, string>,
  warnings: string[],
): string {
  const assetId = typeof layer.assetId === 'string' ? layer.assetId : '';
  const rawUrl = assetId ? assetUrls[assetId] : undefined;
  const url = rawUrl ? cssUrl(rawUrl, SAFE_ASSET_URL) : null;
  if (!url) {
    warnings.push(`Image layer "${String(layer.name ?? layer.id)}" has no loaded asset and shows a placeholder.`);
    return `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;border:2px dashed rgba(128,128,128,0.6);background:rgba(128,128,128,0.12);color:#666;font-family:sans-serif;font-size:14px;box-sizing:border-box">Image unavailable</div>`;
  }
  const fit = layer.fit === 'contain' ? 'contain' : 'cover';
  return `<img src="${escapeAttr(url)}" alt="" draggable="false" style="display:block;width:100%;height:100%;object-fit:${fit};pointer-events:none"/>`;
}

function layerStyle(layer: Record<string, unknown>, width: number, height: number, zIndex: number): string {
  const x = Math.round(num(layer.x, 0));
  const y = Math.round(num(layer.y, 0));
  const opacity = clamp(num(layer.opacity, 1), 0, 1);
  const radius = clamp(num(layer.radius, 0), 0, 3000);
  const parts = [
    'position:absolute',
    `left:${x}px`,
    `top:${y}px`,
    `width:${width}px`,
    `height:${height}px`,
    `z-index:${zIndex}`,
    `opacity:${opacity}`,
  ];
  if (radius > 0) parts.push(`border-radius:${radius}px`, 'overflow:hidden');
  const shadow = typeof layer.shadow === 'string' && SAFE_SHADOW.test(layer.shadow) ? layer.shadow : null;
  if (shadow) parts.push(`box-shadow:${shadow}`);
  const blur = clamp(num(layer.blur, 0), 0, 100);
  if (blur > 0) parts.push(`filter:blur(${blur}px)`);
  return parts.join(';');
}

function renderLayer(
  layer: Record<string, unknown>,
  context: { fonts: Map<string, StudioFont>; assetUrls: Record<string, string>; warnings: string[]; canvasWidth: number; canvasHeight: number },
  zIndex: number,
  depth: number,
): string {
  if (layer.hidden === true) return '';
  const type = String(layer.type ?? '');
  const canvasWidth = context.canvasWidth;
  const canvasHeight = context.canvasHeight;

  if (type === 'background') {
    const fill = safeColour(layer.fill ?? layer.color, safeColour(layer.background, '#FFFFFF'));
    const children = renderChildren(layer, context, depth);
    return `<div class="sn-st-layer sn-st-background" data-layer-id="${escapeAttr(String(layer.id ?? ''))}" style="position:absolute;left:0;top:0;width:${canvasWidth}px;height:${canvasHeight}px;z-index:${zIndex};background:${fill}">${children}</div>`;
  }

  const width = Math.max(1, Math.round(num(layer.width, 200)));
  const height = Math.max(1, Math.round(num(layer.height, 80)));
  let inner = '';
  if (type === 'text') {
    inner = renderText(layer, context.fonts, context.warnings);
  } else if (type === 'shape') {
    inner = renderShape(layer, width, height, context.warnings);
  } else if (type === 'image') {
    inner = renderImage(layer, width, height, context.assetUrls, context.warnings);
  } else if (type === 'group') {
    inner = renderChildren(layer, context, depth);
  } else {
    context.warnings.push(`Layer "${String(layer.name ?? layer.id)}" has an unsupported type and was skipped.`);
    return '';
  }
  const style = layerStyle(layer, width, height, zIndex);
  return `<div class="sn-st-layer sn-st-${escapeAttr(type)}" data-layer-id="${escapeAttr(String(layer.id ?? ''))}" data-layer-type="${escapeAttr(type)}" style="${escapeAttr(style)}">${inner}</div>`;
}

function renderChildren(
  layer: Record<string, unknown>,
  context: { fonts: Map<string, StudioFont>; assetUrls: Record<string, string>; warnings: string[]; canvasWidth: number; canvasHeight: number },
  depth: number,
): string {
  const childrenRaw = Array.isArray(layer.children) ? layer.children : [];
  if (childrenRaw.length === 0) return '';
  if (depth >= MAX_GROUP_DEPTH) {
    context.warnings.push(`Group "${String(layer.name ?? layer.id)}" exceeds the maximum nesting depth of ${MAX_GROUP_DEPTH}.`);
    return '';
  }
  const children = childrenRaw.filter(
    (item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object' && !Array.isArray(item),
  );
  const sorted = children
    .map((child, index) => ({ child, index }))
    .sort((a, b) => num(a.child.z, 0) - num(b.child.z, 0) || a.index - b.index);
  return sorted.map(({ child }, index) => renderLayer(child, context, index + 1, depth + 1)).join('');
}

/**
 * Renders the document to one HTML snippet: a scoped `<style>` (font faces and base rules) plus the
 * absolutely positioned canvas. Unknown fonts and missing images produce warnings, never silent
 * fallback. The snippet contains no scripts and no remote URLs except signed asset images.
 */
export function renderDocument(document: StudioDesignDocument, options: RenderOptions = {}): RenderResult {
  const warnings: string[] = [];
  const canvasRaw = asRecord(document.canvas);
  const width = clamp(Math.round(num(canvasRaw.width, 1080)), 64, 6000);
  const height = clamp(Math.round(num(canvasRaw.height, 1080)), 64, 6000);
  const background = safeColour(canvasRaw.background, '#FFFFFF');
  const fonts = options.fonts ?? [];
  const fontsById = new Map(fonts.map((font) => [font.id, font]));
  const assetUrls = options.assetUrls ?? {};

  const layersRaw = Array.isArray(document.layers) ? document.layers : [];
  const layers = layersRaw
    .map((item, index) => ({ layer: asRecord(item), index }))
    .filter(({ layer }) => typeof layer.id === 'string' && typeof layer.type === 'string')
    .sort((a, b) => num(a.layer.z, 0) - num(b.layer.z, 0) || a.index - b.index);

  const context = { fonts: fontsById, assetUrls, warnings, canvasWidth: width, canvasHeight: height };
  const inner = layers.map(({ layer }, index) => renderLayer(layer, context, index + 1, 0)).join('');

  const style = [
    fontFaceCss(fonts, options.fontSources),
    '.sn-st-doc,.sn-st-doc *{box-sizing:border-box;}',
    '.sn-st-doc{position:relative;overflow:hidden;isolation:isolate;}',
    '.sn-st-layer{box-sizing:border-box;}',
    '.sn-st-layer img{user-select:none;}',
  ]
    .filter(Boolean)
    .join('\n');

  const html =
    `<style data-sn-studio="1">${style}</style>` +
    `<div class="sn-st-doc" data-sn-studio-doc="1" style="width:${width}px;height:${height}px;background:${background}">${inner}</div>`;

  return { html, warnings, width, height };
}

/**
 * Wraps the snippet in a standalone page with the fixed CSP, used for print/PDF and by the worker.
 * `print` sets the @page size to the canvas in points (px × 0.75) with no margin.
 */
export function renderDocumentPage(
  document: StudioDesignDocument,
  options: RenderOptions & { print?: boolean } = {},
): RenderResult {
  const result = renderDocument(document, options);
  const title = escapeHtml(options.title ?? 'SkillNation Design Studio');
  const pageCss = options.print
    ? `@page{size:${(result.width * 0.75).toFixed(2)}pt ${(result.height * 0.75).toFixed(2)}pt;margin:0;}`
    : '';
  const html = `<!doctype html><html lang="en" dir="ltr"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${STUDIO_RENDER_CSP}"><title>${title}</title><style>html,body{margin:0;padding:0;background:#ffffff;}${pageCss}</style></head><body>${result.html}</body></html>`;
  return { ...result, html };
}

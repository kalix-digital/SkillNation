import type { StudioDesignDocument, StudioResult } from '../domain/studio';

/**
 * Design document validation, schema version 1 (SN-DSS-001 §3, SN-FS-STU-001 F03, SN-TEST-292).
 *
 * The same rules are enforced by `studio.validate_document` in the database; this validator runs
 * first so the API can answer 422 with a plain message before any write. Unknown fields, scripts,
 * remote URLs and out-of-range values are refused.
 */

export const DESIGN_SCHEMA_VERSION = 1;
export const MAX_DOCUMENT_BYTES = 2 * 1024 * 1024;
export const MAX_LAYERS = 300;
export const MAX_TEXT_CHARS = 20_000;
export const MIN_CANVAS = 64;
export const MAX_CANVAS = 6000;

const TOP_LEVEL_KEYS = new Set([
  'schemaVersion',
  'id',
  'title',
  'designType',
  'canvas',
  'direction',
  'palette',
  'layers',
]);

const CANVAS_KEYS = new Set(['width', 'height', 'background', 'bleed']);

const LAYER_KEYS = new Set([
  'id',
  'type',
  'name',
  'assetId',
  'x',
  'y',
  'width',
  'height',
  'fit',
  'crop',
  'opacity',
  'radius',
  'z',
  'locked',
  'hidden',
  'protection',
  'text',
  'fontId',
  'fontSize',
  'lineHeight',
  'letterSpacing',
  'color',
  'align',
  'direction',
  'shape',
  'fill',
  'stroke',
  'strokeWidth',
  'shadow',
  'blur',
  'path',
  'points',
  'children',
  'rotation',
  'runs',
]);

const LAYER_TYPES = new Set(['text', 'image', 'shape', 'group', 'background']);
const PROTECTION_CLASSES = new Set(['editable', 'protected', 'optional']);
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HEX_COLOUR = /^#[0-9a-f]{3}([0-9a-f]{3})?([0-9a-f]{2})?$/i;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function refuse(message: string): StudioResult<StudioDesignDocument> {
  return { ok: false, code: 'validation_failed', message };
}

export function validateDesignDocument(input: unknown): StudioResult<StudioDesignDocument> {
  if (!isPlainObject(input)) {
    return refuse('The design document must be a JSON object.');
  }
  let serialised: string;
  try {
    serialised = JSON.stringify(input);
  } catch {
    return refuse('The design document is not valid JSON.');
  }
  if (new TextEncoder().encode(serialised).length > MAX_DOCUMENT_BYTES) {
    return refuse('The design document exceeds 2 MB.');
  }

  for (const key of Object.keys(input)) {
    if (!TOP_LEVEL_KEYS.has(key)) return refuse(`Unknown document field: ${key}`);
  }
  if (typeof input.schemaVersion !== 'number' || input.schemaVersion !== DESIGN_SCHEMA_VERSION) {
    return refuse('schemaVersion must be 1.');
  }
  if (input.title !== undefined) {
    if (typeof input.title !== 'string' || input.title.length > 200) {
      return refuse('title must be a string of at most 200 characters.');
    }
  }
  if (input.direction !== undefined && !['auto', 'ltr', 'rtl'].includes(String(input.direction))) {
    return refuse('direction must be auto, ltr or rtl.');
  }
  if (input.palette !== undefined) {
    if (!Array.isArray(input.palette)) return refuse('palette must be an array.');
    if (input.palette.length > 24) return refuse('palette may hold at most 24 colours.');
  }

  const canvas = input.canvas;
  if (!isPlainObject(canvas)) return refuse('canvas is required.');
  for (const key of Object.keys(canvas)) {
    if (!CANVAS_KEYS.has(key)) return refuse(`Unknown canvas field: ${key}`);
  }
  const width = canvas.width;
  const height = canvas.height;
  if (
    typeof width !== 'number' ||
    typeof height !== 'number' ||
    !Number.isInteger(width) ||
    !Number.isInteger(height)
  ) {
    return refuse('Canvas width and height must be integer pixels.');
  }
  if (width < MIN_CANVAS || width > MAX_CANVAS || height < MIN_CANVAS || height > MAX_CANVAS) {
    return refuse('Canvas width and height must be 64 to 6000 pixels.');
  }
  if (canvas.background !== undefined) {
    if (typeof canvas.background !== 'string' || !HEX_COLOUR.test(canvas.background)) {
      return refuse('Canvas background must be a hex colour.');
    }
  }

  if (!Array.isArray(input.layers)) return refuse('layers must be an array.');
  if (input.layers.length > MAX_LAYERS) {
    return refuse('A design may hold at most 300 layers.');
  }

  let textTotal = 0;
  for (const layer of input.layers) {
    if (!isPlainObject(layer)) return refuse('Every layer must be an object.');
    for (const key of Object.keys(layer)) {
      if (!LAYER_KEYS.has(key)) return refuse(`Unknown layer field: ${key}`);
    }
    const type = layer.type;
    if (typeof type !== 'string' || !LAYER_TYPES.has(type)) {
      return refuse('Layer type must be text, image, shape, group or background.');
    }
    if (typeof layer.id !== 'string' || !UUID_PATTERN.test(layer.id)) {
      return refuse('Every layer needs a UUID id.');
    }
    if (typeof layer.protection !== 'string' || !PROTECTION_CLASSES.has(layer.protection)) {
      return refuse('Every layer needs protection editable, protected or optional.');
    }
    if (type === 'text') {
      if (typeof layer.text !== 'string') return refuse('A text layer needs a text string.');
      textTotal += layer.text.length;
    }
    if (type === 'image') {
      if (typeof layer.assetId !== 'string' || !UUID_PATTERN.test(layer.assetId)) {
        return refuse('An image layer needs an assetId UUID.');
      }
    }
  }
  if (textTotal > MAX_TEXT_CHARS) {
    return refuse('Total text in a design may be at most 20,000 characters.');
  }

  if (/<\s*script|javascript:/i.test(serialised)) {
    return refuse('Scripts and HTML are not allowed in a design document.');
  }
  if (/"(url|src|href)"\s*:/i.test(serialised)) {
    return refuse('Remote URLs are not allowed in a design document.');
  }
  return { ok: true, value: input as StudioDesignDocument };
}

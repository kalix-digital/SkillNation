import type { StudioDesignDocument } from '../domain/studio';

/**
 * Document editing rules for the P16-3 canvas (SN-FS-STU-001 F03–F05, SN-DSS-001 §3, §4).
 *
 * Pure functions over the schema v1 document: layer geometry, stacking, add/update/delete, and a
 * document-state history for undo/redo (document states, never screenshots). The editor calls
 * these and then saves the result through the validated version API.
 */

export type StudioCanvas = { width: number; height: number; background: string; bleed: number };
export type StudioLayer = Record<string, unknown> & { id: string; type: string };

export const DEFAULT_CANVAS: StudioCanvas = { width: 1080, height: 1080, background: '#FFFFFF', bleed: 0 };

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function numberOr(value: unknown, fallback: number): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function stringOr(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim() !== '' ? value : fallback;
}

export function getCanvas(document: StudioDesignDocument): StudioCanvas {
  const canvas = asRecord(document.canvas);
  return {
    width: Math.round(numberOr(canvas.width, DEFAULT_CANVAS.width)),
    height: Math.round(numberOr(canvas.height, DEFAULT_CANVAS.height)),
    background: stringOr(canvas.background, DEFAULT_CANVAS.background),
    bleed: Math.round(numberOr(canvas.bleed, 0)),
  };
}

export function getLayers(document: StudioDesignDocument): StudioLayer[] {
  if (!Array.isArray(document.layers)) return [];
  return document.layers
    .filter((item): item is StudioLayer => Boolean(item) && typeof item === 'object' && !Array.isArray(item))
    .filter((item) => typeof item.id === 'string' && typeof item.type === 'string');
}

export function withLayers(document: StudioDesignDocument, layers: StudioLayer[]): StudioDesignDocument {
  return { ...document, layers: layers as unknown[] };
}

export function layerBounds(layer: StudioLayer): { x: number; y: number; width: number; height: number; z: number } {
  return {
    x: Math.round(numberOr(layer.x, 0)),
    y: Math.round(numberOr(layer.y, 0)),
    width: Math.max(1, Math.round(numberOr(layer.width, 200))),
    height: Math.max(1, Math.round(numberOr(layer.height, 80))),
    z: numberOr(layer.z, 0),
  };
}

/** Locked and protected layers are read-only in the editor (SN-FS-STU-001 §5, SN-DSS-001 §4). */
export function isLayerEditable(layer: StudioLayer): boolean {
  return layer.locked !== true && layer.protection !== 'protected';
}

/**
 * Server-side guard for manual version saves: a layer that was locked in the previous version
 * cannot change in the next one. The only permitted change is unlocking it (`locked: false`).
 * Returns the id of the first offending layer, or null.
 */
export function lockedLayerChanges(
  previous: StudioDesignDocument | null,
  next: StudioDesignDocument,
): string | null {
  if (!previous) return null;
  const nextById = new Map(getLayers(next).map((layer) => [layer.id, layer]));
  for (const layer of getLayers(previous)) {
    if (layer.locked !== true) continue;
    const updated = nextById.get(layer.id);
    if (!updated) return layer.id;
    const keys = new Set([...Object.keys(layer), ...Object.keys(updated)]);
    keys.delete('locked');
    for (const key of keys) {
      if (JSON.stringify(layer[key]) !== JSON.stringify(updated[key])) return layer.id;
    }
  }
  return null;
}

/** A blank document with one editable headline so a new project can save a valid version 1. */
export function createStarterDocument(
  input: { id: string; title: string; designType?: string | null; width?: number; height?: number; background?: string },
  newId: () => string,
): StudioDesignDocument {
  const width = Math.min(6000, Math.max(64, Math.round(input.width ?? 1080)));
  const height = Math.min(6000, Math.max(64, Math.round(input.height ?? 1350)));
  const document: StudioDesignDocument = {
    schemaVersion: 1,
    id: input.id,
    title: input.title.slice(0, 200),
    canvas: { width, height, background: input.background ?? '#0B3D2E', bleed: 0 },
    direction: 'auto',
    palette: ['#0B3D2E', '#C9A227', '#FFFFFF'],
    layers: [
      {
        id: newId(),
        type: 'text',
        name: 'Headline',
        text: 'Your headline',
        x: Math.round(width * 0.08),
        y: Math.round(height * 0.4),
        width: Math.round(width * 0.84),
        height: Math.round(height * 0.2),
        fontId: 'inter-700',
        fontSize: Math.max(24, Math.round(width / 14)),
        lineHeight: 1.2,
        letterSpacing: 0,
        color: '#FFFFFF',
        align: 'start',
        direction: 'auto',
        z: 1,
        locked: false,
        hidden: false,
        protection: 'editable',
      },
    ],
  };
  if (input.designType) document.designType = input.designType;
  return document;
}

function nextZ(layers: StudioLayer[]): number {
  return layers.reduce((max, layer) => Math.max(max, numberOr(layer.z, 0)), 0) + 1;
}

function addLayer(document: StudioDesignDocument, layer: StudioLayer): StudioDesignDocument {
  const layers = getLayers(document);
  return withLayers(document, [...layers, { ...layer, z: nextZ(layers) }]);
}

function baseLayer(input: { id: string; type: string; name: string; x: number; y: number; width: number; height: number }): StudioLayer {
  return {
    id: input.id,
    type: input.type,
    name: input.name,
    x: input.x,
    y: input.y,
    width: input.width,
    height: input.height,
    opacity: 1,
    radius: 0,
    locked: false,
    hidden: false,
    protection: 'editable',
  };
}

export function addTextLayer(document: StudioDesignDocument, newId: () => string): StudioDesignDocument {
  const canvas = getCanvas(document);
  const layer = baseLayer({
    id: newId(),
    type: 'text',
    name: 'Text',
    x: Math.round(canvas.width * 0.1),
    y: Math.round(canvas.height * 0.45),
    width: Math.round(canvas.width * 0.8),
    height: Math.round(canvas.height * 0.12),
  });
  return addLayer(document, {
    ...layer,
    text: 'New text',
    fontId: 'inter-600',
    fontSize: Math.max(20, Math.round(canvas.width / 18)),
    lineHeight: 1.2,
    letterSpacing: 0,
    color: '#111111',
    align: 'start',
    direction: 'auto',
  });
}

export function addShapeLayer(
  document: StudioDesignDocument,
  newId: () => string,
  shape: 'rect' | 'ellipse' | 'line' = 'rect',
): StudioDesignDocument {
  const canvas = getCanvas(document);
  const height = shape === 'line' ? 8 : Math.round(canvas.height * 0.16);
  const layer = baseLayer({
    id: newId(),
    type: 'shape',
    name: shape === 'rect' ? 'Rectangle' : shape === 'ellipse' ? 'Ellipse' : 'Line',
    x: Math.round(canvas.width * 0.1),
    y: Math.round(canvas.height * 0.2),
    width: Math.round(canvas.width * 0.3),
    height,
  });
  return addLayer(document, {
    ...layer,
    shape,
    fill: '#C9A227',
    stroke: null,
    strokeWidth: 0,
    radius: 0,
  });
}

export function addImageLayer(
  document: StudioDesignDocument,
  assetId: string,
  newId: () => string,
): StudioDesignDocument {
  const canvas = getCanvas(document);
  const layer = baseLayer({
    id: newId(),
    type: 'image',
    name: 'Image',
    x: 0,
    y: 0,
    width: canvas.width,
    height: Math.round(canvas.height * 0.6),
  });
  return addLayer(document, { ...layer, assetId, fit: 'cover', crop: null });
}

export function updateLayer(
  document: StudioDesignDocument,
  layerId: string,
  patch: Record<string, unknown>,
): StudioDesignDocument {
  const layers = getLayers(document).map((layer) => (layer.id === layerId ? { ...layer, ...patch } : layer));
  return withLayers(document, layers);
}

export function deleteLayer(document: StudioDesignDocument, layerId: string): StudioDesignDocument {
  return withLayers(
    document,
    getLayers(document).filter((layer) => layer.id !== layerId),
  );
}

export function duplicateLayer(
  document: StudioDesignDocument,
  layerId: string,
  newId: () => string,
): StudioDesignDocument {
  const layers = getLayers(document);
  const source = layers.find((layer) => layer.id === layerId);
  if (!source) return document;
  const bounds = layerBounds(source);
  return addLayer(document, {
    ...source,
    id: newId(),
    name: `${stringOr(source.name, 'Layer')} copy`,
    x: bounds.x + 24,
    y: bounds.y + 24,
  });
}

export function moveLayer(document: StudioDesignDocument, layerId: string, dx: number, dy: number): StudioDesignDocument {
  const layers = getLayers(document).map((layer) => {
    if (layer.id !== layerId) return layer;
    const bounds = layerBounds(layer);
    return { ...layer, x: Math.round(bounds.x + dx), y: Math.round(bounds.y + dy) };
  });
  return withLayers(document, layers);
}

export function resizeLayer(
  document: StudioDesignDocument,
  layerId: string,
  width: number,
  height: number,
): StudioDesignDocument {
  const layers = getLayers(document).map((layer) =>
    layer.id === layerId
      ? { ...layer, width: Math.max(1, Math.round(width)), height: Math.max(1, Math.round(height)) }
      : layer,
  );
  return withLayers(document, layers);
}

export type ReorderDirection = 'up' | 'down' | 'front' | 'back';

/** Reorders the stacking order and rewrites z to 1..n; the layer array stays sorted by z. */
export function reorderLayer(
  document: StudioDesignDocument,
  layerId: string,
  direction: ReorderDirection,
): StudioDesignDocument {
  const sorted = [...getLayers(document)].sort((a, b) => numberOr(a.z, 0) - numberOr(b.z, 0));
  const index = sorted.findIndex((layer) => layer.id === layerId);
  if (index < 0) return document;
  const target =
    direction === 'up'
      ? Math.min(sorted.length - 1, index + 1)
      : direction === 'down'
        ? Math.max(0, index - 1)
        : direction === 'front'
          ? sorted.length - 1
          : 0;
  if (target === index) return document;
  const [item] = sorted.splice(index, 1);
  if (!item) return document;
  sorted.splice(target, 0, item);
  return withLayers(
    document,
    sorted.map((layer, position) => ({ ...layer, z: position + 1 })),
  );
}

/** Normalises layer stacking so the array order matches z 1..n after adding or deleting. */
export function normaliseLayerOrder(document: StudioDesignDocument): StudioDesignDocument {
  const sorted = [...getLayers(document)].sort((a, b) => numberOr(a.z, 0) - numberOr(b.z, 0));
  return withLayers(
    document,
    sorted.map((layer, position) => ({ ...layer, z: position + 1 })),
  );
}

/** In-memory undo/redo over complete document states (no screenshots). */
export class DocumentHistory {
  private past: StudioDesignDocument[] = [];
  private future: StudioDesignDocument[] = [];
  private current: StudioDesignDocument;
  private limit: number;

  constructor(initial: StudioDesignDocument, limit = 50) {
    this.current = initial;
    this.limit = limit;
  }

  get present(): StudioDesignDocument {
    return this.current;
  }

  get canUndo(): boolean {
    return this.past.length > 0;
  }

  get canRedo(): boolean {
    return this.future.length > 0;
  }

  /** Records a new state. Identical states are ignored so undo does not step through no-ops. */
  commit(next: StudioDesignDocument): void {
    if (JSON.stringify(next) === JSON.stringify(this.current)) return;
    this.past.push(this.current);
    if (this.past.length > this.limit) this.past.shift();
    this.current = next;
    this.future = [];
  }

  undo(): StudioDesignDocument {
    const previous = this.past.pop();
    if (!previous) return this.current;
    this.future.push(this.current);
    this.current = previous;
    return this.current;
  }

  redo(): StudioDesignDocument {
    const next = this.future.pop();
    if (!next) return this.current;
    this.past.push(this.current);
    this.current = next;
    return this.current;
  }

  /** Replaces the state without adding an undo step (for example after restore or save reload). */
  reset(next: StudioDesignDocument): void {
    this.current = next;
    this.past = [];
    this.future = [];
  }
}

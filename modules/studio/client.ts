/**
 * Client-safe Studio exports for the browser editor and export helpers.
 * Nothing here touches Node APIs, the database or the storage adapter.
 */

export {
  DocumentHistory,
  addImageLayer,
  addShapeLayer,
  addTextLayer,
  createStarterDocument,
  deleteLayer,
  duplicateLayer,
  getCanvas,
  getLayers,
  isLayerEditable,
  layerBounds,
  lockedLayerChanges,
  moveLayer,
  normaliseLayerOrder,
  reorderLayer,
  resizeLayer,
  updateLayer,
  withLayers,
} from './application/editing';
export type { ReorderDirection, StudioCanvas, StudioLayer } from './application/editing';
export { STUDIO_RENDER_CSP, renderDocument, renderDocumentPage, safeColour } from './render/render-document';
export type { RenderOptions, RenderResult } from './render/render-document';
export type { StudioAsset, StudioDesignDocument, StudioFont } from './domain/studio';

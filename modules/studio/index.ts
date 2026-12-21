export {
  createStudioProject,
  decodeStudioCursor,
  deleteStudioProject,
  encodeStudioCursor,
  getStudioProject,
  getStudioVersion,
  listStudioAssets,
  listStudioFonts,
  signedStudioAssetUrls,
  listStudioProjects,
  listStudioTemplates,
  listStudioVersions,
  renameStudioProject,
  restoreStudioVersion,
  saveStudioVersion,
  uploadStudioAsset,
} from './application/projects';
export {
  MAX_DOCUMENT_BYTES,
  MAX_LAYERS,
  MAX_TEXT_CHARS,
  validateDesignDocument,
} from './application/document';
export {
  MAX_UPLOAD_BYTES,
  detectImageMime,
  readImageDimensions,
  stripImageMetadata,
  validateAssetUpload,
} from './application/assets';
export type { ValidatedUpload } from './application/assets';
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
export type {
  StudioAsset,
  StudioDesignDocument,
  StudioFont,
  StudioMode,
  StudioPricingRow,
  StudioProject,
  StudioProjectSummary,
  StudioResult,
  StudioTemplate,
  StudioVersion,
  StudioVersionMeta,
} from './domain/studio';
export { STUDIO_MODES } from './domain/studio';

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
  MODE1_MAX_BRIEF,
  MODE1_MIN_BRIEF,
  STUDIO_MODE1_SYSTEM_PROMPT,
  cancelStudioJob,
  contrastRatio,
  generateStudioDesign,
  getStudioJob,
  parseMode1Interpretation,
  planMode1Document,
  qualityCheckDesign,
  relativeLuminance,
} from './application/generate';
export type {
  Mode1GenerationValue,
  Mode1Interpretation,
  Mode1Orientation,
  Mode1Question,
  Mode1TextField,
  Mode1TextRole,
} from './application/generate';
export {
  MODE2_MAX_FOCUS,
  MODE5_MAX_QUESTION,
  MODE5_MIN_QUESTION,
  STUDIO_MODE2_SYSTEM_PROMPT,
  STUDIO_MODE5_SYSTEM_PROMPT,
  parseStudioReport,
  reviewStudioProject,
  summariseDocumentForConsultation,
} from './application/analyse';
export type { StudioReviewMode, StudioReviewValue } from './application/analyse';
export {
  MODE4_MAX_REFERENCES,
  MODE4_ROLES,
  STUDIO_MODE4_SYSTEM_PROMPT,
  describeReferenceApplication,
  generateStudioReferenceDesign,
  parseMode4Interpretation,
  planMode4Document,
  qualityCheckMode4,
} from './application/reference';
export type {
  Mode4ColourSignal,
  Mode4DecorationSignal,
  Mode4Interpretation,
  Mode4LayoutSignal,
  Mode4PhotoSignal,
  Mode4Reference,
  Mode4Signals,
  Mode4TypographySignal,
  StudioReferenceRole,
} from './application/reference';
export {
  MODE3_CHANGE_FIELDS,
  MODE3_MAX_CHANGES,
  MODE3_MAX_INSTRUCTION,
  MODE3_MAX_REGIONS,
  MODE3_MIN_INSTRUCTION,
  STUDIO_MODE3_SYSTEM_PROMPT,
  applyMode3Edit,
  detectMode3DiffFlags,
  editStudioDesign,
  listStudioRegions,
  normalizePolygonGeometry,
  normalizeRectGeometry,
  parseMode3Plan,
  parseMode3Regions,
  qualityCheckMode3,
  resolveLayerClasses,
  saveStudioRegions,
  summariseDocumentForEdit,
} from './application/precision';
export type {
  Mode3AppliedChange,
  Mode3Change,
  Mode3ChangeField,
  Mode3DiffFlag,
  Mode3EditValue,
  Mode3Plan,
  Mode3Target,
} from './application/precision';
export { createAiStudioDesignProvider } from './adapters/ai-design-provider';
export type {
  StudioDesignProvider,
  StudioDesignProviderRequest,
  StudioDesignProviderResult,
} from './ports/studio-design-provider';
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
  StudioDesignModel,
  StudioFont,
  StudioJobRecord,
  StudioQualityCheck,
  StudioQualityReport,
  StudioReportSection,
  StudioReviewReport,
  StudioMode,
  StudioPricingRow,
  StudioProject,
  StudioProjectSummary,
  StudioRegion,
  StudioRegionClass,
  StudioRegionInput,
  StudioRegionShape,
  StudioResult,
  StudioTemplate,
  StudioVersion,
  StudioVersionMeta,
} from './domain/studio';
export { STUDIO_MODES } from './domain/studio';

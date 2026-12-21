export {
  createStudioProject,
  decodeStudioCursor,
  deleteStudioProject,
  encodeStudioCursor,
  getStudioProject,
  listStudioAssets,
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
export type {
  StudioAsset,
  StudioDesignDocument,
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

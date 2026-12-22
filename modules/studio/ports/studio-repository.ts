import type {
  StudioAdminOverview,
  StudioAdminTemplate,
  StudioAsset,
  StudioDesignDocument,
  StudioDesignModel,
  StudioFont,
  StudioJobRecord,
  StudioMode,
  StudioProject,
  StudioProjectSummary,
  StudioRegion,
  StudioRegionInput,
  StudioResult,
  StudioTemplate,
  StudioTemplateDocument,
  StudioVersion,
  StudioVersionMeta,
} from '../domain/studio';

export type StudioProjectCursor = { beforeAt: string; beforeId: string };

export type CreateStudioProjectInput = {
  title: string;
  mode: StudioMode;
  designType: string | null;
  duplicateOf: string | null;
  templateId: string | null;
};

export type SaveStudioTemplateInput = {
  id: string | null;
  title: string;
  slug: string;
  category: string;
  document: StudioDesignDocument;
  status: 'draft' | 'published' | 'archived';
  position: number;
  previewAssetId: string | null;
};

export type CreateStudioAssetInput = {
  id: string;
  projectId: string;
  kind: 'upload' | 'reference';
  sha256: string;
  mime: 'image/png' | 'image/jpeg' | 'image/webp';
  width: number;
  height: number;
  bytes: number;
  source: 'user';
  rightsAttested: boolean;
};

export interface StudioRepository {
  listProjects(
    actorId: string,
    input: { limit: number; beforeAt: string | null; beforeId: string | null },
  ): Promise<StudioResult<StudioProjectSummary[]>>;
  createProject(actorId: string, input: CreateStudioProjectInput): Promise<StudioResult<{ id: string }>>;
  getProject(actorId: string, id: string): Promise<StudioResult<StudioProject>>;
  renameProject(actorId: string, id: string, title: string): Promise<StudioResult<{ id: string; title: string }>>;
  deleteProject(actorId: string, id: string): Promise<StudioResult<void>>;
  listVersions(actorId: string, projectId: string): Promise<StudioResult<StudioVersionMeta[]>>;
  saveVersion(
    actorId: string,
    projectId: string,
    document: StudioDesignDocument,
    note: string | null,
  ): Promise<StudioResult<StudioVersionMeta>>;
  restoreVersion(
    actorId: string,
    projectId: string,
    versionId: string,
    note: string | null,
  ): Promise<StudioResult<StudioVersionMeta & { restoredFrom?: number }>>;
  getVersion(actorId: string, projectId: string, versionId: string): Promise<StudioResult<StudioVersion>>;
  listAssets(actorId: string, projectId: string): Promise<StudioResult<StudioAsset[]>>;
  listFonts(): Promise<StudioFont[]>;
  createAsset(actorId: string, input: CreateStudioAssetInput): Promise<StudioResult<StudioAsset>>;
  listPublishedTemplates(): Promise<StudioTemplate[]>;
  getPublishedTemplate(actorId: string, id: string): Promise<StudioResult<StudioTemplateDocument>>;
  adminListTemplates(actorId: string): Promise<StudioResult<StudioAdminTemplate[]>>;
  saveTemplate(actorId: string, input: SaveStudioTemplateInput): Promise<StudioResult<StudioAdminTemplate>>;
  adminOverview(actorId: string): Promise<StudioResult<StudioAdminOverview>>;
  setFeatureStudio(actorId: string, enabled: boolean): Promise<StudioResult<void>>;
  setFontEnabled(actorId: string, fontId: string, enabled: boolean): Promise<StudioResult<void>>;
  savePricing(
    actorId: string,
    operation: string,
    creditCost: number,
    isActive: boolean,
  ): Promise<StudioResult<void>>;
  createJob(
    actorId: string,
    projectId: string,
    kind: 'generate' | 'analyze' | 'edit' | 'export',
    idempotencyKey: string,
    payload: Record<string, unknown>,
  ): Promise<StudioResult<{ id: string }>>;
  getJob(actorId: string, projectId: string, jobId: string): Promise<StudioResult<StudioJobRecord>>;
  placeJobHold(actorId: string, jobId: string, operation: string): Promise<StudioResult<{ creditHoldId: string | null }>>;
  captureJobHold(actorId: string, jobId: string): Promise<StudioResult<{ creditsCharged: number }>>;
  finishJob(
    actorId: string,
    jobId: string,
    status: 'succeeded' | 'failed' | 'cancelled',
    input: { versionId?: string | null; result?: Record<string, unknown> | null; errorCode?: string | null },
  ): Promise<StudioResult<StudioJobRecord>>;
  cancelJob(actorId: string, jobId: string): Promise<StudioResult<StudioJobRecord>>;
  getDesignModel(actorId: string): Promise<StudioResult<StudioDesignModel | null>>;
  getAnalysisModel(actorId: string): Promise<StudioResult<StudioDesignModel | null>>;
  listRegions(actorId: string, projectId: string): Promise<StudioResult<StudioRegion[]>>;
  saveRegions(
    actorId: string,
    projectId: string,
    regions: StudioRegionInput[],
  ): Promise<StudioResult<StudioRegion[]>>;
}

export type StudioGetVersion = StudioVersion;
export type { StudioRegionInput };

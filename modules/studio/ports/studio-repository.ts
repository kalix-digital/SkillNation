import type {
  StudioAsset,
  StudioDesignDocument,
  StudioFont,
  StudioMode,
  StudioProject,
  StudioProjectSummary,
  StudioResult,
  StudioTemplate,
  StudioVersion,
  StudioVersionMeta,
} from '../domain/studio';

export type StudioProjectCursor = { beforeAt: string; beforeId: string };

export type CreateStudioProjectInput = {
  title: string;
  mode: StudioMode;
  designType: string | null;
  duplicateOf: string | null;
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
}

export type StudioGetVersion = StudioVersion;

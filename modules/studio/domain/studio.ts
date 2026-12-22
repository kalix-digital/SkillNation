/**
 * AI Design Studio domain types (SN-FS-STU-001, SN-DSS-001 §3, §9; SN-API-001 §3.12).
 * Type declarations only: the rules live in the application validators and the database functions.
 */

export type StudioMode = 'create' | 'analyse' | 'edit' | 'reference' | 'consult';
export const STUDIO_MODES: StudioMode[] = ['create', 'analyse', 'edit', 'reference', 'consult'];

export type StudioResult<T> =
  | { ok: true; value: T }
  | { ok: false; code: string; message?: string; fields?: Record<string, string> };

export type StudioDesignDocument = Record<string, unknown>;

export type StudioVersionMeta = {
  id: string;
  projectId: string;
  version: number;
  documentHash: string;
  note: string | null;
  createdBy: string | null;
  createdAt: string;
  bytes?: number;
};

export type StudioVersion = StudioVersionMeta & { document: StudioDesignDocument };

export type StudioProjectSummary = {
  id: string;
  title: string;
  mode: StudioMode;
  designType: string | null;
  currentVersionId: string | null;
  status: 'active' | 'deleted';
  createdAt: string;
  updatedAt: string;
  currentVersion: number | null;
  versionCount: number;
};

export type StudioProject = {
  id: string;
  title: string;
  mode: StudioMode;
  designType: string | null;
  currentVersionId: string | null;
  status: 'active' | 'deleted';
  createdAt: string;
  updatedAt: string;
  currentVersion: StudioVersion | null;
};

export type StudioAsset = {
  id: string;
  projectId: string | null;
  kind: 'upload' | 'reference' | 'generated' | 'mask' | 'export';
  storagePath: string;
  sha256: string;
  mime: 'image/png' | 'image/jpeg' | 'image/webp';
  width: number | null;
  height: number | null;
  bytes: number;
  source: 'user' | 'ai' | 'worker' | null;
  rightsAttestedAt: string | null;
  createdAt: string;
};

export type StudioFont = {
  id: string;
  family: string;
  weight: number;
  style: 'normal' | 'italic';
  scripts: string[];
  filePath: string;
  licence: 'OFL-1.1' | 'Apache-2.0';
  licenceSourceUrl: string;
  version: string;
};

export type StudioTemplate = {
  id: string;
  title: string;
  slug: string;
  category: string;
  previewAssetId: string | null;
  position: number;
};

export type StudioPricingRow = {
  operation: string;
  creditCost: number;
  isActive: boolean;
};

export type StudioTemplateDocument = StudioTemplate & {
  document: StudioDesignDocument;
  createdAt: string;
  updatedAt: string;
};

export type StudioTemplateStatus = 'draft' | 'published' | 'archived';

export type StudioAdminTemplate = StudioTemplateDocument & { status: StudioTemplateStatus };

export type StudioAdminFont = StudioFont & { isEnabled: boolean };

export type StudioAdminQueue = {
  total: number;
  queued: number;
  dispatched: number;
  running: number;
  succeeded: number;
  failed: number;
  cancelled: number;
  expired: number;
};

export type StudioAdminUsage = {
  jobsByKind: { kind: string; status: string; count: number }[];
  creditsHeld: number;
  creditsCaptured: number;
  creditsReleased: number;
  providerCostMicros: null;
  providerMarginMinor: null;
  costNote: string;
};

export type StudioAdminOverview = {
  featureStudio: boolean;
  fonts: StudioAdminFont[];
  pricing: StudioPricingRow[];
  queue: StudioAdminQueue;
  usage: StudioAdminUsage;
};

export type StudioJobKind = 'generate' | 'analyze' | 'edit' | 'export';

export type StudioJobStatus =
  | 'queued'
  | 'dispatched'
  | 'running'
  | 'succeeded'
  | 'failed'
  | 'cancelled'
  | 'expired';

export type StudioJob = {
  id: string;
  projectId: string;
  kind: StudioJobKind;
  status: StudioJobStatus | string;
  idempotencyKey: string;
  creditHoldId: string | null;
  createdAt: string;
};

export type StudioJobRecord = {
  id: string;
  projectId: string;
  kind: StudioJobKind;
  status: StudioJobStatus;
  idempotencyKey: string;
  payload: Record<string, unknown>;
  result: Record<string, unknown> | null;
  resultVersionId: string | null;
  errorCode: string | null;
  creditHoldId: string | null;
  creditOutcome: string | null;
  attempts: number;
  maxAttempts: number;
  createdAt: string;
  updatedAt: string;
};

export type StudioDesignModel = {
  id: string;
  provider: 'openai' | 'gemini';
  modelId: string;
  displayName: string;
  maxOutputTokens: number;
  role?: 'fast_text' | 'vision';
};

export type StudioReportSection = {
  id: string;
  label: string;
  summary: string;
  strengths: string[];
  suggestions: string[];
};

export type StudioReviewReport = {
  kind: 'analysis' | 'consultation';
  title: string;
  overview: string;
  sections: StudioReportSection[];
  priorities: string[];
  aiAssisted: true;
  edited: false;
  limits: string[];
};

export type StudioRegionClass = 'editable' | 'protected' | 'optional';
export type StudioRegionShape = 'rect' | 'polygon';

export type StudioRegion = {
  id: string;
  projectId: string;
  assetId: string | null;
  elementId: string | null;
  class: StudioRegionClass;
  shape: StudioRegionShape;
  geometry: Record<string, unknown>;
  maskAssetId: string | null;
  confirmedBy: string | null;
  createdAt: string;
};

export type StudioRegionInput = {
  assetId?: string | null;
  elementId?: string | null;
  class: StudioRegionClass;
  shape: StudioRegionShape;
  geometry: Record<string, unknown>;
  maskAssetId?: string | null;
};

export type StudioQualityCheck = {
  id: string;
  label: string;
  status: 'pass' | 'warn' | 'fail';
  detail: string;
};

export type StudioQualityReport = {
  passed: boolean;
  aiAssisted: true;
  checks: StudioQualityCheck[];
  unresolvedWarnings: string[];
};

import type {
  AiControls,
  AiCreditEntry,
  AiCreditPackage,
  AiCreditSummary,
  AiModel,
  AiPreset,
  AiPrompt,
  AiRateCardRow,
  AiReport,
  AiReportStatus,
  AiResult,
  AiRunContext,
  AiUsageSummary,
} from '../domain/ai';

export type SaveModelInput = {
  role: string;
  provider: string;
  modelId: string;
  displayName: string;
  contextWindow: number;
  maxOutputTokens: number;
  inputUsdPerMillion: number;
  outputUsdPerMillion: number;
  imageUsdPerUnit: number | null;
  isEnabled: boolean;
};

export type SavePresetInput = {
  key: string;
  name: string;
  description: string;
  iconKey: string | null;
  defaultModelRole: string;
  maxInputTokens: number;
  maxOutputTokens: number;
  allowedAttachmentTypes: string[];
  minAge: number;
  isEnabled: boolean;
  position: number;
};

export type SavePackageInput = {
  id: string | null;
  name: string;
  credits: number;
  priceMinor: number;
  isActive: boolean;
  position: number;
};

export type SetRateCardInput = {
  modelId: string;
  effectiveFrom: string;
  inputCreditsPer1k: number;
  outputCreditsPer1k: number;
  imageCreditsPerUnit: number | null;
  marginPct: number;
  fxNgnPerUsd: number;
};

export type CompleteRunInput = {
  inputTokens: number;
  outputTokens: number;
  imageUnits: number;
  latencyMs: number;
  providerCostUsdMicros: number;
  providerRequestId: string | null;
};

export interface AiRepository {
  listModels(actorId: string): Promise<AiModel[]>;
  saveModel(actorId: string, input: SaveModelInput): Promise<{ id: string }>;
  setModelEnabled(actorId: string, id: string, enabled: boolean): Promise<void>;

  listPresets(actorId: string): Promise<AiPreset[]>;
  savePreset(actorId: string, input: SavePresetInput): Promise<{ id: string }>;

  listPrompts(actorId: string): Promise<AiPrompt[]>;
  createPrompt(actorId: string, presetKey: string, name: string): Promise<{ id: string }>;
  savePromptDraft(
    actorId: string,
    input: { promptId: string; content: string; changeNote: string; testRecord: unknown },
  ): Promise<{ id: string }>;
  publishPromptVersion(actorId: string, versionId: string): Promise<void>;
  archivePromptVersion(actorId: string, versionId: string): Promise<void>;
  rollbackPrompt(
    actorId: string,
    input: { promptId: string; toVersionId: string; testRecord: unknown },
  ): Promise<{ id: string }>;

  listControls(actorId: string): Promise<AiControls>;
  setControl(actorId: string, key: string, value: string | number | boolean): Promise<void>;

  listPackages(actorId: string): Promise<AiCreditPackage[]>;
  listActivePackages(): Promise<AiCreditPackage[]>;
  issuePromotionalCredits(
    actorId: string,
    input: { accountId: string; credits: number; reason: string; idempotencyKey: string },
  ): Promise<{ lotId: string }>;
  adjustCredits(
    actorId: string,
    input: { accountId: string; credits: number; reason: string; idempotencyKey: string },
  ): Promise<{ lotId: string }>;
  saveCreditPackage(actorId: string, input: SavePackageInput): Promise<{ id: string }>;
  listRateCard(actorId: string): Promise<AiRateCardRow[]>;
  setRateCard(actorId: string, input: SetRateCardInput): Promise<{ id: string }>;
  setFxRate(actorId: string, input: { ngnPerUsd: number; effectiveFrom: string }): Promise<{ id: string }>;

  listReports(actorId: string): Promise<AiReport[]>;
  reviewReport(actorId: string, id: string, status: AiReportStatus, note: string): Promise<void>;

  getMyUsage(actorId: string): Promise<AiUsageSummary>;
  getMyCredits(actorId: string): Promise<AiCreditSummary>;
  listMyCreditEntries(actorId: string, limit: number): Promise<AiCreditEntry[]>;

  beginRun(
    actorId: string,
    input: { conversationId: string; estimatedCredits: number },
  ): Promise<AiResult<AiRunContext>>;
  getRunContext(actorId: string, runId: string): Promise<AiRunContext | null>;
  completeRun(actorId: string, runId: string, input: CompleteRunInput): Promise<{ charged: number }>;
  failRun(actorId: string, runId: string, status: 'failed' | 'refused', errorCode: string): Promise<void>;
  cancelRun(actorId: string, runId: string): Promise<void>;

  /** Jobs run behind JOBS_SECRET on the owner connection (SN-API-001 §5.2, SN-FS-AIC-F08). */
  expireDueLots(): Promise<number>;
  refreshUsageDaily(day: string): Promise<number>;
}

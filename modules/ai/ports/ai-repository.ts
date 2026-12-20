import type { AiCostDay, AiNegativeMarginRun, AiSupportDiagnostics } from '../domain/ai';
import type {
  AiControls,
  AiConversationDetail,
  AiCreditAccountRow,
  AiCreditAdminEntry,
  AiCreditSale,
  AiConversationSummary,
  AiCreditEntry,
  AiCreditPackage,
  AiCreditSummary,
  AiModel,
  AiPreset,
  AiPrompt,
  AiPublicPreset,
  AiRateCardRow,
  AiReport,
  AiReportStatus,
  AiResult,
  AiRunContext,
  AiRunEstimate,
  AiUsageCostRow,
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
  /** P15-5 staff credit ledger view (SN-FS-AIC-001 F12, SN-API-168). */
  listCreditAccounts(actorId: string): Promise<AiCreditAccountRow[]>;
  listCreditEntriesAdmin(actorId: string): Promise<AiCreditAdminEntry[]>;
  listCreditSales(actorId: string): Promise<AiCreditSale[]>;
  listUsageCost(actorId: string): Promise<AiUsageCostRow[]>;
  /** P15-6 cost dashboard reads (SN-FS-AI-001 F19, SN-FS-AIC-001 §6.4). */
  listCostDaily(actorId: string): Promise<AiCostDay[]>;
  listNegativeMarginRuns(actorId: string): Promise<AiNegativeMarginRun[]>;
  /** P15-6 follow-up audited support diagnostics read (SN-FS-AI-001 F20, SN-FS-AIC-001 F14). */
  getSupportDiagnostics(
    actorId: string,
    input: { accountId: string; ticket: string; includeContent: boolean },
  ): Promise<AiSupportDiagnostics>;

  beginRun(
    actorId: string,
    input: { conversationId: string; estimatedCredits: number },
  ): Promise<AiResult<AiRunContext>>;
  getRunContext(actorId: string, runId: string): Promise<AiRunContext | null>;
  completeRun(actorId: string, runId: string, input: CompleteRunInput): Promise<{ charged: number }>;
  failRun(actorId: string, runId: string, status: 'failed' | 'refused', errorCode: string): Promise<void>;
  cancelRun(actorId: string, runId: string): Promise<void>;

  /** P15-3 conversation workspace (SN-API-150…159, SN-FS-AI-001 §4.2, §6). */
  listPublicPresets(): Promise<AiPublicPreset[]>;
  listConversations(
    actorId: string,
    input: { limit: number; beforeAt: string | null; beforeId: string | null },
  ): Promise<AiConversationSummary[]>;
  createConversation(actorId: string, input: { presetKey: string; title: string | null }): Promise<AiResult<{ id: string }>>;
  getConversation(actorId: string, id: string): Promise<AiResult<AiConversationDetail>>;
  renameConversation(actorId: string, id: string, title: string): Promise<AiResult<{ id: string; title: string }>>;
  deleteConversation(actorId: string, id: string): Promise<AiResult<{ id: string }>>;
  getConversationHistory(
    actorId: string,
    conversationId: string,
    limit: number,
  ): Promise<{ role: 'user' | 'assistant'; content: string }[]>;
  getRunEstimate(actorId: string, conversationId: string, estimatedInputTokens: number): Promise<AiResult<AiRunEstimate>>;
  saveMessage(
    actorId: string,
    input: {
      conversationId: string;
      runId: string | null;
      role: 'user' | 'assistant';
      content: string;
      tokenCount?: number | null;
      isFlagged?: boolean;
    },
  ): Promise<AiResult<{ id: string }>>;
  recordSafetyEvent(
    actorId: string,
    input: { runId: string | null; stage: 'input' | 'output'; category: string; action: 'blocked' | 'limited' | 'flagged' },
  ): Promise<void>;
  saveFeedback(
    actorId: string,
    runId: string,
    input: { rating: 'up' | 'down'; comment: string | null },
  ): Promise<AiResult<{ id: string }>>;
  createReport(
    actorId: string,
    runId: string,
    input: { category: string; note: string | null },
  ): Promise<AiResult<{ id: string }>>;

  /** Jobs run behind JOBS_SECRET on the owner connection (SN-API-001 §5.2, SN-FS-AIC-F08). */
  expireDueLots(): Promise<number>;
  refreshUsageDaily(day: string): Promise<number>;
}

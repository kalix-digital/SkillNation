/** SkillNation AI platform types (P15-2, SN-FS-AI-001, SN-FS-AIC-001). Declarations only. */

export type AiModelRole = 'fast_text' | 'reasoning_text' | 'vision' | 'image';
export type AiProviderName = 'openai' | 'gemini';
export type AiPromptStatus = 'draft' | 'published' | 'archived';
export type AiReportStatus = 'open' | 'reviewed' | 'actioned' | 'dismissed';

export const AI_PRESET_KEYS = [
  'general',
  'writing',
  'study',
  'mathematics',
  'business',
  'cv',
  'presentation',
  'document',
  'coding',
  'research',
  'translation',
  'image',
  'design',
] as const;

export type AiResult<T> =
  | { ok: true; value: T }
  | { ok: false; code: string; message?: string; fields?: Record<string, string> };

export type AiModel = {
  id: string;
  role: AiModelRole;
  provider: AiProviderName;
  modelId: string;
  displayName: string;
  contextWindow: number;
  maxOutputTokens: number;
  inputUsdPerMillion: number;
  outputUsdPerMillion: number;
  imageUsdPerUnit: number | null;
  isEnabled: boolean;
};

export type AiPreset = {
  id: string;
  key: string;
  name: string;
  description: string;
  iconKey: string | null;
  defaultModelRole: AiModelRole;
  activePromptId: string | null;
  maxInputTokens: number;
  maxOutputTokens: number;
  allowedAttachmentTypes: string[];
  minAge: number;
  isEnabled: boolean;
  position: number;
};

export type AiPromptVersion = {
  id: string;
  promptId: string;
  version: number;
  content: string;
  changeNote: string;
  status: AiPromptStatus;
  testRecord: unknown;
  savedBy: string | null;
  savedAt: string;
  publishedAt: string | null;
};

export type AiPrompt = {
  id: string;
  presetId: string;
  presetKey: string;
  name: string;
  createdBy: string | null;
  createdAt: string;
  versions: AiPromptVersion[];
};

export type AiControls = {
  featureAi: boolean;
  dailySpendCapUsd: number;
  under18DailyCredits: number;
  marginPct: number;
  fxNgnPerUsd: number;
  ratePerMinute: number;
  ratePerHour: number;
  ratePerDay: number;
  maxActiveRuns: number;
};

export type AiCreditPackage = {
  id: string;
  name: string;
  credits: number;
  priceMinor: number;
  currency: 'NGN';
  isActive: boolean;
  position: number;
};

export type AiRateCardRow = {
  id: string;
  modelId: string;
  modelLabel: string | null;
  effectiveFrom: string;
  inputCreditsPer1k: number;
  outputCreditsPer1k: number;
  imageCreditsPerUnit: number | null;
  marginPct: number;
  fxNgnPerUsd: number;
};

export type AiCreditLot = {
  id: string;
  source: 'purchase' | 'promotional' | 'adjustment';
  grantedAt: string;
  expiresAt: string;
  grantedCredits: number;
  remainingCredits: number;
  status: 'active' | 'expired' | 'reversed';
};

export type AiCreditEntry = {
  id: string;
  lotId: string | null;
  kind: string;
  amountCredits: number;
  runId: string | null;
  reason: string | null;
  createdAt: string;
};

export type AiCreditSummary = {
  balance: number;
  lots: AiCreditLot[];
  holds: { runId: string; amountCredits: number; createdAt: string }[];
};

export type AiUsageSummary = {
  balance: number;
  dailyCreditsUsed: number;
  dailyRuns: number;
  activeRuns: number;
};

export type AiReport = {
  id: string;
  runId: string;
  accountId: string;
  category: string;
  note: string | null;
  status: AiReportStatus;
  resolutionNote: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
};

export type AiRunContext = {
  runId: string;
  modelRowId: string;
  modelId: string;
  provider: AiProviderName;
  role: AiModelRole;
  displayName: string;
  inputUsdPerMillion: number;
  outputUsdPerMillion: number;
  imageUsdPerUnit: number | null;
  presetKey: string;
  maxOutputTokens: number;
  systemPrompt: string;
  status: string;
};

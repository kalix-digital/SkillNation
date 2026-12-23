/** SkillNation AI platform types (P15-2, SN-FS-AI-001, SN-FS-AIC-001). Declarations only. */

export type AiModelRole = 'fast_text' | 'reasoning_text' | 'vision' | 'image';
export type AiProviderName = 'openai' | 'gemini';
export type AiPromptStatus = 'draft' | 'published' | 'archived';
export type AiReportStatus = 'open' | 'reviewed' | 'actioned' | 'dismissed';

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
  dailyFreeCredits: number;
  holdSeconds: number;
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
  source: 'purchase' | 'promotional' | 'adjustment' | 'daily_free';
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
  dailyFreeCredits: number;
  lots: AiCreditLot[];
  holds: { runId: string; amountCredits: number; createdAt: string }[];
};

export type AiUsageSummary = {
  balance: number;
  dailyCreditsUsed: number;
  dailyRuns: number;
  activeRuns: number;
};

export type AiCreditAccountRow = {
  accountId: string;
  displayName: string | null;
  email: string | null;
  balanceCredits: number;
  heldCredits: number;
  liveLots: number;
};

export type AiCreditAdminEntry = {
  id: string;
  accountId: string;
  displayName: string | null;
  email: string | null;
  lotId: string | null;
  kind: string;
  amountCredits: number;
  orderId: string | null;
  orderReference: string | null;
  runId: string | null;
  reason: string | null;
  createdAt: string;
};

export type AiCreditSale = {
  packageId: string;
  packageName: string;
  paidOrders: number;
  refundedOrders: number;
  creditsSold: number;
  revenueMinor: number;
};

export type AiUsageCostRow = {
  day: string;
  modelName: string;
  presetKey: string;
  runs: number;
  inputTokens: number;
  outputTokens: number;
  imageUnits: number;
  providerCostUsdMicros: number;
  creditsCharged: number;
};

export type AiCostDay = {
  day: string;
  runs: number;
  providerCostUsdMicros: number;
  providerCostMinor: number;
  creditsCharged: number;
  creditRevenueMinor: number;
  marginMinor: number;
  negativeMarginRuns: number;
};

export type AiNegativeMarginRun = {
  runId: string;
  startedAt: string;
  modelName: string;
  presetKey: string;
  creditsCharged: number;
  providerCostUsdMicros: number;
  fxNgnPerUsd: number;
  marginMinor: number;
};

export type AiSupportRun = {
  id: string;
  status: string;
  errorCode: string | null;
  presetKey: string;
  modelName: string;
  startedAt: string;
  completedAt: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  creditHold: number | null;
  creditsCharged: number | null;
  providerCostUsdMicros: number | null;
  fxNgnPerUsd: number | null;
};

export type AiSupportLot = {
  id: string;
  source: string;
  expiresAt: string;
  remainingCredits: number;
};

export type AiSupportEntry = {
  id: string;
  kind: string;
  amountCredits: number;
  runId: string | null;
  orderReference: string | null;
  reason: string | null;
  createdAt: string;
};

export type AiSupportMessage = {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  runId: string | null;
  isFlagged: boolean;
  createdAt: string;
};

export type AiSupportDiagnostics = {
  account: {
    id: string;
    displayName: string | null;
    email: string | null;
    status: string;
    emailVerified: boolean;
  };
  balanceCredits: number;
  heldCredits: number;
  liveLots: number;
  lots: AiSupportLot[];
  entries: AiSupportEntry[];
  runs: AiSupportRun[];
  content: AiSupportMessage[] | null;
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

export type AiPublicPreset = {
  key: string;
  name: string;
  description: string;
  iconKey: string | null;
  defaultModelRole: AiModelRole;
  allowedAttachmentTypes: string[];
  minAge: number;
  position: number;
};

export type AiConversationSummary = {
  id: string;
  title: string;
  presetKey: string;
  presetName: string;
  lastMessageAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type AiConversationMessage = {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  runId: string | null;
  tokenCount: number | null;
  isFlagged: boolean;
  createdAt: string;
};

export type AiConversationRun = {
  id: string;
  status: string;
  errorCode: string | null;
  creditHold: number | null;
  creditsCharged: number | null;
  startedAt: string;
  completedAt: string | null;
  feedback: { rating: 'up' | 'down'; comment: string | null } | null;
};

export type AiConversationDetail = AiConversationSummary & {
  messages: AiConversationMessage[];
  runs: AiConversationRun[];
};

export type AiRunEstimate = {
  presetKey: string;
  presetName: string;
  modelRole: AiModelRole;
  modelRowId: string;
  modelId: string;
  provider: AiProviderName;
  maxInputTokens: number;
  maxOutputTokens: number;
  estimatedInputTokens: number;
  holdSeconds: number;
  inputUsdPerMillion: number;
  outputUsdPerMillion: number;
  imageUsdPerUnit: number | null;
  fxNgnPerUsd: number;
  marginPct: number;
  rateCard: { inputCreditsPer1k: number; outputCreditsPer1k: number; imageCreditsPerUnit: number | null } | null;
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

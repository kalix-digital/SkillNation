import { getPool, readAs } from '@/lib/db';
import type {
  AiControls,
  AiCostDay,
  AiConversationDetail,
  AiCreditAccountRow,
  AiCreditAdminEntry,
  AiCreditSale,
  AiConversationMessage,
  AiConversationRun,
  AiConversationSummary,
  AiCreditEntry,
  AiCreditPackage,
  AiCreditSummary,
  AiModel,
  AiNegativeMarginRun,
  AiPreset,
  AiPrompt,
  AiPromptVersion,
  AiPublicPreset,
  AiRateCardRow,
  AiReport,
  AiReportStatus,
  AiResult,
  AiRunContext,
  AiRunEstimate,
  AiSupportDiagnostics,
  AiSupportEntry,
  AiSupportLot,
  AiSupportMessage,
  AiSupportRun,
  AiUsageCostRow,
  AiUsageSummary,
} from '../domain/ai';
import type {
  AiRepository,
  CompleteRunInput,
  SaveModelInput,
  SavePackageInput,
  SavePresetInput,
  SetRateCardInput,
} from '../ports/ai-repository';

type Row = Record<string, unknown>;

function text(value: unknown): string {
  return value === null || value === undefined ? '' : String(value);
}

function nullableText(value: unknown): string | null {
  return value === null || value === undefined ? null : String(value);
}

function int(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.trunc(parsed) : 0;
}

function numberOrNull(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function iso(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return value instanceof Date ? value.toISOString() : new Date(String(value)).toISOString();
}

function toModel(row: Row): AiModel {
  return {
    id: text(row.id),
    role: text(row.role) as AiModel['role'],
    provider: text(row.provider) as AiModel['provider'],
    modelId: text(row.model_id),
    displayName: text(row.display_name),
    contextWindow: int(row.context_window),
    maxOutputTokens: int(row.max_output_tokens),
    inputUsdPerMillion: Number(row.input_usd_per_million ?? 0),
    outputUsdPerMillion: Number(row.output_usd_per_million ?? 0),
    imageUsdPerUnit: numberOrNull(row.image_usd_per_unit),
    isEnabled: Boolean(row.is_enabled),
  };
}

function toPreset(row: Row): AiPreset {
  return {
    id: text(row.id),
    key: text(row.key),
    name: text(row.name),
    description: text(row.description),
    iconKey: nullableText(row.icon_key),
    defaultModelRole: text(row.default_model_role) as AiPreset['defaultModelRole'],
    activePromptId: nullableText(row.active_prompt_id),
    maxInputTokens: int(row.max_input_tokens),
    maxOutputTokens: int(row.max_output_tokens),
    allowedAttachmentTypes: Array.isArray(row.allowed_attachment_types)
      ? (row.allowed_attachment_types as string[])
      : [],
    minAge: int(row.min_age),
    isEnabled: Boolean(row.is_enabled),
    position: int(row.position),
  };
}

function toPromptVersion(row: Row): AiPromptVersion {
  return {
    id: text(row.id),
    promptId: text(row.prompt_id),
    version: int(row.version),
    content: text(row.content),
    changeNote: text(row.change_note),
    status: text(row.status) as AiPromptVersion['status'],
    testRecord: row.test_record ?? null,
    savedBy: nullableText(row.saved_by),
    savedAt: iso(row.saved_at) ?? new Date(0).toISOString(),
    publishedAt: iso(row.published_at),
  };
}

function toContext(raw: unknown): AiRunContext | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Row;
  return {
    runId: text(value.runId),
    modelRowId: text(value.modelRowId),
    modelId: text(value.modelId),
    provider: text(value.provider) as AiRunContext['provider'],
    role: text(value.role) as AiRunContext['role'],
    displayName: text(value.displayName),
    inputUsdPerMillion: Number(value.inputUsdPerMillion ?? 0),
    outputUsdPerMillion: Number(value.outputUsdPerMillion ?? 0),
    imageUsdPerUnit: numberOrNull(value.imageUsdPerUnit),
    presetKey: text(value.presetKey),
    maxOutputTokens: int(value.maxOutputTokens),
    systemPrompt: text(value.systemPrompt),
    status: text(value.status),
  };
}

function toPublicPreset(row: Row): AiPublicPreset {
  return {
    key: text(row.key),
    name: text(row.name),
    description: text(row.description),
    iconKey: nullableText(row.icon_key),
    defaultModelRole: text(row.default_model_role) as AiPublicPreset['defaultModelRole'],
    allowedAttachmentTypes: Array.isArray(row.allowed_attachment_types)
      ? (row.allowed_attachment_types as string[])
      : [],
    minAge: int(row.min_age),
    position: int(row.position),
  };
}

function toConversationSummary(row: Row): AiConversationSummary {
  return {
    id: text(row.id),
    title: text(row.title),
    presetKey: text(row.preset_key),
    presetName: text(row.preset_name),
    lastMessageAt: iso(row.last_message_at),
    createdAt: iso(row.created_at) ?? new Date(0).toISOString(),
    updatedAt: iso(row.updated_at) ?? new Date(0).toISOString(),
  };
}

function toConversationDetail(raw: unknown): AiConversationDetail | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Row;
  const messages = Array.isArray(value.messages) ? (value.messages as Row[]) : [];
  const runs = Array.isArray(value.runs) ? (value.runs as Row[]) : [];
  return {
    id: text(value.id),
    title: text(value.title),
    presetKey: text(value.presetKey),
    presetName: text(value.presetName),
    lastMessageAt: iso(value.lastMessageAt),
    createdAt: iso(value.createdAt) ?? new Date(0).toISOString(),
    updatedAt: iso(value.updatedAt) ?? new Date(0).toISOString(),
    messages: messages.map((row) => ({
      id: text(row.id),
      role: text(row.role) as AiConversationMessage['role'],
      content: text(row.content),
      runId: nullableText(row.runId),
      tokenCount: numberOrNull(row.tokenCount),
      isFlagged: Boolean(row.isFlagged),
      createdAt: iso(row.createdAt) ?? new Date(0).toISOString(),
    })),
    runs: runs.map((row) => {
      const feedback = row.feedback && typeof row.feedback === 'object' ? (row.feedback as Row) : null;
      return {
        id: text(row.id),
        status: text(row.status),
        errorCode: nullableText(row.errorCode),
        creditHold: numberOrNull(row.creditHold),
        creditsCharged: numberOrNull(row.creditsCharged),
        startedAt: iso(row.startedAt) ?? new Date(0).toISOString(),
        completedAt: iso(row.completedAt),
        feedback: feedback
          ? {
              rating: text(feedback.rating) as 'up' | 'down',
              comment: nullableText(feedback.comment),
            }
          : null,
      } satisfies AiConversationRun;
    }),
  };
}

function toRunEstimate(raw: unknown): AiRunEstimate | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Row;
  const rate = value.rateCard && typeof value.rateCard === 'object' ? (value.rateCard as Row) : null;
  return {
    presetKey: text(value.presetKey),
    presetName: text(value.presetName),
    modelRole: text(value.modelRole) as AiRunEstimate['modelRole'],
    modelRowId: text(value.modelRowId),
    modelId: text(value.modelId),
    provider: text(value.provider) as AiRunEstimate['provider'],
    maxInputTokens: int(value.maxInputTokens),
    maxOutputTokens: int(value.maxOutputTokens),
    estimatedInputTokens: int(value.estimatedInputTokens),
    holdSeconds: int(value.holdSeconds) || 60,
    inputUsdPerMillion: Number(value.inputUsdPerMillion ?? 0),
    outputUsdPerMillion: Number(value.outputUsdPerMillion ?? 0),
    imageUsdPerUnit: numberOrNull(value.imageUsdPerUnit),
    fxNgnPerUsd: Number(value.fxNgnPerUsd ?? 0),
    marginPct: Number(value.marginPct ?? 0),
    rateCard: rate
      ? {
          inputCreditsPer1k: Number(rate.inputCreditsPer1k ?? 0),
          outputCreditsPer1k: Number(rate.outputCreditsPer1k ?? 0),
          imageCreditsPerUnit: numberOrNull(rate.imageCreditsPerUnit),
        }
      : null,
  };
}

function toSupportDiagnostics(raw: unknown): AiSupportDiagnostics {
  const value = raw && typeof raw === 'object' ? (raw as Row) : {};
  const account = value.account && typeof value.account === 'object' ? (value.account as Row) : {};
  const list = (key: string): Row[] => (Array.isArray(value[key]) ? (value[key] as Row[]) : []);
  return {
    account: {
      id: text(account.id),
      displayName: nullableText(account.displayName),
      email: nullableText(account.email),
      status: text(account.status),
      emailVerified: Boolean(account.emailVerified),
    },
    balanceCredits: int(value.balanceCredits),
    heldCredits: int(value.heldCredits),
    liveLots: int(value.liveLots),
    lots: list('lots').map((row): AiSupportLot => ({
      id: text(row.id),
      source: text(row.source),
      expiresAt: iso(row.expiresAt) ?? new Date(0).toISOString(),
      remainingCredits: int(row.remainingCredits),
    })),
    entries: list('entries').map((row): AiSupportEntry => ({
      id: text(row.id),
      kind: text(row.kind),
      amountCredits: int(row.amountCredits),
      runId: nullableText(row.runId),
      orderReference: nullableText(row.orderReference),
      reason: nullableText(row.reason),
      createdAt: iso(row.createdAt) ?? new Date(0).toISOString(),
    })),
    runs: list('runs').map((row): AiSupportRun => ({
      id: text(row.id),
      status: text(row.status),
      errorCode: nullableText(row.errorCode),
      presetKey: text(row.presetKey),
      modelName: text(row.modelName),
      startedAt: iso(row.startedAt) ?? new Date(0).toISOString(),
      completedAt: iso(row.completedAt),
      inputTokens: numberOrNull(row.inputTokens),
      outputTokens: numberOrNull(row.outputTokens),
      creditHold: numberOrNull(row.creditHold),
      creditsCharged: numberOrNull(row.creditsCharged),
      providerCostUsdMicros: numberOrNull(row.providerCostUsdMicros),
      fxNgnPerUsd: numberOrNull(row.fxNgnPerUsd),
    })),
    content: Array.isArray(value.content)
      ? (value.content as Row[]).map((row): AiSupportMessage => ({
          id: text(row.id),
          conversationId: text(row.conversationId),
          role: text(row.role) as AiSupportMessage['role'],
          content: text(row.content),
          runId: nullableText(row.runId),
          isFlagged: Boolean(row.isFlagged),
          createdAt: iso(row.createdAt) ?? new Date(0).toISOString(),
        }))
      : null,
  };
}

function conversationFailure(error: unknown): AiResult<never> {
  const code = (error as { code?: string } | null)?.code;
  const message = error instanceof Error ? error.message : '';
  if (code === 'P0001') {
    const known = [
      'feature_disabled',
      'account_inactive',
      'email_verification_required',
      'preset_disabled',
      'model_unavailable',
    ].find((item) => message.startsWith(item));
    return { ok: false, code: known ?? 'refused', message: known ? undefined : message };
  }
  if (code === 'P0002' || code === '22P02') return { ok: false, code: 'not_found' };
  if (code === '42501') return { ok: false, code: 'forbidden' };
  if (code === '22023') return { ok: false, code: 'validation_failed', message };
  throw error;
}

function beginFailure(error: unknown): AiResult<AiRunContext> {
  const code = (error as { code?: string } | null)?.code;
  const message = error instanceof Error ? error.message : '';
  if (code === 'P0001') {
    const known = [
      'feature_disabled',
      'account_inactive',
      'email_verification_required',
      'age_verification_required',
      'under_age',
      'guardian_consent_required',
      'preset_disabled',
      'under18_restricted',
      'model_unavailable',
      'spend_cap_reached',
      'rate_limited',
      'under18_ceiling',
      'concurrency_limit',
      'insufficient_credits',
    ].find((item) => message.startsWith(item));
    return { ok: false, code: known ?? 'refused' };
  }
  if (code === 'P0002') return { ok: false, code: 'not_found' };
  if (code === '42501') return { ok: false, code: 'forbidden' };
  if (code === '22023') return { ok: false, code: 'validation_failed', message };
  throw error;
}

export const postgresAiRepository: AiRepository = {
  async listModels(actorId) {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query('select * from ai.models order by role, provider, model_id');
        return result.rows.map((row) => toModel(row as Row));
      },
      actorId,
    );
  },

  async saveModel(actorId, input: SaveModelInput) {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query<{ id: string }>(
          `select ai.save_model($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) as id`,
          [
            input.role,
            input.provider,
            input.modelId,
            input.displayName,
            input.contextWindow,
            input.maxOutputTokens,
            input.inputUsdPerMillion,
            input.outputUsdPerMillion,
            input.imageUsdPerUnit,
            input.isEnabled,
          ],
        );
        return { id: result.rows[0]?.id ?? '' };
      },
      actorId,
    );
  },

  async setModelEnabled(actorId, id, enabled) {
    await readAs(
      'authenticated',
      async (client) => {
        await client.query('select ai.set_model_enabled($1, $2)', [id, enabled]);
      },
      actorId,
    );
  },

  async listPresets(actorId) {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query('select * from ai.presets order by position, key');
        return result.rows.map((row) => toPreset(row as Row));
      },
      actorId,
    );
  },

  async savePreset(actorId, input: SavePresetInput) {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query<{ id: string }>(
          `select ai.save_preset($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) as id`,
          [
            input.key,
            input.name,
            input.description,
            input.iconKey,
            input.defaultModelRole,
            input.maxInputTokens,
            input.maxOutputTokens,
            input.allowedAttachmentTypes,
            input.minAge,
            input.isEnabled,
            input.position,
          ],
        );
        return { id: result.rows[0]?.id ?? '' };
      },
      actorId,
    );
  },

  async listPrompts(actorId) {
    return readAs(
      'authenticated',
      async (client) => {
        const prompts = await client.query(
          `select p.*, pr.key as preset_key from ai.prompts p
           join ai.presets pr on pr.id = p.preset_id
           order by pr.position, p.name`,
        );
        const versions = await client.query(
          'select * from ai.prompt_versions order by prompt_id, version desc',
        );
        const byPrompt = new Map<string, AiPromptVersion[]>();
        for (const row of versions.rows) {
          const item = toPromptVersion(row as Row);
          const list = byPrompt.get(item.promptId) ?? [];
          list.push(item);
          byPrompt.set(item.promptId, list);
        }
        return prompts.rows.map((row) => {
          const record = row as Row;
          return {
            id: text(record.id),
            presetId: text(record.preset_id),
            presetKey: text(record.preset_key),
            name: text(record.name),
            createdBy: nullableText(record.created_by),
            createdAt: iso(record.created_at) ?? new Date(0).toISOString(),
            versions: byPrompt.get(text(record.id)) ?? [],
          } satisfies AiPrompt;
        });
      },
      actorId,
    );
  },

  async createPrompt(actorId, presetKey, name) {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query<{ id: string }>('select ai.create_prompt($1, $2) as id', [
          presetKey,
          name,
        ]);
        return { id: result.rows[0]?.id ?? '' };
      },
      actorId,
    );
  },

  async savePromptDraft(actorId, input) {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query<{ id: string }>(
          'select ai.save_prompt_draft($1, $2, $3, $4::jsonb) as id',
          [input.promptId, input.content, input.changeNote, JSON.stringify(input.testRecord)],
        );
        return { id: result.rows[0]?.id ?? '' };
      },
      actorId,
    );
  },

  async publishPromptVersion(actorId, versionId) {
    await readAs(
      'authenticated',
      async (client) => {
        await client.query('select ai.publish_prompt_version($1)', [versionId]);
      },
      actorId,
    );
  },

  async archivePromptVersion(actorId, versionId) {
    await readAs(
      'authenticated',
      async (client) => {
        await client.query('select ai.archive_prompt_version($1)', [versionId]);
      },
      actorId,
    );
  },

  async rollbackPrompt(actorId, input) {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query<{ id: string }>(
          'select ai.rollback_prompt($1, $2, $3::jsonb) as id',
          [input.promptId, input.toVersionId, JSON.stringify(input.testRecord)],
        );
        return { id: result.rows[0]?.id ?? '' };
      },
      actorId,
    );
  },

  async listControls(actorId) {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query<{ key: string; value: unknown }>(
          `select key, value from admin.settings
           where key = 'feature_ai' or key like 'ai.%'`,
        );
        const map = new Map<string, unknown>();
        for (const row of result.rows) map.set(row.key, row.value);
        const numeric = (key: string, fallback: number): number => {
          const raw = map.get(key);
          if (raw === undefined || raw === null) return fallback;
          const parsed = Number(typeof raw === 'string' ? raw : JSON.stringify(raw));
          return Number.isFinite(parsed) ? parsed : fallback;
        };
        return {
          featureAi: map.get('feature_ai') === true || map.get('feature_ai') === 'true',
          dailySpendCapUsd: numeric('ai.daily_spend_cap_usd', 50),
          under18DailyCredits: numeric('ai.under18_daily_credits', 50),
          dailyFreeCredits: numeric('ai.daily_free_credits', 300),
          holdSeconds: numeric('ai.hold_seconds', 60),
          marginPct: numeric('ai.margin_pct', 50),
          fxNgnPerUsd: numeric('ai.fx_ngn_per_usd', 1600),
          ratePerMinute: numeric('ai.rate_per_minute', 10),
          ratePerHour: numeric('ai.rate_per_hour', 60),
          ratePerDay: numeric('ai.rate_per_day', 200),
          maxActiveRuns: numeric('ai.max_active_runs', 1),
        } satisfies AiControls;
      },
      actorId,
    );
  },

  async setControl(actorId, key, value) {
    await readAs(
      'authenticated',
      async (client) => {
        await client.query('select ai.set_control($1, $2::jsonb)', [key, JSON.stringify(value)]);
      },
      actorId,
    );
  },

  async listPackages(actorId) {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query('select * from ai.credit_packages order by position, credits');
        return result.rows.map((row) => {
          const record = row as Row;
          return {
            id: text(record.id),
            name: text(record.name),
            credits: int(record.credits),
            priceMinor: int(record.price_minor),
            currency: 'NGN' as const,
            isActive: Boolean(record.is_active),
            position: int(record.position),
          } satisfies AiCreditPackage;
        });
      },
      actorId,
    );
  },

  async listActivePackages() {
    return readAs('anon', async (client) => {
      const result = await client.query(
        'select * from ai.credit_packages where is_active order by position, credits',
      );
      return result.rows.map((row) => {
        const record = row as Row;
        return {
          id: text(record.id),
          name: text(record.name),
          credits: int(record.credits),
          priceMinor: int(record.price_minor),
          currency: 'NGN' as const,
          isActive: true,
          position: int(record.position),
        } satisfies AiCreditPackage;
      });
    });
  },

  async issuePromotionalCredits(actorId, input) {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query<{ id: string }>(
          'select ai.issue_promotional_credits($1, $2, $3, $4) as id',
          [input.accountId, input.credits, input.reason, input.idempotencyKey],
        );
        return { lotId: result.rows[0]?.id ?? '' };
      },
      actorId,
    );
  },

  async adjustCredits(actorId, input) {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query<{ id: string }>(
          'select ai.adjust_credits($1, $2, $3, $4) as id',
          [input.accountId, input.credits, input.reason, input.idempotencyKey],
        );
        return { lotId: result.rows[0]?.id ?? '' };
      },
      actorId,
    );
  },

  async saveCreditPackage(actorId, input: SavePackageInput) {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query<{ id: string }>(
          'select ai.save_credit_package($1, $2, $3, $4, $5, $6) as id',
          [input.id, input.name, input.credits, input.priceMinor, input.isActive, input.position],
        );
        return { id: result.rows[0]?.id ?? '' };
      },
      actorId,
    );
  },

  async listRateCard(actorId) {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query(
          `select rc.*, m.model_id as model_code, m.display_name as model_name, m.role as model_role
           from ai.credit_rate_card rc
           join ai.models m on m.id = rc.model_id
           order by rc.effective_from desc`,
        );
        return result.rows.map((row) => {
          const record = row as Row;
          return {
            id: text(record.id),
            modelId: text(record.model_id),
            modelLabel: record.model_name
              ? `${text(record.model_name)} (${text(record.model_code)}, ${text(record.model_role)})`
              : null,
            effectiveFrom: iso(record.effective_from) ?? new Date(0).toISOString(),
            inputCreditsPer1k: Number(record.input_credits_per_1k ?? 0),
            outputCreditsPer1k: Number(record.output_credits_per_1k ?? 0),
            imageCreditsPerUnit: numberOrNull(record.image_credits_per_unit),
            marginPct: Number(record.margin_pct ?? 0),
            fxNgnPerUsd: Number(record.fx_ngn_per_usd ?? 0),
          } satisfies AiRateCardRow;
        });
      },
      actorId,
    );
  },

  async setRateCard(actorId, input: SetRateCardInput) {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query<{ id: string }>(
          'select ai.set_rate_card($1, $2, $3, $4, $5, $6, $7) as id',
          [
            input.modelId,
            input.effectiveFrom,
            input.inputCreditsPer1k,
            input.outputCreditsPer1k,
            input.imageCreditsPerUnit,
            input.marginPct,
            input.fxNgnPerUsd,
          ],
        );
        return { id: result.rows[0]?.id ?? '' };
      },
      actorId,
    );
  },

  async setFxRate(actorId, input) {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query<{ id: string }>('select ai.set_fx_rate($1, $2) as id', [
          input.ngnPerUsd,
          input.effectiveFrom,
        ]);
        return { id: result.rows[0]?.id ?? '' };
      },
      actorId,
    );
  },

  async listReports(actorId) {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query(
          'select * from ai.reports order by created_at desc limit 200',
        );
        return result.rows.map((row) => {
          const record = row as Row;
          return {
            id: text(record.id),
            runId: text(record.run_id),
            accountId: text(record.account_id),
            category: text(record.category),
            note: nullableText(record.note),
            status: text(record.status) as AiReportStatus,
            resolutionNote: nullableText(record.resolution_note),
            reviewedBy: nullableText(record.reviewed_by),
            reviewedAt: iso(record.reviewed_at),
            createdAt: iso(record.created_at) ?? new Date(0).toISOString(),
          } satisfies AiReport;
        });
      },
      actorId,
    );
  },

  async reviewReport(actorId, id, status, note) {
    await readAs(
      'authenticated',
      async (client) => {
        await client.query('select ai.review_report($1, $2, $3)', [id, status, note]);
      },
      actorId,
    );
  },

  async getMyUsage(actorId) {
    return readAs(
      'authenticated',
      async (client) => {
        // Claim today's free credits so the workspace balance includes them (SN-DEC-053).
        await client.query('select ai.claim_daily_free_credits()');
        const balance = await client.query<{ balance: number }>('select ai.my_credit_balance() as balance');
        const runs = await client.query(
          `select count(*)::int as runs, coalesce(sum(credit_charged), 0)::int as credits
           from ai.runs
           where account_id = $1 and started_at >= current_date::timestamptz`,
          [actorId],
        );
        const active = await client.query<{ count: number }>(
          'select count(*)::int as count from ai.credit_holds where account_id = $1 and state = $2',
          [actorId, 'held'],
        );
        const row = runs.rows[0] as Row | undefined;
        return {
          balance: int(balance.rows[0]?.balance),
          dailyCreditsUsed: int(row?.credits),
          dailyRuns: int(row?.runs),
          activeRuns: int(active.rows[0]?.count),
        } satisfies AiUsageSummary;
      },
      actorId,
    );
  },

  async getMyCredits(actorId) {
    return readAs(
      'authenticated',
      async (client) => {
        // Claim today's free credits before reading the balance and lots (SN-DEC-053).
        await client.query('select ai.claim_daily_free_credits()');
        const balance = await client.query<{ balance: number }>('select ai.my_credit_balance() as balance');
        const freeSetting = await client.query<{ amount: number }>(
          "select ai.setting_numeric('ai.daily_free_credits', 300)::int as amount",
        );
        const lots = await client.query(
          `select id, source, granted_at, expires_at, granted_credits, remaining_credits, status
           from ai.credit_lots
           where account_id = $1
           order by expires_at asc`,
          [actorId],
        );
        const holds = await client.query(
          `select run_id, amount_credits, created_at
           from ai.credit_holds
           where account_id = $1 and state = 'held'
           order by created_at asc`,
          [actorId],
        );
        return {
          balance: int(balance.rows[0]?.balance),
          dailyFreeCredits: int(freeSetting.rows[0]?.amount),
          lots: lots.rows.map((row) => {
            const record = row as Row;
            return {
              id: text(record.id),
              source: text(record.source) as AiCreditSummary['lots'][number]['source'],
              grantedAt: iso(record.granted_at) ?? new Date(0).toISOString(),
              expiresAt: iso(record.expires_at) ?? new Date(0).toISOString(),
              grantedCredits: int(record.granted_credits),
              remainingCredits: int(record.remaining_credits),
              status: text(record.status) as AiCreditSummary['lots'][number]['status'],
            };
          }),
          holds: holds.rows.map((row) => {
            const record = row as Row;
            return {
              runId: text(record.run_id),
              amountCredits: int(record.amount_credits),
              createdAt: iso(record.created_at) ?? new Date(0).toISOString(),
            };
          }),
        } satisfies AiCreditSummary;
      },
      actorId,
    );
  },

  async listMyCreditEntries(actorId, limit) {
    const bounded = Math.min(100, Math.max(1, Math.trunc(limit) || 20));
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query(
          `select id, lot_id, kind, amount_credits, run_id, reason, created_at
           from ai.credit_entries
           where account_id = $1
           order by created_at desc
           limit $2`,
          [actorId, bounded],
        );
        return result.rows.map((row) => {
          const record = row as Row;
          return {
            id: text(record.id),
            lotId: nullableText(record.lot_id),
            kind: text(record.kind),
            amountCredits: int(record.amount_credits),
            runId: nullableText(record.run_id),
            reason: nullableText(record.reason),
            createdAt: iso(record.created_at) ?? new Date(0).toISOString(),
          } satisfies AiCreditEntry;
        });
      },
      actorId,
    );
  },

  async listCreditAccounts(actorId) {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query('select * from ai.staff_credit_accounts(200)');
        return result.rows.map((row) => {
          const record = row as Row;
          return {
            accountId: text(record.account_id),
            displayName: nullableText(record.display_name),
            email: nullableText(record.email),
            balanceCredits: int(record.balance_credits),
            heldCredits: int(record.held_credits),
            liveLots: int(record.live_lots),
          } satisfies AiCreditAccountRow;
        });
      },
      actorId,
    );
  },

  async listCreditEntriesAdmin(actorId) {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query('select * from ai.staff_credit_entries(300)');
        return result.rows.map((row) => {
          const record = row as Row;
          return {
            id: text(record.id),
            accountId: text(record.account_id),
            displayName: nullableText(record.display_name),
            email: nullableText(record.email),
            lotId: nullableText(record.lot_id),
            kind: text(record.kind),
            amountCredits: int(record.amount_credits),
            orderId: nullableText(record.order_id),
            orderReference: nullableText(record.order_reference),
            runId: nullableText(record.run_id),
            reason: nullableText(record.reason),
            createdAt: iso(record.created_at) ?? new Date(0).toISOString(),
          } satisfies AiCreditAdminEntry;
        });
      },
      actorId,
    );
  },

  async listCreditSales(actorId) {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query(
          `select credit_package_id, credit_package_name,
                  count(*) filter (where state in ('paid', 'fulfilled'))::int as paid_orders,
                  count(*) filter (where state = 'refunded')::int as refunded_orders,
                  coalesce(sum(credit_credits) filter (where state in ('paid', 'fulfilled')), 0)::int as credits_sold,
                  coalesce(sum(amount_minor) filter (where state in ('paid', 'fulfilled')), 0)::bigint as revenue_minor
           from orders.orders
           where credit_package_id is not null
           group by credit_package_id, credit_package_name
           order by revenue_minor desc, credit_package_name`,
        );
        return result.rows.map((row) => {
          const record = row as Row;
          return {
            packageId: text(record.credit_package_id),
            packageName: text(record.credit_package_name),
            paidOrders: int(record.paid_orders),
            refundedOrders: int(record.refunded_orders),
            creditsSold: int(record.credits_sold),
            revenueMinor: Number(record.revenue_minor ?? 0),
          } satisfies AiCreditSale;
        });
      },
      actorId,
    );
  },

  async listUsageCost(actorId) {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query('select * from ai.staff_usage_summary(300)');
        return result.rows.map((row) => {
          const record = row as Row;
          return {
            day: text(record.day),
            modelName: text(record.model_name),
            presetKey: text(record.preset_key),
            runs: int(record.runs),
            inputTokens: int(record.input_tokens),
            outputTokens: int(record.output_tokens),
            imageUnits: int(record.image_units),
            providerCostUsdMicros: int(record.provider_cost_usd_micros),
            creditsCharged: int(record.credits_charged),
          } satisfies AiUsageCostRow;
        });
      },
      actorId,
    );
  },

  async listCostDaily(actorId) {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query('select * from ai.staff_cost_daily(366)');
        return result.rows.map((row) => {
          const record = row as Row;
          return {
            day: text(record.day),
            runs: int(record.runs),
            providerCostUsdMicros: int(record.provider_cost_usd_micros),
            providerCostMinor: int(record.provider_cost_minor),
            creditsCharged: int(record.credits_charged),
            creditRevenueMinor: int(record.credit_revenue_minor),
            marginMinor: int(record.margin_minor),
            negativeMarginRuns: int(record.negative_margin_runs),
          } satisfies AiCostDay;
        });
      },
      actorId,
    );
  },

  async listNegativeMarginRuns(actorId) {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query('select * from ai.staff_negative_margin_runs(50)');
        return result.rows.map((row) => {
          const record = row as Row;
          return {
            runId: text(record.run_id),
            startedAt: iso(record.started_at) ?? new Date(0).toISOString(),
            modelName: text(record.model_name),
            presetKey: text(record.preset_key),
            creditsCharged: int(record.credits_charged),
            providerCostUsdMicros: int(record.provider_cost_usd_micros),
            fxNgnPerUsd: Number(record.fx_ngn_per_usd ?? 0),
            marginMinor: int(record.margin_minor),
          } satisfies AiNegativeMarginRun;
        });
      },
      actorId,
    );
  },

  async getSupportDiagnostics(actorId, input) {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query<{ value: unknown }>(
          'select ai.support_diagnostics($1::uuid, $2, $3) as value',
          [input.accountId, input.ticket, input.includeContent],
        );
        return toSupportDiagnostics(result.rows[0]?.value);
      },
      actorId,
    );
  },

  async listPublicPresets() {
    return readAs('anon', async (client) => {
      const result = await client.query(
        `select key, name, description, icon_key, default_model_role, allowed_attachment_types, min_age, position
         from ai.presets where is_enabled order by position, key`,
      );
      return result.rows.map((row) => toPublicPreset(row as Row));
    });
  },

  async listConversations(actorId, input) {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query(
          'select * from ai.list_my_conversations($1, $2::timestamptz, $3::uuid)',
          [input.limit, input.beforeAt, input.beforeId],
        );
        return result.rows.map((row) => toConversationSummary(row as Row));
      },
      actorId,
    );
  },

  async createConversation(actorId, input) {
    try {
      return await readAs<AiResult<{ id: string }>>(
        'authenticated',
        async (client) => {
          const result = await client.query<{ id: string }>(
            'select ai.create_conversation($1, $2) as id',
            [input.presetKey, input.title],
          );
          return { ok: true, value: { id: result.rows[0]?.id ?? '' } };
        },
        actorId,
      );
    } catch (error) {
      return conversationFailure(error);
    }
  },

  async getConversation(actorId, id) {
    try {
      return await readAs<AiResult<AiConversationDetail>>(
        'authenticated',
        async (client) => {
          const result = await client.query<{ value: unknown }>('select ai.my_conversation($1) as value', [id]);
          const detail = toConversationDetail(result.rows[0]?.value);
          if (!detail) return { ok: false, code: 'not_found' };
          return { ok: true, value: detail };
        },
        actorId,
      );
    } catch (error) {
      return conversationFailure(error);
    }
  },

  async renameConversation(actorId, id, title) {
    try {
      return await readAs<AiResult<{ id: string; title: string }>>(
        'authenticated',
        async (client) => {
          await client.query('select ai.rename_conversation($1, $2)', [id, title]);
          return { ok: true, value: { id, title } };
        },
        actorId,
      );
    } catch (error) {
      return conversationFailure(error);
    }
  },

  async deleteConversation(actorId, id) {
    try {
      return await readAs<AiResult<{ id: string }>>(
        'authenticated',
        async (client) => {
          await client.query('select ai.delete_conversation($1)', [id]);
          return { ok: true, value: { id } };
        },
        actorId,
      );
    } catch (error) {
      return conversationFailure(error);
    }
  },

  async getConversationHistory(actorId, conversationId, limit) {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query(
          'select role, content from ai.conversation_history($1, $2)',
          [conversationId, limit],
        );
        return result.rows.map((row) => {
          const record = row as Row;
          return {
            role: text(record.role) === 'assistant' ? ('assistant' as const) : ('user' as const),
            content: text(record.content),
          };
        });
      },
      actorId,
    );
  },

  async getRunEstimate(actorId, conversationId, estimatedInputTokens) {
    try {
      return await readAs<AiResult<AiRunEstimate>>(
        'authenticated',
        async (client) => {
          const result = await client.query<{ value: unknown }>('select ai.run_estimate($1, $2) as value', [
            conversationId,
            estimatedInputTokens,
          ]);
          const estimate = toRunEstimate(result.rows[0]?.value);
          if (!estimate) return { ok: false, code: 'not_found' };
          return { ok: true, value: estimate };
        },
        actorId,
      );
    } catch (error) {
      return conversationFailure(error);
    }
  },

  async saveMessage(actorId, input) {
    try {
      return await readAs<AiResult<{ id: string }>>(
        'authenticated',
        async (client) => {
          const result = await client.query<{ id: string }>(
            'select ai.save_message($1, $2, $3, $4, $5, $6) as id',
            [
              input.conversationId,
              input.runId,
              input.role,
              input.content,
              input.tokenCount ?? null,
              input.isFlagged ?? false,
            ],
          );
          return { ok: true, value: { id: result.rows[0]?.id ?? '' } };
        },
        actorId,
      );
    } catch (error) {
      return conversationFailure(error);
    }
  },

  async recordSafetyEvent(actorId, input) {
    await readAs(
      'authenticated',
      async (client) => {
        await client.query('select ai.record_safety_event($1, $2, $3, $4)', [
          input.runId,
          input.stage,
          input.category,
          input.action,
        ]);
      },
      actorId,
    );
  },

  async saveFeedback(actorId, runId, input) {
    try {
      return await readAs<AiResult<{ id: string }>>(
        'authenticated',
        async (client) => {
          const result = await client.query<{ id: string }>(
            'select ai.save_feedback($1, $2, $3) as id',
            [runId, input.rating, input.comment],
          );
          return { ok: true, value: { id: result.rows[0]?.id ?? '' } };
        },
        actorId,
      );
    } catch (error) {
      return conversationFailure(error);
    }
  },

  async createReport(actorId, runId, input) {
    try {
      return await readAs<AiResult<{ id: string }>>(
        'authenticated',
        async (client) => {
          const result = await client.query<{ id: string }>(
            'select ai.create_report($1, $2, $3) as id',
            [runId, input.category, input.note],
          );
          return { ok: true, value: { id: result.rows[0]?.id ?? '' } };
        },
        actorId,
      );
    } catch (error) {
      return conversationFailure(error);
    }
  },

  async beginRun(actorId, input) {
    try {
      return await readAs<AiResult<AiRunContext>>(
        'authenticated',
        async (client) => {
          const started = await client.query<{ id: string }>(
            'select ai.begin_run($1, $2, null) as id',
            [input.conversationId, input.estimatedCredits],
          );
          const runId = started.rows[0]?.id;
          if (!runId) return { ok: false, code: 'refused' };
          const context = await client.query<{ ctx: unknown }>('select ai.run_context($1) as ctx', [runId]);
          const mapped = toContext(context.rows[0]?.ctx);
          if (!mapped) return { ok: false, code: 'refused' };
          return { ok: true, value: mapped };
        },
        actorId,
      );
    } catch (error) {
      return beginFailure(error);
    }
  },

  async getRunContext(actorId, runId) {
    try {
      return await readAs(
        'authenticated',
        async (client) => {
          const result = await client.query<{ ctx: unknown }>('select ai.run_context($1) as ctx', [runId]);
          return toContext(result.rows[0]?.ctx);
        },
        actorId,
      );
    } catch (error) {
      if ((error as { code?: string } | null)?.code === 'P0002') return null;
      throw error;
    }
  },

  async completeRun(actorId, runId, input: CompleteRunInput) {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query<{ charged: number }>(
          'select ai.complete_run($1, $2, $3, $4, $5, $6, $7) as charged',
          [
            runId,
            input.inputTokens,
            input.outputTokens,
            input.imageUnits,
            input.latencyMs,
            input.providerCostUsdMicros,
            input.providerRequestId,
          ],
        );
        return { charged: int(result.rows[0]?.charged) };
      },
      actorId,
    );
  },

  async failRun(actorId, runId, status, errorCode) {
    await readAs(
      'authenticated',
      async (client) => {
        await client.query('select ai.fail_run($1, $2, $3)', [runId, status, errorCode]);
      },
      actorId,
    );
  },

  async cancelRun(actorId, runId) {
    await readAs(
      'authenticated',
      async (client) => {
        await client.query('select ai.cancel_run($1)', [runId]);
      },
      actorId,
    );
  },

  async expireDueLots() {
    const result = await getPool().query<{ count: number }>('select ai.expire_due_lots() as count');
    return int(result.rows[0]?.count);
  },

  async refreshUsageDaily(day) {
    const result = await getPool().query<{ count: number }>(
      'select ai.refresh_usage_daily($1::date) as count',
      [day],
    );
    return int(result.rows[0]?.count);
  },
};

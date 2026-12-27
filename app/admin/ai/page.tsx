import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AdminPageHeader } from '@/components/admin/admin-ui';
import { canManageAi, canReadAiCredits, canReadAiSupport, canReviewAiReports } from '@/lib/admin/guard';
import { getPageActor } from '@/lib/auth/page-actor';
import {
  AI_PRESET_KEYS,
  getAiControls,
  listAiModels,
  listAiPackages,
  listAiPresets,
  listAiPrompts,
  listAiRateCard,
  listAiReports,
} from '@/modules/ai';
import {
  archivePromptAction,
  createPromptAction,
  grantCreditsAction,
  publishPromptAction,
  reviewReportAction,
  rollbackPromptAction,
  saveControlAction,
  saveModelAction,
  savePackageAction,
  savePresetAction,
  savePromptDraftAction,
  setAiFeature,
  setFxRateAction,
  setRateCardAction,
  toggleModelAction,
} from './actions';

export const metadata = { title: 'SkillNation AI · Admin' };

/**
 * AI platform console (P15-2, SN-FS-AI-001 F14, SN-FS-AIC-001 F11/F12, UI-SPEC §8).
 *
 * Administrator manages model roles, presets, prompt versions, limits and the kill switch;
 * Finance reads packages, rate card and reports without write controls; Moderator sees the safety
 * report queue. Every write calls one guarded database function with audit.
 */
export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const input = 'mt-1 w-full rounded-xl border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm placeholder:text-ink-muted';
const button =
  'rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-ink-secondary transition-colors hover:border-white/25 hover:text-ink-primary';
const section = 'rounded-2xl border border-white/10 bg-surface-raised/80 p-5';

const CONTROL_ROWS: { key: string; label: string; step: string }[] = [
  { key: 'dailySpendCapUsd', label: 'Global daily spend cap (USD)', step: '0.01' },
  { key: 'under18DailyCredits', label: 'Under-18 daily credit ceiling', step: '1' },
  { key: 'dailyFreeCredits', label: 'Daily free credits per account (1 credit = 1 second)', step: '1' },
  { key: 'holdSeconds', label: 'Hold per AI request (credits = seconds)', step: '1' },
  { key: 'marginPct', label: 'Default margin (%)', step: '0.01' },
  { key: 'fxNgnPerUsd', label: 'FX (NGN per USD)', step: '0.01' },
  { key: 'ratePerMinute', label: 'Requests per minute', step: '1' },
  { key: 'ratePerHour', label: 'Requests per hour', step: '1' },
  { key: 'ratePerDay', label: 'Requests per day', step: '1' },
  { key: 'maxActiveRuns', label: 'Active runs per account', step: '1' },
];

export default async function AdminAiPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/admin/ai');
  const manage = canManageAi(actor);
  const readCredits = canReadAiCredits(actor);
  const reviewReports = canReviewAiReports(actor);
  const readSupport = canReadAiSupport(actor);
  if (!manage && !readCredits && !reviewReports && !readSupport) redirect('/admin?error=forbidden');

  const params = await searchParams;
  const okMessage = typeof params.ok === 'string' ? params.ok : null;
  const errorMessage = typeof params.error === 'string' ? params.error : null;

  const [models, presets, prompts, controls, packages, rateCard, reports] = await Promise.all([
    manage ? listAiModels(actor.id) : Promise.resolve([]),
    manage ? listAiPresets(actor.id) : Promise.resolve([]),
    manage ? listAiPrompts(actor.id) : Promise.resolve([]),
    manage || readCredits ? getAiControls(actor.id) : Promise.resolve(null),
    readCredits ? listAiPackages(actor.id) : Promise.resolve([]),
    readCredits ? listAiRateCard(actor.id) : Promise.resolve([]),
    reviewReports ? listAiReports(actor.id) : Promise.resolve([]),
  ]);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="AI platform"
        title="SkillNation AI"
        description="Shared AI platform: model roles, presets, versioned prompts, limits, prepaid credits and safety reports. Credits are usage units only — no cash-out or transfer exists."
      />

      {okMessage && (
        <p role="status" className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          {okMessage}
        </p>
      )}
      {errorMessage && (
        <p role="alert" className="rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {errorMessage}
        </p>
      )}

      {readSupport && (
        <section className={section}>
          <h2 className="text-lg font-extrabold tracking-tight">Support diagnostics</h2>
          <p className="mt-1 text-xs text-ink-muted">
            Read account balance and run status for a support ticket, audited. Conversation content
            stays hidden unless explicitly requested.
          </p>
          <p className="mt-2 text-sm">
            <Link href="/admin/ai/support" className="font-semibold underline hover:text-ink-primary">
              Open support diagnostics →
            </Link>
          </p>
        </section>
      )}

      {controls && (
        <section className={section}>
          <h2 className="text-lg font-extrabold tracking-tight">Kill switch and limits</h2>
          <p className="mt-1 text-sm text-ink-secondary">
            <code>feature_ai</code> is currently{' '}
            <strong>{controls.featureAi ? 'ON' : 'OFF'}</strong>. AI routes answer 404 while it is off.
          </p>
          {manage && (
            <form action={setAiFeature} className="mt-3 flex flex-wrap items-end gap-2">
              <label className="text-xs">
                Kill switch
                <select name="enabled" className={input} defaultValue={controls.featureAi ? 'true' : 'false'}>
                  <option value="false">Off</option>
                  <option value="true">On</option>
                </select>
              </label>
              <button className={button} type="submit">
                Save switch
              </button>
            </form>
          )}
          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {CONTROL_ROWS.map((row) => {
              const value =
                row.key === 'dailySpendCapUsd'
                  ? controls.dailySpendCapUsd
                  : row.key === 'under18DailyCredits'
                    ? controls.under18DailyCredits
                    : row.key === 'dailyFreeCredits'
                      ? controls.dailyFreeCredits
                      : row.key === 'holdSeconds'
                        ? controls.holdSeconds
                        : row.key === 'marginPct'
                      ? controls.marginPct
                      : row.key === 'fxNgnPerUsd'
                        ? controls.fxNgnPerUsd
                        : row.key === 'ratePerMinute'
                          ? controls.ratePerMinute
                          : row.key === 'ratePerHour'
                            ? controls.ratePerHour
                            : row.key === 'ratePerDay'
                              ? controls.ratePerDay
                              : controls.maxActiveRuns;
              return (
                <div key={row.key} className="rounded-xl border border-white/10 bg-white/[0.02] p-2">
                  <p className="text-xs font-medium">{row.label}</p>
                  <p className="text-xs text-ink-muted">Current: {value}</p>
                  {manage && (
                    <form action={saveControlAction} className="mt-1 flex items-end gap-1">
                      <input type="hidden" name="key" value={row.key} />
                      <input
                        type="number"
                        name="value"
                        step={row.step}
                        min="0"
                        defaultValue={String(value)}
                        aria-label={row.label}
                        className={input}
                      />
                      <button className={button} type="submit">
                        Set
                      </button>
                    </form>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {manage && (
        <>
          <section className={section}>
            <h2 className="text-lg font-extrabold tracking-tight">Model roles</h2>
            <p className="mt-1 text-xs text-ink-muted">
              Model IDs and prices are configuration; a change applies to new runs and is audited.
              No model call is made from this console.
            </p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs text-ink-muted">
                  <tr>
                    <th scope="col" className="py-1 pr-3">Role</th>
                    <th scope="col" className="py-1 pr-3">Provider</th>
                    <th scope="col" className="py-1 pr-3">Model ID</th>
                    <th scope="col" className="py-1 pr-3">Prices (USD / 1M)</th>
                    <th scope="col" className="py-1 pr-3">State</th>
                    <th scope="col" className="py-1">Switch</th>
                  </tr>
                </thead>
                <tbody>
                  {models.map((model) => (
                    <tr key={model.id} className="border-t border-white/10">
                      <td className="py-1 pr-3">{model.role}</td>
                      <td className="py-1 pr-3">{model.provider}</td>
                      <td className="py-1 pr-3">{model.modelId}</td>
                      <td className="py-1 pr-3">
                        in ${model.inputUsdPerMillion} / out ${model.outputUsdPerMillion}
                        {model.imageUsdPerUnit !== null ? ` / image $${model.imageUsdPerUnit}` : ''}
                      </td>
                      <td className="py-1 pr-3">{model.isEnabled ? 'Enabled' : 'Disabled'}</td>
                      <td className="py-1">
                        <form action={toggleModelAction}>
                          <input type="hidden" name="id" value={model.id} />
                          <input type="hidden" name="enabled" value={model.isEnabled ? 'false' : 'true'} />
                          <button className={button} type="submit">
                            {model.isEnabled ? 'Disable' : 'Enable'}
                          </button>
                        </form>
                      </td>
                    </tr>
                  ))}
                  {models.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-2 text-sm text-ink-muted">
                        No model roles yet. Add one below.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <form action={saveModelAction} className="mt-4 grid gap-2 sm:grid-cols-3">
              <label className="text-xs">
                Role
                <select name="role" className={input} required>
                  <option value="fast_text">fast_text</option>
                  <option value="reasoning_text">reasoning_text</option>
                  <option value="vision">vision</option>
                  <option value="image">image</option>
                </select>
              </label>
              <label className="text-xs">
                Provider
                <select name="provider" className={input} required>
                  <option value="openai">openai</option>
                  <option value="gemini">gemini</option>
                </select>
              </label>
              <label className="text-xs">
                Model ID
                <input name="modelId" required minLength={2} maxLength={120} className={input} />
              </label>
              <label className="text-xs">
                Display name
                <input name="displayName" required minLength={2} maxLength={120} className={input} />
              </label>
              <label className="text-xs">
                Context window
                <input name="contextWindow" type="number" min={1000} required className={input} />
              </label>
              <label className="text-xs">
                Max output tokens
                <input name="maxOutputTokens" type="number" min={1} required className={input} />
              </label>
              <label className="text-xs">
                Input USD / 1M
                <input name="inputUsdPerMillion" type="number" step="0.0001" min={0} required className={input} />
              </label>
              <label className="text-xs">
                Output USD / 1M
                <input name="outputUsdPerMillion" type="number" step="0.0001" min={0} required className={input} />
              </label>
              <label className="text-xs">
                Image USD / unit
                <input name="imageUsdPerUnit" type="number" step="0.0001" min={0} className={input} />
              </label>
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" name="isEnabled" value="true" />
                Enabled
              </label>
              <div className="sm:col-span-3">
                <button className={button} type="submit">
                  Save model role
                </button>
              </div>
            </form>
          </section>

          <section className={section}>
            <h2 className="text-lg font-extrabold tracking-tight">Presets</h2>
            <p className="mt-1 text-xs text-ink-muted">
              One orchestrator serves every preset. Limits, minimum age and attachment types are
              server-side.
            </p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs text-ink-muted">
                  <tr>
                    <th scope="col" className="py-1 pr-3">Key</th>
                    <th scope="col" className="py-1 pr-3">Name</th>
                    <th scope="col" className="py-1 pr-3">Role</th>
                    <th scope="col" className="py-1 pr-3">Limits (in / out)</th>
                    <th scope="col" className="py-1 pr-3">Min age</th>
                    <th scope="col" className="py-1">State</th>
                  </tr>
                </thead>
                <tbody>
                  {presets.map((preset) => (
                    <tr key={preset.id} className="border-t border-white/10">
                      <td className="py-1 pr-3">{preset.key}</td>
                      <td className="py-1 pr-3">{preset.name}</td>
                      <td className="py-1 pr-3">{preset.defaultModelRole}</td>
                      <td className="py-1 pr-3">
                        {preset.maxInputTokens} / {preset.maxOutputTokens}
                      </td>
                      <td className="py-1 pr-3">{preset.minAge}</td>
                      <td className="py-1">{preset.isEnabled ? 'Enabled' : 'Disabled'}</td>
                    </tr>
                  ))}
                  {presets.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-2 text-sm text-ink-muted">
                        No presets yet. Add one below.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <form action={savePresetAction} className="mt-4 grid gap-2 sm:grid-cols-3">
              <label className="text-xs">
                Key
                <select name="key" className={input} required>
                  {AI_PRESET_KEYS.map((key) => (
                    <option key={key} value={key}>
                      {key}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs">
                Name
                <input name="name" required minLength={2} maxLength={80} className={input} />
              </label>
              <label className="text-xs">
                Default model role
                <select name="defaultModelRole" className={input} required>
                  <option value="fast_text">fast_text</option>
                  <option value="reasoning_text">reasoning_text</option>
                  <option value="vision">vision</option>
                  <option value="image">image</option>
                </select>
              </label>
              <label className="text-xs sm:col-span-3">
                Description
                <textarea name="description" required minLength={10} maxLength={320} rows={2} className={input} />
              </label>
              <label className="text-xs">
                Icon key
                <input name="iconKey" maxLength={40} className={input} />
              </label>
              <label className="text-xs">
                Max input tokens
                <input name="maxInputTokens" type="number" min={100} required className={input} />
              </label>
              <label className="text-xs">
                Max output tokens
                <input name="maxOutputTokens" type="number" min={1} required className={input} />
              </label>
              <label className="text-xs">
                Attachment types (comma list)
                <input name="allowedAttachmentTypes" placeholder="pdf, docx" className={input} />
              </label>
              <label className="text-xs">
                Minimum age
                <input name="minAge" type="number" min={13} max={18} defaultValue={13} className={input} />
              </label>
              <label className="text-xs">
                Position
                <input name="position" type="number" min={0} defaultValue={0} className={input} />
              </label>
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" name="isEnabled" value="true" />
                Enabled
              </label>
              <div className="sm:col-span-3">
                <button className={button} type="submit">
                  Save preset
                </button>
              </div>
            </form>
          </section>

          <section className={section}>
            <h2 className="text-lg font-extrabold tracking-tight">Prompts</h2>
            <p className="mt-1 text-xs text-ink-muted">
              Versioned and staff-only. A version needs a test record before publish; rollback
              creates a new version. Prompt text is never returned by a public API.
            </p>
            <form action={createPromptAction} className="mt-3 flex flex-wrap items-end gap-2">
              <label className="text-xs">
                Preset
                <select name="presetKey" className={input} required>
                  {presets.map((preset) => (
                    <option key={preset.id} value={preset.key}>
                      {preset.key}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs">
                Prompt name
                <input name="name" required minLength={2} maxLength={120} className={input} />
              </label>
              <button className={button} type="submit">
                Create prompt
              </button>
            </form>
            {prompts.map((prompt) => (
              <div key={prompt.id} className="mt-4 rounded-xl border border-white/10 bg-white/[0.02] p-3">
                <p className="text-sm font-semibold">
                  {prompt.name} <span className="text-xs text-ink-muted">({prompt.presetKey})</span>
                </p>
                <ul className="mt-2 space-y-1 text-xs">
                  {prompt.versions.map((version) => (
                    <li key={version.id} className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-1">
                      <span className="font-medium">v{version.version}</span>
                      <span>{version.status}</span>
                      <span className="text-ink-muted">{version.changeNote}</span>
                      {version.status === 'draft' && (
                        <form action={publishPromptAction}>
                          <input type="hidden" name="versionId" value={version.id} />
                          <button className={button} type="submit">
                            Publish
                          </button>
                        </form>
                      )}
                      {version.status !== 'archived' && (
                        <form action={archivePromptAction}>
                          <input type="hidden" name="versionId" value={version.id} />
                          <button className={button} type="submit">
                            Archive
                          </button>
                        </form>
                      )}
                      {version.status === 'archived' && (
                        <form action={rollbackPromptAction} className="flex items-end gap-1">
                          <input type="hidden" name="promptId" value={prompt.id} />
                          <input type="hidden" name="toVersionId" value={version.id} />
                          <input
                            name="testRecord"
                            placeholder='{"cases":5}'
                            aria-label="Rollback test record JSON"
                            className="rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1 text-xs"
                          />
                          <button className={button} type="submit">
                            Roll back
                          </button>
                        </form>
                      )}
                    </li>
                  ))}
                </ul>
                <form action={savePromptDraftAction} className="mt-3 grid gap-2">
                  <input type="hidden" name="promptId" value={prompt.id} />
                  <label className="text-xs">
                    New draft content
                    <textarea name="content" required minLength={10} rows={3} className={input} />
                  </label>
                  <label className="text-xs">
                    Change note
                    <input name="changeNote" required minLength={3} maxLength={500} className={input} />
                  </label>
                  <label className="text-xs">
                    Test record (JSON)
                    <input name="testRecord" placeholder='{"cases":5}' className={input} />
                  </label>
                  <div>
                    <button className={button} type="submit">
                      Save draft
                    </button>
                  </div>
                </form>
              </div>
            ))}
          </section>
        </>
      )}

      {(readCredits || manage) && (
        <section className={section}>
          <h2 className="text-lg font-extrabold tracking-tight">AI credits</h2>
          <p className="mt-1 text-xs text-ink-muted">
            1 credit = 1 second of AI answer time and ₦1.00 of prepaid AI usage value. Every lot
            expires 12 months after grant. There is no cash-out or transfer path.
          </p>
          <p className="mt-2 text-sm">
            <Link href="/admin/ai/credits" className="font-semibold underline hover:text-ink-primary">
              Open credit ledger, package sales and cost view →
            </Link>
          </p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-ink-muted">
                <tr>
                  <th scope="col" className="py-1 pr-3">Package</th>
                  <th scope="col" className="py-1 pr-3">Credits</th>
                  <th scope="col" className="py-1 pr-3">Price</th>
                  <th scope="col" className="py-1">State</th>
                </tr>
              </thead>
              <tbody>
                {packages.map((pkg) => (
                  <tr key={pkg.id} className="border-t border-white/10">
                    <td className="py-1 pr-3">{pkg.name}</td>
                    <td className="py-1 pr-3">{pkg.credits.toLocaleString('en-NG')}</td>
                    <td className="py-1 pr-3">₦{(pkg.priceMinor / 100).toLocaleString('en-NG')}</td>
                    <td className="py-1">{pkg.isActive ? 'Active' : 'Inactive'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {manage && (
            <form action={savePackageAction} className="mt-3 grid gap-2 sm:grid-cols-3">
              <label className="text-xs">
                Package ID (blank for new)
                <input name="id" className={input} />
              </label>
              <label className="text-xs">
                Name
                <input name="name" required minLength={2} maxLength={80} className={input} />
              </label>
              <label className="text-xs">
                Credits
                <input name="credits" type="number" min={1} required className={input} />
              </label>
              <label className="text-xs">
                Price in kobo
                <input name="priceMinor" type="number" min={1} required className={input} />
              </label>
              <label className="text-xs">
                Position
                <input name="position" type="number" min={0} defaultValue={0} className={input} />
              </label>
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" name="isActive" value="true" />
                Active for sale
              </label>
              <div className="sm:col-span-3">
                <button className={button} type="submit">
                  Save package
                </button>
              </div>
            </form>
          )}

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-ink-muted">
                <tr>
                  <th scope="col" className="py-1 pr-3">Rate card model</th>
                  <th scope="col" className="py-1 pr-3">Effective</th>
                  <th scope="col" className="py-1 pr-3">Credits / 1k in / out</th>
                  <th scope="col" className="py-1 pr-3">Margin</th>
                  <th scope="col" className="py-1">FX</th>
                </tr>
              </thead>
              <tbody>
                {rateCard.map((row) => (
                  <tr key={row.id} className="border-t border-white/10">
                    <td className="py-1 pr-3">{row.modelLabel ?? row.modelId}</td>
                    <td className="py-1 pr-3">{row.effectiveFrom.slice(0, 10)}</td>
                    <td className="py-1 pr-3">
                      {row.inputCreditsPer1k} / {row.outputCreditsPer1k}
                    </td>
                    <td className="py-1 pr-3">{row.marginPct}%</td>
                    <td className="py-1">₦{row.fxNgnPerUsd}/$</td>
                  </tr>
                ))}
                {rateCard.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-2 text-sm text-ink-muted">
                      No rate card rows yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {manage && (
            <form action={setRateCardAction} className="mt-3 grid gap-2 sm:grid-cols-4">
              <label className="text-xs">
                Model
                <select name="modelId" className={input} required>
                  {models.map((model) => (
                    <option key={model.id} value={model.id}>
                      {model.displayName} ({model.role})
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs">
                Effective from (ISO)
                <input name="effectiveFrom" placeholder={new Date().toISOString()} className={input} />
              </label>
              <label className="text-xs">
                Input credits / 1k
                <input name="inputCreditsPer1k" type="number" step="0.0001" min={0} required className={input} />
              </label>
              <label className="text-xs">
                Output credits / 1k
                <input name="outputCreditsPer1k" type="number" step="0.0001" min={0} required className={input} />
              </label>
              <label className="text-xs">
                Image credits / unit
                <input name="imageCreditsPerUnit" type="number" step="0.0001" min={0} className={input} />
              </label>
              <label className="text-xs">
                Margin %
                <input name="marginPct" type="number" step="0.01" min={0} max={500} defaultValue={50} required className={input} />
              </label>
              <label className="text-xs">
                FX NGN / USD
                <input name="fxNgnPerUsd" type="number" step="0.01" min={0.01} defaultValue={1600} required className={input} />
              </label>
              <div className="flex items-end">
                <button className={button} type="submit">
                  Save rate card
                </button>
              </div>
            </form>
          )}
          {manage && (
            <form action={setFxRateAction} className="mt-2 flex flex-wrap items-end gap-2">
              <label className="text-xs">
                FX rate (NGN per USD)
                <input name="ngnPerUsd" type="number" step="0.01" min={0.01} required className={input} />
              </label>
              <label className="text-xs">
                Effective from (ISO)
                <input name="effectiveFrom" placeholder={new Date().toISOString()} className={input} />
              </label>
              <button className={button} type="submit">
                Save FX
              </button>
            </form>
          )}
          {manage && (
            <form action={grantCreditsAction} className="mt-4 grid gap-2 border-t border-white/10 pt-3 sm:grid-cols-3">
              <label className="text-xs">
                Account ID
                <input name="accountId" required className={input} />
              </label>
              <label className="text-xs">
                Type
                <select name="mode" className={input}>
                  <option value="promotional">Promotional credits</option>
                  <option value="adjustment">Adjustment credit</option>
                </select>
              </label>
              <label className="text-xs">
                Credits
                <input name="credits" type="number" min={1} required className={input} />
              </label>
              <label className="text-xs">
                Reason (required)
                <input name="reason" required minLength={3} className={input} />
              </label>
              <label className="text-xs">
                Idempotency key
                <input name="idempotencyKey" required minLength={3} className={input} />
              </label>
              <div className="flex items-end">
                <button className={button} type="submit">
                  Record credits
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {reviewReports && (
        <section className={section}>
          <h2 className="text-lg font-extrabold tracking-tight">Safety reports</h2>
          <p className="mt-1 text-xs text-ink-muted">
            Reported responses with run id, category and note. Review, action or dismiss with a
            resolution note.
          </p>
          <div className="mt-3 space-y-2">
            {reports.map((report) => (
              <div key={report.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-3 text-sm">
                <p className="font-medium">
                  {report.category} · {report.status}
                </p>
                <p className="text-xs text-ink-muted">
                  Run {report.runId} · opened {report.createdAt.slice(0, 10)}
                </p>
                {report.note && <p className="mt-1 text-xs">{report.note}</p>}
                {report.status === 'open' && (
                  <form action={reviewReportAction} className="mt-2 flex flex-wrap items-end gap-2">
                    <input type="hidden" name="reportId" value={report.id} />
                    <label className="text-xs">
                      Resolution
                      <select name="status" className={input}>
                        <option value="reviewed">Reviewed</option>
                        <option value="actioned">Actioned</option>
                        <option value="dismissed">Dismissed</option>
                      </select>
                    </label>
                    <label className="text-xs">
                      Note
                      <input name="note" required minLength={3} className={input} />
                    </label>
                    <button className={button} type="submit">
                      Save review
                    </button>
                  </form>
                )}
              </div>
            ))}
            {reports.length === 0 && <p className="text-sm text-ink-muted">No reports yet.</p>}
          </div>
        </section>
      )}

      <p className="text-xs text-ink-muted">
        <Link href="/admin" className="hover:text-ink-primary">
          ← Back to admin overview
        </Link>
      </p>
    </div>
  );
}

import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AdminPageHeader } from '@/components/admin/admin-ui';
import { canReadAiSupport } from '@/lib/admin/guard';
import { getPageActor } from '@/lib/auth/page-actor';
import { formatInstant } from '@/lib/time/format';
import { pageTimeZone } from '@/lib/time/server';
import { getAiSupportDiagnostics } from '@/modules/ai';

export const metadata = { title: 'Support diagnostics · AI · Admin' };

/**
 * `/admin/ai/support` (P15-6 follow-up, SN-FS-AI-001 F20, SN-FS-AIC-001 F14, SN-TEST-279).
 *
 * Read-only support diagnostics for a ticket. Shows account balance, live lots, recent credit
 * entries and recent run status. Conversation content is hidden unless the caller explicitly asks
 * for it; both the read and the content view write an audit entry in the database. No write
 * control exists on this screen.
 */
export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const TH = 'px-3 py-2 text-left';
const TD = 'px-3 py-2';
const input = 'mt-1 w-full rounded-xl border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm placeholder:text-ink-muted';
const button =
  'rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-ink-secondary transition-colors hover:border-white/25 hover:text-ink-primary';

function dateTime(iso: string | null, timeZone: string | null): string {
  if (!iso) return '—';
  return formatInstant(
    iso,
    { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' },
    'en-GB',
    timeZone,
  );
}

function credits(value: number): string {
  return new Intl.NumberFormat('en-NG').format(value);
}

export default async function AdminAiSupportPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/admin/ai/support');
  if (!canReadAiSupport(actor)) redirect('/admin?error=forbidden');
  const timeZone = await pageTimeZone();

  const params = await searchParams;
  const first = (key: string): string => {
    const value = params[key];
    return typeof value === 'string' ? value : '';
  };
  const accountId = first('accountId').trim();
  const ticket = first('ticket').trim();
  const includeContent = first('includeContent') === 'true';
  const submitted = accountId !== '' || ticket !== '';

  const result = submitted
    ? await getAiSupportDiagnostics(actor.id, { accountId, ticket, includeContent })
    : null;
  const diagnostics = result && result.ok ? result.value : null;

  return (
    <div className="space-y-8">
      <div>
        <Link href="/admin/ai" className="text-sm text-ink-secondary hover:text-ink-primary">
          ← SkillNation AI console
        </Link>
        <div className="mt-4">
          <AdminPageHeader
            eyebrow="AI platform"
            title="Support diagnostics"
            description="Read account credit balance, recent entries and run status for a support ticket. Every read is audited. Conversation content is hidden unless you explicitly request it, and that view writes a separate audit entry. This screen only reads; it changes nothing."
          />
        </div>
      </div>

      <section className="rounded-2xl border border-white/10 bg-surface-raised/80 p-5">
        <h2 className="text-lg font-extrabold tracking-tight">Open a ticket</h2>
        <form method="get" action="/admin/ai/support" className="mt-3 grid gap-3 sm:grid-cols-3">
          <label className="text-xs">
            Account ID
            <input name="accountId" required defaultValue={accountId} className={input} />
          </label>
          <label className="text-xs">
            Ticket reference
            <input name="ticket" required minLength={3} maxLength={120} defaultValue={ticket} className={input} />
          </label>
          <label className="flex items-end gap-2 pb-2 text-xs">
            <input type="checkbox" name="includeContent" value="true" defaultChecked={includeContent} />
            Include conversation content (audited)
          </label>
          <div className="sm:col-span-3">
            <button className={button} type="submit">
              Read diagnostics
            </button>
          </div>
        </form>
      </section>

      {result && !result.ok && (
        <p role="alert" className="rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {result.message ?? 'The diagnostics read failed.'}
        </p>
      )}

      {diagnostics && (
        <>
          <section className="rounded-2xl border border-white/10 bg-surface-raised/80 p-5">
            <h2 className="text-lg font-extrabold tracking-tight">Account</h2>
            <p className="mt-2 text-sm">
              {diagnostics.account.displayName ?? 'Unnamed account'}
              {diagnostics.account.email ? ` (${diagnostics.account.email})` : ''}
            </p>
            <p className="font-mono text-xs text-ink-muted">{diagnostics.account.id}</p>
            <p className="mt-1 text-xs text-ink-muted">
              Status: {diagnostics.account.status} · email {diagnostics.account.emailVerified ? 'verified' : 'not verified'}
            </p>
            <dl className="mt-4 grid gap-3 sm:grid-cols-3">
              <div>
                <dt className="text-xs text-ink-muted">Spendable credits</dt>
                <dd className="text-xl font-semibold">{credits(diagnostics.balanceCredits)}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Held credits</dt>
                <dd className="text-xl font-semibold">{credits(diagnostics.heldCredits)}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Live lots</dt>
                <dd className="text-xl font-semibold">{diagnostics.liveLots}</dd>
              </div>
            </dl>
          </section>

          <section>
            <h2 className="text-lg font-extrabold tracking-tight">Live credit lots</h2>
            <div className="mt-3 overflow-x-auto rounded-2xl border border-white/10 bg-surface-raised/80">
              <table className="w-full text-sm">
                <caption className="sr-only">Live credit lots with expiry and remaining credits</caption>
                <thead className="bg-white/5 text-xs uppercase tracking-wide text-ink-muted">
                  <tr>
                    <th scope="col" className={TH}>Expires</th>
                    <th scope="col" className={TH}>Source</th>
                    <th scope="col" className={TH}>Remaining credits</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {diagnostics.lots.map((lot) => (
                    <tr key={lot.id}>
                      <td className={TD}>{dateTime(lot.expiresAt, timeZone)}</td>
                      <td className={`${TD} capitalize`}>{lot.source}</td>
                      <td className={TD}>{credits(lot.remainingCredits)}</td>
                    </tr>
                  ))}
                  {diagnostics.lots.length === 0 && (
                    <tr>
                      <td colSpan={3} className="px-3 py-4 text-center text-ink-secondary">
                        No live credit lots.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section>
            <h2 className="text-lg font-extrabold tracking-tight">Recent credit entries</h2>
            <div className="mt-3 overflow-x-auto rounded-2xl border border-white/10 bg-surface-raised/80">
              <table className="w-full text-sm">
                <caption className="sr-only">Recent credit entries for the account</caption>
                <thead className="bg-white/5 text-xs uppercase tracking-wide text-ink-muted">
                  <tr>
                    <th scope="col" className={TH}>When</th>
                    <th scope="col" className={TH}>Entry</th>
                    <th scope="col" className={TH}>Credits</th>
                    <th scope="col" className={TH}>Order / run</th>
                    <th scope="col" className={TH}>Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {diagnostics.entries.map((entry) => (
                    <tr key={entry.id}>
                      <td className={`${TD} whitespace-nowrap text-xs text-ink-muted`}>{dateTime(entry.createdAt, timeZone)}</td>
                      <td className={`${TD} capitalize`}>{entry.kind.replace(/_/g, ' ')}</td>
                      <td className={TD}>{credits(entry.amountCredits)}</td>
                      <td className={`${TD} font-mono text-xs`}>
                        {entry.orderReference ?? (entry.runId ? entry.runId.slice(0, 8) : '—')}
                      </td>
                      <td className={TD}>{entry.reason ?? '—'}</td>
                    </tr>
                  ))}
                  {diagnostics.entries.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-3 py-4 text-center text-ink-secondary">
                        No credit entries.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section>
            <h2 className="text-lg font-extrabold tracking-tight">Recent runs</h2>
            <p className="mt-1 text-xs text-ink-muted">
              Status, tokens, credits and provider cost only. No message or prompt text.
            </p>
            <div className="mt-3 overflow-x-auto rounded-2xl border border-white/10 bg-surface-raised/80">
              <table className="w-full text-sm">
                <caption className="sr-only">Recent AI runs with status, model, preset and credits</caption>
                <thead className="bg-white/5 text-xs uppercase tracking-wide text-ink-muted">
                  <tr>
                    <th scope="col" className={TH}>Started</th>
                    <th scope="col" className={TH}>Run</th>
                    <th scope="col" className={TH}>Status</th>
                    <th scope="col" className={TH}>Preset / model</th>
                    <th scope="col" className={TH}>Tokens in / out</th>
                    <th scope="col" className={TH}>Credits</th>
                    <th scope="col" className={TH}>Provider cost</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {diagnostics.runs.map((run) => (
                    <tr key={run.id}>
                      <td className={`${TD} whitespace-nowrap text-xs text-ink-muted`}>{dateTime(run.startedAt, timeZone)}</td>
                      <td className={`${TD} font-mono text-xs`}>{run.id.slice(0, 8)}</td>
                      <td className={TD}>
                        {run.status}
                        {run.errorCode ? ` (${run.errorCode})` : ''}
                      </td>
                      <td className={TD}>
                        {run.presetKey} / {run.modelName}
                      </td>
                      <td className={TD}>
                        {run.inputTokens ?? '—'} / {run.outputTokens ?? '—'}
                      </td>
                      <td className={TD}>{run.creditsCharged ?? '—'}</td>
                      <td className={TD}>
                        {run.providerCostUsdMicros === null
                          ? '—'
                          : `$${(run.providerCostUsdMicros / 1_000_000).toFixed(4)}`}
                      </td>
                    </tr>
                  ))}
                  {diagnostics.runs.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-3 py-4 text-center text-ink-secondary">
                        No AI runs.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {diagnostics.content !== null && (
            <section>
              <h2 className="text-lg font-extrabold tracking-tight">Conversation content</h2>
              <p className="mt-1 text-xs text-ink-muted">
                Shown only because content was requested. This view was written to the audit log.
              </p>
              <ul className="mt-3 space-y-2">
                {diagnostics.content.map((message) => (
                  <li key={message.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-3 text-sm">
                    <p className="text-xs text-ink-muted">
                      {message.role} · {dateTime(message.createdAt, timeZone)} · conversation {message.conversationId.slice(0, 8)}
                      {message.isFlagged ? ' · flagged' : ''}
                    </p>
                    <p className="mt-1 whitespace-pre-wrap">{message.content}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {diagnostics.content !== null && diagnostics.content.length === 0 && (
            <p className="text-sm text-ink-secondary">No messages on this account.</p>
          )}

          <p className="text-xs text-ink-muted">
            Balance and credit amounts are usage units: 1 credit = ₦1.00 of prepaid AI usage value.
          </p>
        </>
      )}
    </div>
  );
}

import Link from 'next/link';
import {
  disqualifyReferralAttribution,
  revokeReferralUnlockAction,
  saveReferralThreshold,
  turnOffReferralGating,
} from '@/app/admin/referrals/actions';
import { AdminPageHeader } from '@/components/admin/admin-ui';
import type {
  ReferralAdminCourse,
  ReferralAdminUnlock,
  ReferralSignal,
  SignalName,
} from '@/modules/referrals';

/**
 * The referral console (P12-1 D10, F10/F11/F13/F14, SN-API-114).
 *
 * Three lists and five writes. A signal is an observation, so its row carries the decision, not a
 * punishment (D11); a threshold change is bounded by the form and again by the database; and both
 * revocation and disqualification need a reason, because the learner is told what it was.
 */
const SIGNAL_LABEL: Record<SignalName, string> = {
  same_network_cluster: 'Same network',
  disposable_domain: 'Disposable address',
  burst_signups: 'Burst sign-ups',
  no_activity: 'No lesson activity',
};

function stamp(iso: string | null): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

export function ReferralConsole({
  signals,
  courses,
  unlocks,
  unavailable,
  ok,
  error,
}: {
  signals: ReferralSignal[];
  courses: ReferralAdminCourse[];
  unlocks: ReferralAdminUnlock[];
  unavailable: boolean;
  ok?: string;
  error?: string;
}) {
  return (
    <>
      <AdminPageHeader
        title="Referrals"
        description="Thresholds, gating and the fraud review list. A signal is an observation: no referral is disqualified and no unlock is revoked until a reviewer decides."
      />

      {(ok || error) && (
        <p
          role={error ? 'alert' : 'status'}
          className={`mt-4 rounded-2xl border px-4 py-3 text-sm ${
            error
              ? 'border-red-500/40 bg-red-500/10 text-red-200'
              : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
          }`}
        >
          {error ?? ok}
        </p>
      )}

      {unavailable && (
        <p className="mt-4 rounded-2xl border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-sm text-amber-200">
          One of the lists could not be read. Reload the page; if it fails again the referral service
          is unavailable.
        </p>
      )}

      <section className="mt-8">
        <h2 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight">
          <span aria-hidden="true" className="h-1.5 w-8 rounded-full bg-ember-gradient" />
          Courses
        </h2>
        <p className="mt-1 text-sm text-ink-secondary">
          The threshold is the number of qualified referrals a course needs. Turning gating off makes
          it free for everyone and cannot be undone.
        </p>
        <div
          role="region"
          aria-label="Referral courses"
          tabIndex={0}
          className="mt-4 overflow-x-auto rounded-2xl border border-white/10 bg-surface-raised/80"
        >
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Free-referral courses with thresholds and gating</caption>
            <thead className="bg-white/5 text-xs uppercase tracking-wide text-ink-muted">
              <tr>
                <th scope="col" className="px-4 py-3">Course</th>
                <th scope="col" className="px-4 py-3">Qualified</th>
                <th scope="col" className="px-4 py-3">Unlocks</th>
                <th scope="col" className="px-4 py-3">Threshold</th>
                <th scope="col" className="px-4 py-3">Gating</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {courses.map((course) => (
                <tr key={course.courseId} className="align-top">
                  <td className="px-4 py-3">
                    <Link className="font-medium hover:text-ink-primary" href={`/courses/${course.slug}`}>
                      {course.title}
                    </Link>
                    <p className="text-xs text-ink-muted">{course.slug}</p>
                  </td>
                  <td className="px-4 py-3">{course.qualifiedTotal}</td>
                  <td className="px-4 py-3">{course.unlockTotal}</td>
                  <td className="px-4 py-3">
                    <form action={saveReferralThreshold} className="flex items-center gap-2">
                      <input type="hidden" name="courseId" value={course.courseId} />
                      <label className="text-xs">
                        <span className="sr-only">Threshold for {course.title}</span>
                        <input
                          className="input w-20 !py-1.5"
                          name="threshold"
                          type="number"
                          min={1}
                          max={1000}
                          required
                          defaultValue={course.threshold}
                        />
                      </label>
                      <button className="btn-ghost !py-1.5 text-xs" type="submit">
                        Save
                      </button>
                    </form>
                  </td>
                  <td className="px-4 py-3">
                    <form action={turnOffReferralGating}>
                      <input type="hidden" name="courseId" value={course.courseId} />
                      <button className="btn-ghost !py-1.5 text-xs" type="submit">
                        Make free
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
              {courses.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-ink-secondary">
                    No course uses referral gating.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-10">
        <h2 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight">
          <span aria-hidden="true" className="h-1.5 w-8 rounded-full bg-ember-gradient" />
          Fraud signals
        </h2>
        <p className="mt-1 text-sm text-ink-secondary">
          Unreviewed first. Disqualifying a referral stops it counting toward a course; an unlock that
          was already granted stays until it is revoked below.
        </p>
        <div
          role="region"
          aria-label="Fraud signals"
          tabIndex={0}
          className="mt-4 overflow-x-auto rounded-2xl border border-white/10 bg-surface-raised/80"
        >
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Referral fraud signals with the attribution they belong to</caption>
            <thead className="bg-white/5 text-xs uppercase tracking-wide text-ink-muted">
              <tr>
                <th scope="col" className="px-4 py-3">Signal</th>
                <th scope="col" className="px-4 py-3">Referrer</th>
                <th scope="col" className="px-4 py-3">Referred</th>
                <th scope="col" className="px-4 py-3">Course</th>
                <th scope="col" className="px-4 py-3">State</th>
                <th scope="col" className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {signals.map((signal) => (
                <tr key={signal.id} className="align-top">
                  <td className="px-4 py-3">
                    <p className="font-medium">{SIGNAL_LABEL[signal.signal]}</p>
                    <p className="text-xs text-ink-muted">{stamp(signal.createdAt)}</p>
                    {signal.reviewedAt && (
                      <p className="text-xs text-emerald-300">Reviewed {stamp(signal.reviewedAt)}</p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <p>{signal.referrerName}</p>
                    <p className="text-xs text-ink-muted">{signal.referrerEmail}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p>{signal.referredName}</p>
                    <p className="text-xs text-ink-muted">{signal.referredEmail}</p>
                  </td>
                  <td className="px-4 py-3">
                    {signal.courseSlug ? (
                      <Link className="hover:text-ink-primary" href={`/courses/${signal.courseSlug}`}>
                        {signal.courseTitle}
                      </Link>
                    ) : (
                      <span className="text-ink-muted">No course</span>
                    )}
                  </td>
                  <td className="px-4 py-3 capitalize">{signal.attributionState}</td>
                  <td className="px-4 py-3">
                    {(signal.attributionState === 'pending' ||
                      signal.attributionState === 'qualified') && (
                      <form action={disqualifyReferralAttribution} className="flex flex-col gap-2">
                        <input type="hidden" name="attributionId" value={signal.attributionId} />
                        <label className="text-xs">
                          <span className="sr-only">Reason for disqualification</span>
                          <input
                            className="input w-full !py-1.5"
                            name="reason"
                            required
                            minLength={3}
                            maxLength={500}
                            placeholder="Reason"
                          />
                        </label>
                        <button className="btn-ghost !py-1.5 text-xs" type="submit">
                          Disqualify
                        </button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
              {signals.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-ink-secondary">
                    No fraud signals have been recorded.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-10">
        <h2 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight">
          <span aria-hidden="true" className="h-1.5 w-8 rounded-full bg-ember-gradient" />
          Unlocks
        </h2>
        <p className="mt-1 text-sm text-ink-secondary">
          A live unlock is what lets a referral learner into the course. Revoking it removes access and
          tells the learner why.
        </p>
        <div
          role="region"
          aria-label="Referral unlocks"
          tabIndex={0}
          className="mt-4 overflow-x-auto rounded-2xl border border-white/10 bg-surface-raised/80"
        >
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Referral unlocks with their referrer and course</caption>
            <thead className="bg-white/5 text-xs uppercase tracking-wide text-ink-muted">
              <tr>
                <th scope="col" className="px-4 py-3">Granted</th>
                <th scope="col" className="px-4 py-3">Referrer</th>
                <th scope="col" className="px-4 py-3">Course</th>
                <th scope="col" className="px-4 py-3">At</th>
                <th scope="col" className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {unlocks.map((unlock) => (
                <tr key={unlock.unlockId} className="align-top">
                  <td className="px-4 py-3 text-xs text-ink-muted">{stamp(unlock.createdAt)}</td>
                  <td className="px-4 py-3">
                    <p>{unlock.referrerName}</p>
                    <p className="text-xs text-ink-muted">{unlock.referrerEmail}</p>
                  </td>
                  <td className="px-4 py-3">
                    <Link className="hover:text-ink-primary" href={`/courses/${unlock.courseSlug}`}>
                      {unlock.courseTitle}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    {unlock.qualifiedCount} / {unlock.threshold}
                  </td>
                  <td className="px-4 py-3">
                    {unlock.revokedAt ? (
                      <p className="text-xs text-ink-muted">
                        Revoked {stamp(unlock.revokedAt)}
                        {unlock.revocationReason ? ` · ${unlock.revocationReason}` : ''}
                      </p>
                    ) : (
                      <form action={revokeReferralUnlockAction} className="flex flex-col gap-2">
                        <input type="hidden" name="unlockId" value={unlock.unlockId} />
                        <label className="text-xs">
                          <span className="sr-only">Reason for revoking the unlock</span>
                          <input
                            className="input w-full !py-1.5"
                            name="reason"
                            required
                            minLength={3}
                            maxLength={500}
                            placeholder="Reason"
                          />
                        </label>
                        <button className="btn-ghost !py-1.5 text-xs" type="submit">
                          Revoke
                        </button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
              {unlocks.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-ink-secondary">
                    No course has been unlocked by referral yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

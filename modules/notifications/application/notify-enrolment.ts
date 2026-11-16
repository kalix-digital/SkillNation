import type { PoolClient } from 'pg';
import { enqueueEnrolmentNotice, type EnrolmentNotice } from '../adapters/postgres-notification-repository';

/**
 * Enrolment notice, written inside the enrolment transaction (SN-ADR-010).
 *
 * The learner gets both channels: an in-app record (SN-SDD-001 s11) and a queued email. Re-enrolling
 * is idempotent in `enrol_free`, and callers only invoke this for a new enrolment.
 */
export async function notifyEnrolment(client: PoolClient, notice: EnrolmentNotice): Promise<void> {
  await enqueueEnrolmentNotice(client, notice);
}

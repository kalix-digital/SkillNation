import type { PoolClient } from 'pg';
import { getPool } from '@/lib/db';
import type {
  FulfilmentOutcome,
  PaymentEventOutcome,
  PaymentProvider,
  ProviderAnswer,
} from '../domain/provider-event';
import type {
  PaymentEventRecord,
  PaymentEventRepository,
  RecordedEvent,
} from '../ports/payment-event-repository';

type EventRow = { id: string };

/**
 * The intake runs without an actor: it is a provider's signed delivery, not a session, so these
 * queries run on the server connection rather than through `readAs`. `payments.provider_events`
 * carries no write policy, which is what makes that the only path that can write one.
 *
 * Every operation is scoped to what it needs — one insert, one outcome update, one existence check —
 * because a failure here must not leave a half-processed delivery behind.
 */

async function transaction<T>(run: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query('begin');
    const result = await run(client);
    await client.query('commit');
    return result;
  } catch (error) {
    await client.query('rollback').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export const postgresPaymentEventRepository: PaymentEventRepository & {
  providerFor(provider: PaymentProvider): PaymentProvider;
} = {
  providerFor(provider) {
    return provider;
  },

  async record(event: PaymentEventRecord): Promise<RecordedEvent> {
    return transaction(async (client) => {
      const inserted = await client.query<EventRow>(
        `insert into payments.provider_events
           (provider, event_type, provider_reference, payload, payload_hash, signature_valid)
         values ($1, $2, $3, $4::jsonb, $5, $6)
         on conflict (provider, payload_hash, event_type) do nothing
         returning id`,
        [
          event.provider,
          event.eventType,
          event.providerReference,
          JSON.stringify(event.payload ?? null),
          event.payloadHash,
          event.signatureValid,
        ],
      );

      const row = inserted.rows[0];
      if (row) return { id: row.id, duplicate: false };

      // The conflict is the replay: answer the row that already exists rather than failing, so a
      // redelivery is harmless and the caller can still report 200 (§4.6).
      const existing = await client.query<EventRow>(
        `select id from payments.provider_events
         where provider = $1 and payload_hash = $2 and event_type = $3`,
        [event.provider, event.payloadHash, event.eventType],
      );
      const id = existing.rows[0]?.id;
      if (!id) throw new Error('provider event conflict without a row');
      return { id, duplicate: true };
    });
  },

  async markOutcome(id: string, outcome: PaymentEventOutcome): Promise<void> {
    await transaction(async (client) => {
      await client.query(
        `update payments.provider_events
         set outcome = $2, processed_at = now()
         where id = $1`,
        [id, outcome],
      );
    });
  },

  async orderExists(reference: string): Promise<boolean> {
    return transaction(async (client) => {
      const result = await client.query(
        `select 1 from orders.orders where reference = $1`,
        [reference],
      );
      return (result.rowCount ?? 0) > 0;
    });
  },

  async event(id: string): Promise<{ providerReference: string | null } | null> {
    return transaction(async (client) => {
      const result = await client.query<{ provider_reference: string | null }>(
        `select provider_reference from payments.provider_events where id = $1`,
        [id],
      );
      const row = result.rows[0];
      return row ? { providerReference: row.provider_reference } : null;
    });
  },

  async fulfil(eventId: string, answer: ProviderAnswer): Promise<FulfilmentOutcome> {
    return transaction(async (client) => {
      const result = await client.query<{ outcome: string }>(
        `select payments.fulfil_order($1, $2, $3, $4, $5, $6) as outcome`,
        [
          eventId,
          answer.status,
          answer.amountMinor,
          answer.currency,
          answer.method,
          answer.paidAt,
        ],
      );
      return (result.rows[0]?.outcome ?? 'not_success') as FulfilmentOutcome;
    });
  },
};

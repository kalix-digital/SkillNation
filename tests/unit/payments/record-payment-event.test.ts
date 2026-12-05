import { describe, expect, it } from 'vitest';
import {
  hashPayload,
  readEvent,
  recordPaymentEvent,
} from '@/modules/payments';
import type {
  PaymentEventRecord,
  PaymentEventRepository,
  RecordedEvent,
} from '@/modules/payments';

type Call = { kind: 'record' | 'outcome'; value: unknown };

function fakeRepository(options: { duplicate?: boolean; orderExists?: boolean } = {}) {
  const calls: Call[] = [];
  const repository: PaymentEventRepository = {
    async record(event: PaymentEventRecord): Promise<RecordedEvent> {
      calls.push({ kind: 'record', value: event });
      return { id: 'event-1', duplicate: options.duplicate ?? false };
    },
    async markOutcome(id, outcome) {
      calls.push({ kind: 'outcome', value: { id, outcome } });
    },
    async orderExists() {
      return options.orderExists ?? true;
    },
    async event() {
      throw new Error('not used by the intake');
    },
    async timeline() {
      throw new Error('not used by the intake');
    },
    async fulfil() {
      throw new Error('not used by the intake');
    },
  };

  return { repository, calls };
}

function body(event = 'charge.success', reference: string | null = 'orders-reference-one') {
  return { event, data: reference === null ? {} : { reference } };
}

describe('payment webhook intake (P11-2, SN-FS-PAY-001 F04)', () => {
  it('hashes the raw bytes with SHA-256, which is the replay key', () => {
    const hash = hashPayload('{"a":1}');
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).toBe(hashPayload('{"a":1}'));
    expect(hash).not.toBe(hashPayload('{ "a": 1 }'));
  });

  it('reads the event name and reference, falling back to the transaction reference', () => {
    expect(readEvent(body())).toEqual({
      eventType: 'charge.success',
      providerReference: 'orders-reference-one',
    });
    expect(readEvent({ event: 'charge.failed', data: { transaction_reference: 'ref-2' } })).toEqual({
      eventType: 'charge.failed',
      providerReference: 'ref-2',
    });
    expect(readEvent({})).toEqual({ eventType: 'unknown', providerReference: null });
    expect(readEvent(null)).toEqual({ eventType: 'unknown', providerReference: null });
  });

  it('stores a signed charge event once, without fulfilling it (its order still waits)', async () => {
    const { repository, calls } = fakeRepository();

    const result = await recordPaymentEvent(
      { rawBody: '{"event":"charge.success"}', body: body() },
      repository,
    );

    expect(result).toEqual({ outcome: 'received', duplicate: false, eventId: 'event-1' });
    expect(calls).toEqual([
      {
        kind: 'record',
        value: {
          provider: 'paystack',
          eventType: 'charge.success',
          providerReference: 'orders-reference-one',
          payload: body(),
          payloadHash: hashPayload('{"event":"charge.success"}'),
          signatureValid: true,
        },
      },
    ]);
  });

  it('answers a redelivery as a duplicate and writes nothing else', async () => {
    const { repository, calls } = fakeRepository({ duplicate: true });

    const result = await recordPaymentEvent(
      { rawBody: '{"event":"charge.success"}', body: body() },
      repository,
    );

    expect(result).toEqual({ outcome: 'duplicate', duplicate: true, eventId: 'event-1' });
    expect(calls.map((call) => call.kind)).toEqual(['record']);
  });

  it('keeps an event we do not act on and records it as ignored', async () => {
    for (const event of ['transfer.success', 'customeridentification.failed']) {
      const { repository, calls } = fakeRepository();
      const result = await recordPaymentEvent(
        { rawBody: '{}', body: body(event) },
        repository,
      );

      expect(result.outcome).toBe('ignored');
      expect(calls.at(-1)).toEqual({
        kind: 'outcome',
        value: { id: 'event-1', outcome: 'ignored' },
      });
    }
  });

  it('keeps a charge event that names no reference as ignored', async () => {
    const { repository, calls } = fakeRepository();

    const result = await recordPaymentEvent(
      { rawBody: '{}', body: body('charge.success', null) },
      repository,
    );

    expect(result.outcome).toBe('ignored');
    expect(calls.at(-1)).toEqual({
      kind: 'outcome',
      value: { id: 'event-1', outcome: 'ignored' },
    });
  });

  it('records an unknown reference and answers 404, writing no order or entitlement', async () => {
    const { repository, calls } = fakeRepository({ orderExists: false });

    const result = await recordPaymentEvent(
      { rawBody: '{}', body: body('charge.success', 'orders-reference-missing') },
      repository,
    );

    expect(result).toEqual({
      outcome: 'unknown_reference',
      duplicate: false,
      eventId: 'event-1',
    });
    expect(calls.at(-1)).toEqual({
      kind: 'outcome',
      value: { id: 'event-1', outcome: 'unknown_reference' },
    });
  });

  it('is case-insensitive about the event prefix Paystack uses', async () => {
    const { repository } = fakeRepository();

    const result = await recordPaymentEvent(
      { rawBody: '{}', body: body('CHARGE.SUCCESS') },
      repository,
    );

    expect(result.outcome).toBe('received');
  });
});

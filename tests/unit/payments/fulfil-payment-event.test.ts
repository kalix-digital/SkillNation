import { describe, expect, it } from 'vitest';
import { ProviderUnavailableError, type LookupResult, type PaymentProvider } from '@/modules/orders';
import { fulfilPaymentEvent } from '@/modules/payments';
import type {
  FulfilmentOutcome,
  PaymentEventRepository,
  ProviderAnswer,
} from '@/modules/payments';

function fakeRepository(options: { reference?: string | null; outcome?: FulfilmentOutcome } = {}) {
  const calls: { kind: 'event' | 'fulfil'; value: unknown }[] = [];
  const repository: PaymentEventRepository = {
    async record() {
      throw new Error('not used');
    },
    async markOutcome() {
      throw new Error('not used');
    },
    async orderExists() {
      throw new Error('not used');
    },
    async event(id) {
      calls.push({ kind: 'event', value: id });
      const reference: string | null =
        'reference' in options ? (options.reference ?? null) : 'orders-reference-one';
      return reference === null ? null : { providerReference: reference };
    },
    async fulfil(eventId, answer) {
      calls.push({ kind: 'fulfil', value: { eventId, answer } });
      return options.outcome ?? 'fulfilled';
    },
    async timeline() {
      throw new Error('not used');
    },
  };

  return { repository, calls };
}

function fakeProvider(result?: Partial<LookupResult>, error?: Error) {
  const asked: string[] = [];
  const provider: PaymentProvider = {
    async initialise() {
      throw new Error('not used');
    },
    async lookup(reference) {
      asked.push(reference);
      if (error) throw error;
      return {
        status: 'success',
        amountMinor: 100000,
        currency: 'NGN',
        method: 'card',
        paidAt: '2026-12-04T12:45:00Z',
        ...result,
      };
    },
  };

  return { provider, asked };
}

describe('payment fulfilment (P11-2 slice C, SN-FS-PAY-001 F05/F06)', () => {
  it('asks the provider about the stored reference and fulfils inside its transaction', async () => {
    const { repository, calls } = fakeRepository();
    const { provider, asked } = fakeProvider();

    const outcome = await fulfilPaymentEvent('event-1', repository, provider);

    expect(outcome).toBe('fulfilled');
    expect(asked).toEqual(['orders-reference-one']);
    expect(calls).toEqual([
      { kind: 'event', value: 'event-1' },
      {
        kind: 'fulfil',
        value: {
          eventId: 'event-1',
          answer: {
            status: 'success',
            amountMinor: 100000,
            currency: 'NGN',
            method: 'card',
            paidAt: '2026-12-04T12:45:00Z',
          },
        },
      },
    ]);
  });

  it('passes a settled outcome through, which is the replay that writes nothing', async () => {
    const { repository } = fakeRepository({ outcome: 'settled' });
    const { provider } = fakeProvider();

    expect(await fulfilPaymentEvent('event-1', repository, provider)).toBe('settled');
  });

  it('passes a mismatch through without accepting the provider amount', async () => {
    const { repository, calls } = fakeRepository({ outcome: 'amount_mismatch' });
    const { provider } = fakeProvider({ status: 'failed', amountMinor: 1 });

    expect(await fulfilPaymentEvent('event-1', repository, provider)).toBe('amount_mismatch');
    expect((calls[1]?.value as { answer: ProviderAnswer }).answer.status).toBe('failed');
  });

  it('does not fulfil a delivery whose order carries no reference', async () => {
    const { repository, calls } = fakeRepository({ reference: null });
    const { provider, asked } = fakeProvider();

    expect(await fulfilPaymentEvent('event-1', repository, provider)).toBe('not_success');
    expect(asked).toEqual([]);
    expect(calls.map((call) => call.kind)).toEqual(['event']);
  });

  it('leaves the delivery untouched when the provider cannot be reached', async () => {
    const { repository, calls } = fakeRepository();
    const { provider } = fakeProvider(undefined, new ProviderUnavailableError('down'));

    await expect(fulfilPaymentEvent('event-1', repository, provider)).rejects.toBeInstanceOf(
      ProviderUnavailableError,
    );
    expect(calls.map((call) => call.kind)).toEqual(['event']);
  });
});

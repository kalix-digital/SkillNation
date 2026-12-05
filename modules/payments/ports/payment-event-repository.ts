import type {
  FulfilmentOutcome,
  OrderTimeline,
  PaymentEventOutcome,
  PaymentProvider,
  ProviderAnswer,
} from '../domain/provider-event';

export type PaymentEventRecord = {
  provider: PaymentProvider;
  eventType: string;
  providerReference: string | null;
  payload: unknown;
  /** SHA-256 hex of the raw body: the replay key (SN-SEC-003 §7). */
  payloadHash: string;
  signatureValid: boolean;
};

export type RecordedEvent = { id: string; duplicate: boolean };

/** Persistence port (SN-SDD-001 §4). The intake is server-side, so these run without an actor. */
export interface PaymentEventRepository {
  /** Stores the delivery once per `(provider, payload_hash, event_type)`; a repeat is a duplicate. */
  record(event: PaymentEventRecord): Promise<RecordedEvent>;
  /** Records what was done with the event, which is what the F12 timeline shows. */
  markOutcome(id: string, outcome: PaymentEventOutcome): Promise<void>;
  /** Whether an order carries this provider-facing reference (SN-BR-603). */
  orderExists(reference: string): Promise<boolean>;
  /** The stored delivery's reference, which is what the provider is asked about (F05). */
  event(id: string): Promise<{ providerReference: string | null } | null>;
  /** The one fulfilment transaction: order lock, amount match, entitlement, ledger set (§8, F06). */
  fulfil(eventId: string, answer: ProviderAnswer): Promise<FulfilmentOutcome>;
  /**
   * F12 and SN-FS-ADM-F41: one order's deliveries, newest first, and the ledger set beside them.
   * Both reads are the staff-guarded functions (`payments.order_events`, `ledger.order_entries`), so
   * a learner's call is refused rather than answered empty.
   */
  timeline(accountId: string, reference: string): Promise<OrderTimeline>;
}

/** What the intake did with a delivery (P11-2, SN-FS-PAY-001 F04/F12). Declarations only. */

export type PaymentProvider = 'paystack' | 'flutterwave';

export type PaymentEventOutcome =
  | 'received'
  /** Not a charge event, or one we cannot act on: stored and ignored. */
  | 'ignored'
  /** A charge event for a reference no order carries. */
  | 'unknown_reference'
  | 'amount_mismatch'
  | 'fulfilled';

/** What the provider said when the intake re-asked it (F05, §8 step 3). */
export type ProviderAnswer = {
  status: 'success' | 'failed' | 'pending' | 'abandoned' | 'unknown';
  amountMinor: number | null;
  currency: string | null;
  method: string | null;
  paidAt: string | null;
};

/** What the fulfilment transaction did with the delivery (§8). */
export type FulfilmentOutcome =
  | 'fulfilled'
  /** The order was already paid, fulfilled or refunded: a replay writes nothing (S4). */
  | 'settled'
  /** A provider answer that is not success: recorded, the order stays payable (SN-BR-613). */
  | 'not_success'
  | 'amount_mismatch'
  | 'unknown_reference';

/** One delivery as the F12 timeline shows it (SN-FS-PAY-001 §4 F12). */
export type ProviderEventTimelineRow = {
  receivedAt: string;
  eventType: string;
  signatureValid: boolean;
  outcome: PaymentEventOutcome;
  processedAt: string | null;
};

/** One ledger entry beside that timeline (SN-FS-ADM-F41), append-only (§8.2). */
export type LedgerEntryRow = {
  accountKind: 'platform_revenue' | 'instructor_payable' | 'learner_receivable' | 'adjustments';
  entryType:
    | 'sale'
    | 'commission'
    | 'earning'
    | 'refund'
    | 'reversal'
    | 'payout'
    | 'adjustment'
    | 'chargeback';
  direction: 'debit' | 'credit';
  amountMinor: number;
  currency: string;
  sequence: number;
  description: string;
  createdAt: string;
};

/** The admin order detail: the order's deliveries and the set it produced (F12, F41). */
export type OrderTimeline = {
  events: ProviderEventTimelineRow[];
  entries: LedgerEntryRow[];
};

/** The intake's answer, which the route turns into its status code (§4.6). */
export type RecordPaymentEventResult = {
  outcome: 'received' | 'ignored' | 'unknown_reference' | 'duplicate';
  duplicate: boolean;
  eventId: string | null;
};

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

/** The intake's answer, which the route turns into its status code (§4.6). */
export type RecordPaymentEventResult = {
  outcome: 'received' | 'ignored' | 'unknown_reference' | 'duplicate';
  duplicate: boolean;
  eventId: string | null;
};

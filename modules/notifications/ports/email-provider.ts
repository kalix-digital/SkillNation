/** Outbound email port (SN-SDD-001 s4: providers live behind ports). */

export type OutboundEmail = {
  to: string;
  subject: string;
  text: string;
  html: string;
  /** Sets the Reply-To header, so a reply reaches a person rather than the sending mailbox. */
  replyTo?: string;
};

export type SendResult =
  | { ok: true; messageId: string | null }
  | { ok: false; error: string };

export interface EmailProvider {
  readonly name: string;
  send(email: OutboundEmail): Promise<SendResult>;
}

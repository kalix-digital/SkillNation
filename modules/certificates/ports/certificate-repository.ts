import type { CertificateFacts, IssuedCertificate } from '../domain/certificate';

export interface CertificateRepository {
  /** Every certificate the account owns, newest first. */
  listForAccount(accountId: string): Promise<IssuedCertificate[]>;
  /** One certificate the account owns, matched by its reference. */
  getForAccount(accountId: string, reference: string): Promise<IssuedCertificate | null>;
  /** Public verification by reference: the facts SN-MOD-014 allows, or null. */
  verify(reference: string): Promise<CertificateFacts | null>;
}

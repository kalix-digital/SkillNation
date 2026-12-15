import { postgresCertificateRepository } from '../adapters/postgres-certificate-repository';
import type { CertificateFacts, IssuedCertificate } from '../domain/certificate';

/** `SN-CERT-XXXX-XXXX`, the opaque reference shape SN-MOD-014 specifies (P8-47). */
const REFERENCE = /^SN-CERT-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

function cleanReference(reference: string): string | null {
  const value = reference.trim().toUpperCase();
  return REFERENCE.test(value) ? value : null;
}

/** GET /api/v1/me/certificates (SN-API-090): the caller's own certificates. */
export async function listMyCertificates(accountId: string): Promise<IssuedCertificate[]> {
  return postgresCertificateRepository.listForAccount(accountId);
}

/** One owned certificate by its reference; null for a malformed reference or one not owned. */
export async function getMyCertificate(
  accountId: string,
  reference: string,
): Promise<IssuedCertificate | null> {
  const value = cleanReference(reference);
  if (!value) return null;
  return postgresCertificateRepository.getForAccount(accountId, value);
}

/** GET /api/v1/certificates/{reference} (SN-API-091): public verification facts. */
export async function verifyCertificate(reference: string): Promise<CertificateFacts | null> {
  const value = cleanReference(reference);
  if (!value) return null;
  return postgresCertificateRepository.verify(value);
}

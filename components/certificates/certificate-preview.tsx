import { certificateSvg } from '@/lib/certificates/certificate-svg';

/**
 * Renders the certificate artwork (P8-47). The SVG is generated from stored certificate facts;
 * all text in it is escaped inside `certificateSvg`.
 */
export function CertificatePreview({
  reference,
  learnerName,
  courseTitle,
  issuedAt,
  revoked = false,
  className = '',
}: {
  reference: string;
  learnerName: string;
  courseTitle: string;
  issuedAt: string;
  revoked?: boolean;
  className?: string;
}) {
  const svg = certificateSvg({ reference, learnerName, courseTitle, issuedAt, revoked });
  return (
    <div
      className={`overflow-hidden rounded-lg shadow-lg shadow-black/25 ${className}`}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

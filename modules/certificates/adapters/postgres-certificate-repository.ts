import type { PoolClient } from 'pg';
import { readAs } from '@/lib/db';
import type { CertificateFacts, IssuedCertificate } from '../domain/certificate';
import type { CertificateRepository } from '../ports/certificate-repository';

type CertificateRow = {
  id: string;
  reference: string;
  course_id: string;
  course_slug: string;
  course_title: string;
  thumbnail_path: string | null;
  category_slug: string | null;
  category_name: string | null;
  course_level: string | null;
  instructor_name: string | null;
  learner_name: string;
  issued_at: Date;
  revoked_at: Date | null;
  duration_seconds: string | number | null;
};

type VerificationRow = {
  reference: string;
  learner_name: string;
  course_title: string;
  issued_at: Date;
  issuer_name: string;
  revoked_at: Date | null;
};

function toCertificate(row: CertificateRow): IssuedCertificate {
  const seconds = Number(row.duration_seconds ?? 0);
  return {
    id: row.id,
    reference: row.reference,
    courseId: row.course_id,
    courseSlug: row.course_slug,
    courseTitle: row.course_title,
    thumbnailPath: row.thumbnail_path,
    categorySlug: row.category_slug,
    categoryName: row.category_name,
    courseLevel: row.course_level,
    instructorName: row.instructor_name,
    learnerName: row.learner_name,
    issuedAt: row.issued_at.toISOString(),
    revokedAt: row.revoked_at ? row.revoked_at.toISOString() : null,
    durationSeconds: seconds > 0 ? seconds : null,
  };
}

export const postgresCertificateRepository: CertificateRepository = {
  async listForAccount(accountId: string): Promise<IssuedCertificate[]> {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<CertificateRow>('select * from certificates.list_mine()');
        return result.rows.map(toCertificate);
      },
      accountId,
    );
  },

  async getForAccount(accountId: string, reference: string): Promise<IssuedCertificate | null> {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<CertificateRow>(
          'select * from certificates.get_mine($1)',
          [reference],
        );
        const row = result.rows[0];
        return row ? toCertificate(row) : null;
      },
      accountId,
    );
  },

  async verify(reference: string): Promise<CertificateFacts | null> {
    return readAs('anon', async (client: PoolClient) => {
      const result = await client.query<VerificationRow>(
        'select * from certificates.verify($1)',
        [reference],
      );
      const row = result.rows[0];
      if (!row) return null;
      return {
        reference: row.reference,
        learnerName: row.learner_name,
        courseTitle: row.course_title,
        issuedAt: row.issued_at.toISOString(),
        issuerName: row.issuer_name,
        revokedAt: row.revoked_at ? row.revoked_at.toISOString() : null,
      };
    });
  },
};

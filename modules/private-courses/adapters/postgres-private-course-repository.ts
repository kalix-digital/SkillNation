import type { PoolClient } from 'pg';
import { readAs } from '@/lib/db';
import { notifyEnrolment } from '@/modules/notifications';
import type {
  CourseAccessSettings,
  CourseVisibility,
  JoinResult,
  PrivateCourseInfo,
} from '../domain/private-course';
import type { AddStudentInput, PrivateCourseRepository } from '../ports/private-course-repository';

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : '';
}

function refusal(error: unknown): string | null {
  const message = messageOf(error);
  for (const code of [
    'forbidden',
    'invalid_visibility',
    'invalid_email',
    'student_not_found',
    'expiry_in_past',
    'course_not_found',
    'unauthenticated',
  ]) {
    if (message.includes(code)) return code;
  }
  return null;
}

type RawSettings = {
  visibility: CourseVisibility;
  link: CourseAccessSettings['link'];
  students: CourseAccessSettings['students'];
};

type RawInfo = Omit<PrivateCourseInfo, 'priceMinor'> & { priceMinor: number | string };

export const postgresPrivateCourseRepository: PrivateCourseRepository = {
  async settings(accountId, courseId) {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        try {
          const result = await client.query<{ data: RawSettings | null }>(
            'select catalogue.course_access_settings($1) as data',
            [courseId],
          );
          return result.rows[0]?.data ?? null;
        } catch (error) {
          if (refusal(error)) return null;
          throw error;
        }
      },
      accountId,
    );
  },

  async setVisibility(accountId, courseId, visibility) {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        try {
          const result = await client.query<{ value: CourseVisibility }>(
            'select catalogue.set_course_visibility($1, $2) as value',
            [courseId, visibility],
          );
          return result.rows[0]?.value ?? visibility;
        } catch (error) {
          const code = refusal(error);
          if (code) throw new Error(code);
          throw error;
        }
      },
      accountId,
    );
  },

  async createLink(accountId, courseId, expiresAt) {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<{ token: string }>(
          'select catalogue.create_course_link($1, $2::timestamptz) as token',
          [courseId, expiresAt],
        );
        const token = result.rows[0]?.token;
        if (!token) throw new Error('link_not_created');
        return token;
      },
      accountId,
    );
  },

  async revokeLink(accountId, courseId) {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<{ ok: boolean }>(
          'select catalogue.revoke_course_link($1) as ok',
          [courseId],
        );
        return result.rows[0]?.ok ?? true;
      },
      accountId,
    );
  },

  async addStudent(accountId, courseId, input: AddStudentInput) {
    const email = 'email' in input ? input.email : null;
    const studentId = 'studentId' in input ? input.studentId : null;
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<{
          data: { id: string; email: string; studentId: string | null };
        }>('select catalogue.add_course_student($1, $2, $3) as data', [courseId, email, studentId]);
        const data = result.rows[0]?.data;
        if (!data) throw new Error('student_not_added');
        return data;
      },
      accountId,
    );
  },

  async removeStudent(accountId, courseId, studentRowId) {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<{
          data: { entitlementsRevoked: number; enrolmentsCancelled: number };
        }>('select catalogue.remove_course_student($1, $2) as data', [courseId, studentRowId]);
        return result.rows[0]?.data ?? { entitlementsRevoked: 0, enrolmentsCancelled: 0 };
      },
      accountId,
    );
  },

  async resolveLink(token, accountId) {
    return readAs(
      accountId ? 'authenticated' : 'anon',
      async (client: PoolClient) => {
        const result = await client.query<{ data: RawInfo | null }>(
          'select catalogue.resolve_course_link($1) as data',
          [token],
        );
        const data = result.rows[0]?.data;
        if (!data) return null;
        return { ...data, priceMinor: Number(data.priceMinor) };
      },
      accountId ?? undefined,
    );
  },

  async join(accountId, token): Promise<JoinResult> {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        try {
          const result = await client.query<{
            course_id: string;
            course_title: string;
            enrolment_id: string;
            already_enrolled: boolean;
          }>('select * from enrolment.enrol_private($1)', [token]);
          const row = result.rows[0];
          if (!row) return { ok: false, code: 'link_not_active' } as JoinResult;

          if (!row.already_enrolled) {
            // Same transaction as the enrolment, like the public enrolment path.
            await notifyEnrolment(client, {
              accountId,
              courseId: row.course_id,
              courseTitle: row.course_title,
            });
          }
          return {
            ok: true,
            courseId: row.course_id,
            alreadyEnrolled: row.already_enrolled,
          } as JoinResult;
        } catch (error) {
          const message = messageOf(error);
          for (const code of [
            'link_not_active',
            'course_not_published',
            'not_on_list',
            'payment_required',
            'entitlement_required',
            'account_inactive',
            'email_unverified',
            'unauthenticated',
          ] as const) {
            if (message.includes(code)) return { ok: false, code } as JoinResult;
          }
          throw error;
        }
      },
      accountId,
    );
  },

  async studentId(accountId) {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<{ student_id: string | null }>(
          'select student_id from identity.accounts where id = $1',
          [accountId],
        );
        return result.rows[0]?.student_id ?? null;
      },
      accountId,
    );
  },

  async setStudentHandle(accountId, handle) {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<{ handle: string }>(
          'select identity.set_student_handle($1) as handle',
          [handle],
        );
        const saved = result.rows[0]?.handle;
        if (!saved) throw new Error('invalid_handle');
        return saved;
      },
      accountId,
    );
  },
};

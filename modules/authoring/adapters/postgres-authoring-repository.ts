import { randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import { readAs } from '@/lib/db';
import type {
  AuthoringChapter,
  AuthoringCourse,
  AuthoringLesson,
  CourseLevel,
  LessonKind,
} from '../domain/authoring';
import type {
  AuthoringRepository,
  CoursePatch,
  CreateCourseInput,
  LessonInput,
  WriteOutcome,
} from '../ports/authoring-repository';

const asJson = (value: unknown): string => JSON.stringify(value ?? null);

/**
 * Lifecycle guards from SN-FS-CM s6, s9 and F18 (SN-CMS-001 D12). Metadata stays editable once a
 * course is live; a structural change to an approved course sends it back for review instead of
 * freezing it, and the catalogue stops serving the approved version until it is approved and
 * published again. A course already with the reviewers keeps accepting structural edits, because
 * that review is what they will be judged by.
 */
const METADATA_STATES = ['draft', 'unpublished', 'published', 'submitted'];
const CURRICULUM_STATES = ['draft', 'unpublished', 'published', 'submitted'];
const DELETION_STATES = ['draft', 'published', 'submitted'];

type CourseState = {
  id: string;
  slug: string;
  title: string;
  lifecycle: string;
  moderation: string;
  can_author: boolean;
};

type StructuralGate = { ok: true } | { ok: false; code: 'not_editable' };

/** An approved course that is published or submitted has to go back through review first (D12). */
function needsReReview(state: CourseState): boolean {
  return (
    state.moderation === 'approved' &&
    (state.lifecycle === 'published' || state.lifecycle === 'submitted')
  );
}

/**
 * The lifecycle gate every structural write passes, and the re-review transition it triggers.
 *
 * `catalogue.reopen_course_review` is a security-definer function in this same transaction: it writes
 * the two review columns, the audit row and the reviewers' notices, so a structural edit and its
 * re-review cannot be separated. A pending course is left as it is; the owner's change is reviewed by
 * the decision already waiting.
 */
async function prepareStructuralWrite(
  client: PoolClient,
  state: CourseState,
  allowed: string[],
): Promise<StructuralGate> {
  if (!allowed.includes(state.lifecycle)) return { ok: false, code: 'not_editable' };
  if (needsReReview(state)) {
    await client.query('select catalogue.reopen_course_review($1::uuid)', [state.id]);
  }
  return { ok: true };
}

/**
 * Chapter and lesson writes take the course id first: it is the row whose lifecycle decides.
 *
 * `can_author` is read here because a row can be *readable* without being *authorable*: another
 * instructor's published course passes `courses_read`, so an UPDATE against it matches zero rows and
 * would otherwise be reported as success. Every write refuses on this flag instead.
 */
async function loadState(client: PoolClient, courseId: string): Promise<CourseState | null> {
  const result = await client.query<CourseState>(
    `select id, slug, title, lifecycle_state::text as lifecycle,
            moderation_state::text as moderation,
            identity.can_author_course(id) as can_author
     from catalogue.courses
     where id = $1 and deleted_at is null`,
    [courseId],
  );
  return result.rows[0] ?? null;
}

/**
 * The course-scoped audit path (SN-BR-701). `admin.record_audit` is staff-only, so an instructor's
 * write goes through `admin.record_course_audit`, which takes the actor from auth.uid() and requires
 * `can_author_course` on the course the entry belongs to.
 */
async function record(
  client: PoolClient,
  action: string,
  targetType: string,
  targetId: string,
  courseId: string,
  before: unknown,
  after: unknown,
): Promise<void> {
  await client.query(
    'select admin.record_course_audit($1, $2, $3, $4::uuid, $5::jsonb, $6::jsonb)',
    [action, targetType, targetId, courseId, asJson(before), asJson(after)],
  );
}

/**
 * Insert ids come from the caller rather than `insert … returning`. PostgreSQL applies a table's
 * SELECT policies to rows a statement returns, and `courses_read`, `can_author_course` and friends
 * are STABLE functions whose snapshot cannot see the row the current statement is inserting. An
 * INSERT … RETURNING therefore fails RLS for a course manager while the same insert succeeds. Ids
 * and positions are computed first, inside the same transaction, so nothing needs returning.
 */

/** AN-FS-CM-F04 lesson write: an audio lesson's file is a protected media file, so it is stored
 *  in media_asset_id with media_source 'protected' and the upload's reference in audio_asset_id.
 *  A video files its YouTube id the same way, under 'youtube'. */
function mediaFields(input: LessonInput): { media: string | null; source: string | null } {
  if (input.type === 'audio') return { media: input.youtubeId, source: 'protected' };
  return { media: input.youtubeId, source: input.youtubeId ? 'youtube' : null };
}

/** Readable, unique slugs from a title (SN-FS-CM s7: "unique slug generated"). */
function slugBase(title: string): string {
  const base = title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72)
    .replace(/-+$/g, '');
  return base.length > 0 ? base : 'course';
}

async function freeSlug(client: PoolClient, title: string): Promise<string> {
  const base = slugBase(title);
  for (let attempt = 1; attempt <= 50; attempt += 1) {
    const candidate = attempt === 1 ? base : `${base}-${attempt}`;
    const taken = await client.query('select 1 from catalogue.courses where slug = $1', [candidate]);
    if (taken.rowCount === 0) return candidate;
  }
  throw new Error('slug_exhausted');
}

const PATCH_COLUMNS = {
  title: 'title',
  subtitle: 'subtitle',
  description: 'description',
  outcomes: 'outcomes',
  requirements: 'requirements',
  categoryId: 'category_id',
  level: 'level',
  language: 'language',
  thumbnailUrl: 'thumbnail_path',
  promoMediaUrl: 'promo_media_path',
  quizEnabled: 'quiz_enabled',
  certificateEnabled: 'certificate_enabled',
  certificateRequiresQuiz: 'certificate_requires_quiz',
} as const;

/** Columns read back for the audit diff, in the same order the patch builder writes them. */
const AUDIT_COLUMNS = `title, subtitle, description, outcomes, requirements, category_id,
  level::text as level, language, thumbnail_path, promo_media_path, quiz_enabled,
  certificate_enabled, certificate_requires_quiz`;

const LESSON_COLUMNS = `l.id, l.title, l.lesson_type::text as type, l.position, l.body_markdown,
  l.media_asset_id, l.image_path, l.image_asset_id, l.resource_path, l.resource_name,
  l.resource_size_bytes, l.resource_asset_id, l.audio_asset_id, l.duration_seconds, l.is_published`;

function toLesson(row: {
  id: string;
  title: string;
  type: string;
  position: number;
  body_markdown: string | null;
  media_asset_id: string | null;
  image_path: string | null;
  image_asset_id: string | null;
  resource_path: string | null;
  resource_name: string | null;
  resource_size_bytes: number | null;
  resource_asset_id: string | null;
  audio_asset_id: string | null;
  duration_seconds: number | null;
  is_published: boolean;
}): AuthoringLesson {
  return {
    id: row.id,
    title: row.title,
    type: row.type as LessonKind,
    position: row.position,
    body: row.body_markdown,
    mediaAssetId: row.media_asset_id,
    imageUrl: row.image_path,
    imageAssetId: row.image_asset_id,
    resourceUrl: row.resource_path,
    resourceName: row.resource_name,
    resourceSizeBytes: row.resource_size_bytes,
    resourceAssetId: row.resource_asset_id,
    audioAssetId: row.audio_asset_id,
    durationSeconds: row.duration_seconds,
    isPublished: row.is_published,
  };
}

export const postgresAuthoringRepository: AuthoringRepository = {
  async getCourse(actorId: string, courseId: string): Promise<AuthoringCourse | null> {
    return readAs(
      'authenticated',
      async (client) => {
        const course = await client.query<{
          id: string;
          slug: string;
          title: string;
          subtitle: string | null;
          description: string | null;
          outcomes: unknown;
          requirements: unknown;
          category_id: string;
          category_name: string;
          level: string;
          language: string;
          lifecycle: string;
          moderation: string;
          thumbnail_path: string | null;
          promo_media_path: string | null;
          access_type: string;
          price_minor: string;
          quiz_enabled: boolean;
          certificate_enabled: boolean;
          certificate_requires_quiz: boolean;
        }>(
          `select c.id, c.slug, c.title, c.subtitle, c.description, c.outcomes, c.requirements,
                  c.category_id, cat.name as category_name, c.level::text as level, c.language,
                  c.lifecycle_state::text as lifecycle, c.moderation_state::text as moderation,
                  c.thumbnail_path, c.promo_media_path, c.access_type::text as access_type,
                  c.price_minor, c.quiz_enabled, c.certificate_enabled, c.certificate_requires_quiz
           from catalogue.courses c
           join catalogue.categories cat on cat.id = c.category_id
           where c.id = $1 and c.deleted_at is null
             -- The editor is an authoring surface, so a readable-but-foreign course is not found
             -- here the same way the write path answers it (SN-TEST-084, B.8/B.9): the ownership
             -- test is the helper the update policies already use, not a second predicate.
             and identity.can_author_course(c.id)`,
          [courseId],
        );

        const row = course.rows[0];
        if (!row) return null;

        const curriculum = await client.query<{
          chapter_id: string;
          chapter_title: string;
          chapter_position: number;
          lesson_id: string | null;
          lesson_title: string | null;
          type: string | null;
          position: number | null;
          body_markdown: string | null;
          media_asset_id: string | null;
          image_path: string | null;
          image_asset_id: string | null;
          resource_path: string | null;
          resource_name: string | null;
          resource_size_bytes: number | null;
          resource_asset_id: string | null;
          audio_asset_id: string | null;
          duration_seconds: number | null;
          is_published: boolean | null;
        }>(
          `select ch.id as chapter_id, ch.title as chapter_title, ch.position as chapter_position,
                  l.id as lesson_id, l.title as lesson_title, l.lesson_type::text as type,
                  l.position, l.body_markdown, l.media_asset_id, l.image_path, l.image_asset_id,
                  l.resource_path, l.resource_name, l.resource_size_bytes, l.resource_asset_id,
                  l.audio_asset_id, l.duration_seconds, l.is_published
           from catalogue.chapters ch
           left join catalogue.lessons l on l.chapter_id = ch.id
           where ch.course_id = $1
           order by ch.position asc, l.position asc`,
          [courseId],
        );

        const chapters: AuthoringChapter[] = [];
        for (const line of curriculum.rows) {
          let chapter = chapters.at(-1);
          if (!chapter || chapter.id !== line.chapter_id) {
            chapter = {
              id: line.chapter_id,
              title: line.chapter_title,
              position: line.chapter_position,
              lessons: [],
            };
            chapters.push(chapter);
          }
          if (line.lesson_id && line.lesson_title && line.type) {
            chapter.lessons.push(
              toLesson({
                id: line.lesson_id,
                title: line.lesson_title,
                type: line.type,
                position: line.position ?? 0,
                body_markdown: line.body_markdown,
                media_asset_id: line.media_asset_id,
                image_path: line.image_path,
                image_asset_id: line.image_asset_id,
                resource_path: line.resource_path,
                resource_name: line.resource_name,
                resource_size_bytes: line.resource_size_bytes,
                resource_asset_id: line.resource_asset_id,
                audio_asset_id: line.audio_asset_id,
                duration_seconds: line.duration_seconds,
                is_published: line.is_published ?? false,
              }),
            );
          }
        }

        return {
          id: row.id,
          slug: row.slug,
          title: row.title,
          subtitle: row.subtitle,
          description: row.description,
          outcomes: Array.isArray(row.outcomes) ? (row.outcomes as string[]) : [],
          requirements: Array.isArray(row.requirements) ? (row.requirements as string[]) : [],
          categoryId: row.category_id,
          categoryName: row.category_name,
          level: row.level as CourseLevel,
          language: row.language,
          lifecycle: row.lifecycle,
          moderation: row.moderation,
          thumbnailUrl: row.thumbnail_path,
          promoMediaUrl: row.promo_media_path,
          accessType: row.access_type,
          priceMinor: Number(row.price_minor),
          quizEnabled: row.quiz_enabled,
          certificateEnabled: row.certificate_enabled,
          certificateRequiresQuiz: row.certificate_requires_quiz,
          chapters,
        } satisfies AuthoringCourse;
      },
      actorId,
    );
  },

  async isApprovedInstructor(actorId: string): Promise<boolean> {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query(
          `select 1 from instructor.instructor_profiles
           where account_id = auth.uid() and status = 'approved'`,
        );
        return (result.rowCount ?? 0) > 0;
      },
      actorId,
    );
  },

  async categoryExists(actorId: string, categoryId: string): Promise<boolean> {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query('select 1 from catalogue.categories where id = $1', [categoryId]);
        return (result.rowCount ?? 0) > 0;
      },
      actorId,
    );
  },

  async createCourse(actorId: string, input: CreateCourseInput) {
    return readAs(
      'authenticated',
      async (client) => {
        const slug = await freeSlug(client, input.title);

        // A platform course needs no third-party review (SN-FS-CM s9 gives the administrator every
        // right, including moderation), so it starts approved and can be published once it has
        // lessons. Instructor courses keep the review path (moderation_state 'none' until P10-5),
        // are free until paid access is R3, and are always owned by the caller: the insert policy
        // re-checks the same three facts, so a forged owner cannot pass.
        const id = randomUUID();
        await client.query(
          `insert into catalogue.courses
             (id, slug, title, category_id, owner_type, owner_account_id, access_type, level, language,
              lifecycle_state, moderation_state, quiz_enabled, certificate_enabled,
              certificate_requires_quiz)
           values ($1, $2, $3, $4, $5::catalogue.course_owner,
                   case when $5 = 'instructor' then auth.uid() else null end,
                   'free', $6::catalogue.course_level, $7, 'draft', $8, $9, $10, $11)`,
          [
            id,
            slug,
            input.title,
            input.categoryId,
            input.owner,
            input.level,
            input.language,
            input.owner === 'platform' ? 'approved' : 'none',
            input.quizEnabled,
            input.certificateEnabled,
            input.certificateRequiresQuiz,
          ],
        );

        await record(client, 'course.created', 'course', id, id, null, {
          title: input.title,
          slug,
          categoryId: input.categoryId,
          level: input.level,
          owner: input.owner,
          quizEnabled: input.quizEnabled,
          certificateEnabled: input.certificateEnabled,
          certificateRequiresQuiz: input.certificateRequiresQuiz,
        });

        return { id, slug };
      },
      actorId,
    );
  },

  async updateCourse(actorId: string, courseId: string, patch: CoursePatch): Promise<WriteOutcome<{ id: string }>> {
    return readAs(
      'authenticated',
      async (client) => {
        const state = await loadState(client, courseId);
        if (!state || !state.can_author) return { ok: false as const, code: 'not_found' as const };
        if (!METADATA_STATES.includes(state.lifecycle)) {
          return { ok: false as const, code: 'not_editable' as const };
        }

        const before = await client.query<Record<string, unknown>>(
          `select ${AUDIT_COLUMNS} from catalogue.courses where id = $1`,
          [courseId],
        );

        const params: unknown[] = [courseId];
        const sets: string[] = [];
        for (const [key, column] of Object.entries(PATCH_COLUMNS)) {
          if (!(key in patch)) continue;
          const value = (patch as Record<string, unknown>)[key];
          const json = key === 'outcomes' || key === 'requirements';
          params.push(json ? JSON.stringify(value) : value);
          const cast = json ? '::jsonb' : key === 'level' ? '::catalogue.course_level' : '';
          sets.push(`${column} = $${params.length}${cast}`);
        }

        // Nothing changed: still answer with the row so a double submit is not an error.
        if (sets.length === 0) return { ok: true as const, value: { id: courseId } };

        await client.query(
          `update catalogue.courses set ${sets.join(', ')} where id = $1`,
          params,
        );

        await record(client, 'course.updated', 'course', courseId, courseId, before.rows[0] ?? null, patch);

        return { ok: true as const, value: { id: courseId } };
      },
      actorId,
    );
  },

  async addChapter(actorId: string, courseId: string, title: string): Promise<WriteOutcome<{ id: string }>> {
    return readAs(
      'authenticated',
      async (client) => {
        const state = await loadState(client, courseId);
        if (!state || !state.can_author) return { ok: false as const, code: 'not_found' as const };
        const gate = await prepareStructuralWrite(client, state, CURRICULUM_STATES);
        if (!gate.ok) return gate;

        const id = randomUUID();
        const next = await client.query<{ position: number }>(
          'select coalesce(max(position), 0) + 1 as position from catalogue.chapters where course_id = $1',
          [courseId],
        );
        const position = next.rows[0]?.position ?? 1;

        await client.query(
          'insert into catalogue.chapters (id, course_id, title, position) values ($1, $2, $3, $4)',
          [id, courseId, title, position],
        );

        await record(client, 'chapter.created', 'chapter', id, courseId, null, { courseId, title, position });
        return { ok: true as const, value: { id } };
      },
      actorId,
    );
  },

  async renameChapter(
    actorId: string,
    courseId: string,
    chapterId: string,
    title: string,
  ): Promise<WriteOutcome<{ id: string }>> {
    return readAs(
      'authenticated',
      async (client) => {
        const state = await loadState(client, courseId);
        if (!state || !state.can_author) return { ok: false as const, code: 'not_found' as const };
        const gate = await prepareStructuralWrite(client, state, CURRICULUM_STATES);
        if (!gate.ok) return gate;

        const current = await client.query<{ title: string }>(
          'select title from catalogue.chapters where id = $1 and course_id = $2',
          [chapterId, courseId],
        );
        if (!current.rows[0]) return { ok: false as const, code: 'not_found' as const };

        await client.query('update catalogue.chapters set title = $3 where id = $1 and course_id = $2', [
          chapterId,
          courseId,
          title,
        ]);

        await record(client, 'chapter.renamed', 'chapter', chapterId, courseId, { title: current.rows[0].title }, { title });
        return { ok: true as const, value: { id: chapterId } };
      },
      actorId,
    );
  },

  async moveChapter(
    actorId: string,
    courseId: string,
    chapterId: string,
    direction: 'up' | 'down',
  ): Promise<WriteOutcome<{ id: string }>> {
    return readAs(
      'authenticated',
      async (client) => {
        const state = await loadState(client, courseId);
        if (!state || !state.can_author) return { ok: false as const, code: 'not_found' as const };
        const gate = await prepareStructuralWrite(client, state, CURRICULUM_STATES);
        if (!gate.ok) return gate;

        const current = await client.query<{ id: string; position: number }>(
          'select id, position from catalogue.chapters where id = $1 and course_id = $2',
          [chapterId, courseId],
        );
        const chapter = current.rows[0];
        if (!chapter) return { ok: false as const, code: 'not_found' as const };

        const neighbour = await client.query<{ id: string; position: number }>(
          direction === 'up'
            ? `select id, position from catalogue.chapters
               where course_id = $1 and position < $2 order by position desc limit 1`
            : `select id, position from catalogue.chapters
               where course_id = $1 and position > $2 order by position asc limit 1`,
          [courseId, chapter.position],
        );
        const other = neighbour.rows[0];
        // Moving past either end is a no-op, not an error: the buttons stay visible at the edges.
        if (!other) return { ok: true as const, value: { id: chapterId } };

        // The unique (course_id, position) constraint is deferred, so the swap is one transaction.
        await client.query('update catalogue.chapters set position = $2 where id = $1', [
          chapter.id,
          other.position,
        ]);
        await client.query('update catalogue.chapters set position = $2 where id = $1', [
          other.id,
          chapter.position,
        ]);

        await record(
          client,
          'chapter.reordered',
          'chapter',
          chapterId,
          courseId,
          { position: chapter.position },
          { position: other.position, swappedWith: other.id },
        );
        return { ok: true as const, value: { id: chapterId } };
      },
      actorId,
    );
  },

  async deleteChapter(actorId: string, courseId: string, chapterId: string): Promise<WriteOutcome<{ id: string }>> {
    return readAs(
      'authenticated',
      async (client) => {
        const state = await loadState(client, courseId);
        if (!state || !state.can_author) return { ok: false as const, code: 'not_found' as const };
        const gate = await prepareStructuralWrite(client, state, DELETION_STATES);
        if (!gate.ok) return gate;

        // Lessons go with the chapter (on delete cascade), so the audit entry carries the count.
        const current = await client.query<{ title: string; position: number; lessons: number }>(
          `select ch.title, ch.position,
                  (select count(*) from catalogue.lessons l where l.chapter_id = ch.id)::int as lessons
           from catalogue.chapters ch
           where ch.id = $1 and ch.course_id = $2`,
          [chapterId, courseId],
        );
        const chapter = current.rows[0];
        if (!chapter) return { ok: false as const, code: 'not_found' as const };

        await client.query('delete from catalogue.chapters where id = $1 and course_id = $2', [
          chapterId,
          courseId,
        ]);

        await record(client, 'chapter.deleted', 'chapter', chapterId, courseId, chapter, null);
        return { ok: true as const, value: { id: chapterId } };
      },
      actorId,
    );
  },

  async addLesson(
    actorId: string,
    courseId: string,
    chapterId: string,
    input: LessonInput,
  ): Promise<WriteOutcome<{ id: string }>> {
    return readAs(
      'authenticated',
      async (client) => {
        const state = await loadState(client, courseId);
        if (!state || !state.can_author) return { ok: false as const, code: 'not_found' as const };
        const gate = await prepareStructuralWrite(client, state, CURRICULUM_STATES);
        if (!gate.ok) return gate;

        const chapter = await client.query('select 1 from catalogue.chapters where id = $1 and course_id = $2', [
          chapterId,
          courseId,
        ]);
        if (!chapter.rows[0]) return { ok: false as const, code: 'not_found' as const };

        const id = randomUUID();
        const next = await client.query<{ position: number }>(
          'select coalesce(max(position), 0) + 1 as position from catalogue.lessons where chapter_id = $1',
          [chapterId],
        );
        const position = next.rows[0]?.position ?? 1;

        const media = mediaFields(input);
        await client.query(
          `insert into catalogue.lessons
             (id, chapter_id, course_id, title, lesson_type, position, body_markdown, media_asset_id,
              media_source, image_path, resource_path, resource_name, resource_size_bytes,
              image_asset_id, resource_asset_id, audio_asset_id, duration_seconds)
           values ($1, $2, $3, $4, $5::catalogue.lesson_type, $6, $7, $8, $9, $10, $11, $12, $13,
                   $14, $15, $16, $17)`,
          [
            id,
            chapterId,
            courseId,
            input.title,
            input.type,
            position,
            input.body,
            media.media,
            media.source,
            input.imageUrl,
            input.resourceUrl,
            input.resourceName,
            input.resourceSizeBytes,
            input.imageAssetId,
            input.resourceAssetId,
            input.audioAssetId,
            input.durationSeconds,
          ],
        );

        await record(client, 'lesson.created', 'lesson', id, courseId, null, {
          courseId,
          chapterId,
          title: input.title,
          type: input.type,
          position,
        });
        return { ok: true as const, value: { id } };
      },
      actorId,
    );
  },

  async updateLesson(
    actorId: string,
    courseId: string,
    lessonId: string,
    input: LessonInput,
  ): Promise<WriteOutcome<{ id: string }>> {
    return readAs(
      'authenticated',
      async (client) => {
        const state = await loadState(client, courseId);
        if (!state || !state.can_author) return { ok: false as const, code: 'not_found' as const };
        const gate = await prepareStructuralWrite(client, state, CURRICULUM_STATES);
        if (!gate.ok) return gate;

        const before = await client.query<{ title: string; type: string }>(
          `select title, lesson_type::text as type from catalogue.lessons where id = $1 and course_id = $2`,
          [lessonId, courseId],
        );
        if (!before.rows[0]) return { ok: false as const, code: 'not_found' as const };

        // Fields for the other lesson types are cleared, so a lesson never carries a stale payload
        // after its type changes.
        const media = mediaFields(input);
        await client.query(
          `update catalogue.lessons
           set title = $3,
               lesson_type = $4::catalogue.lesson_type,
               body_markdown = $5,
               media_asset_id = $6,
               media_source = $7,
               image_path = $8,
               resource_path = $9,
               resource_name = $10,
               resource_size_bytes = $11,
               image_asset_id = $12,
               resource_asset_id = $13,
               audio_asset_id = $14,
               duration_seconds = $15
           where id = $1 and course_id = $2`,
          [
            lessonId,
            courseId,
            input.title,
            input.type,
            input.body,
            media.media,
            media.source,
            input.imageUrl,
            input.resourceUrl,
            input.resourceName,
            input.resourceSizeBytes,
            input.imageAssetId,
            input.resourceAssetId,
            input.audioAssetId,
            input.durationSeconds,
          ],
        );

        await record(client, 'lesson.updated', 'lesson', lessonId, courseId, before.rows[0], {
          title: input.title,
          type: input.type,
        });
        return { ok: true as const, value: { id: lessonId } };
      },
      actorId,
    );
  },

  async deleteLesson(actorId: string, courseId: string, lessonId: string): Promise<WriteOutcome<{ id: string }>> {
    return readAs(
      'authenticated',
      async (client) => {
        const state = await loadState(client, courseId);
        if (!state || !state.can_author) return { ok: false as const, code: 'not_found' as const };
        const gate = await prepareStructuralWrite(client, state, DELETION_STATES);
        if (!gate.ok) return gate;

        const current = await client.query<{ title: string; type: string; position: number }>(
          `select ${LESSON_COLUMNS} from catalogue.lessons l where l.id = $1 and l.course_id = $2`,
          [lessonId, courseId],
        );
        const lesson = current.rows[0];
        if (!lesson) return { ok: false as const, code: 'not_found' as const };

        await client.query('delete from catalogue.lessons where id = $1 and course_id = $2', [
          lessonId,
          courseId,
        ]);

        await record(client, 'lesson.deleted', 'lesson', lessonId, courseId, lesson, null);
        return { ok: true as const, value: { id: lessonId } };
      },
      actorId,
    );
  },
};

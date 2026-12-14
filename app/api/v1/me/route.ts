import { NextResponse } from 'next/server';
import { capabilitiesFor, getActor } from '@/lib/auth/actor';
import { LEARNING_GOALS, readPreferences, savePreferences, type LearningGoal } from '@/lib/account/preferences';
import { listCategories } from '@/modules/catalogue';
import { readAs } from '@/lib/db';
import { fail, serverError } from '@/lib/http/response';

export const dynamic = 'force-dynamic';

/** GET /api/v1/me (SN-API-008). */
export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');

    return NextResponse.json({
      data: {
        actor: {
          id: actor.id,
          email: actor.email,
          displayName: actor.displayName,
          bio: actor.bio,
          locale: actor.locale,
          roles: actor.roles,
          instructorStatus: actor.instructorStatus,
        },
        preferences: await readPreferences(actor.id),
        capabilities: capabilitiesFor(actor.roles, actor.instructorStatus),
      },
    });
  } catch (error) {
    console.error('[me] unhandled:', error instanceof Error ? `${error.name}: ${error.message}` : error);
    return serverError();
  }
}

/** PATCH /api/v1/me (SN-API-009). Email changes are out of scope for R1. */
export async function PATCH(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }

  const { displayName, bio, locale, learningGoal, topics, emailNotifications, promotions } = (body ?? {}) as Record<
    string,
    unknown
  >;
  const fields: Record<string, string> = {};
  if (displayName !== undefined && (typeof displayName !== 'string' || displayName.trim().length < 2 || displayName.trim().length > 80)) {
    fields.displayName = 'Enter your name (2–80 characters).';
  }
  if (bio !== undefined && (typeof bio !== 'string' || bio.length > 1000)) {
    fields.bio = 'Keep your bio under 1,000 characters.';
  }
  if (locale !== undefined && (typeof locale !== 'string' || !/^[a-z]{2}(-[A-Z]{2})?$/.test(locale))) {
    fields.locale = 'Choose a language tag such as en-NG.';
  }

  // P8-28: the preference fields travel on the same call as the profile ones, so one save from the
  // preferences screen is one request. A topic must be a live category slug, because a slug that no
  // category answers would be a choice with nothing behind it.
  if (
    learningGoal !== undefined &&
    learningGoal !== null &&
    (typeof learningGoal !== 'string' || !(LEARNING_GOALS as readonly string[]).includes(learningGoal))
  ) {
    fields.learningGoal = 'Choose one of the listed goals.';
  }
  if (topics !== undefined) {
    if (!Array.isArray(topics) || topics.length > 12 || topics.some((topic) => typeof topic !== 'string')) {
      fields.topics = 'Choose up to 12 topics.';
    } else if (topics.length > 0) {
      const known = new Set((await listCategories()).map((category) => category.slug));
      if ((topics as string[]).some((topic) => !known.has(topic))) {
        fields.topics = 'Choose topics from the list.';
      }
    }
  }
  if (emailNotifications !== undefined && typeof emailNotifications !== 'boolean') {
    fields.emailNotifications = 'Choose on or off.';
  }
  if (promotions !== undefined && typeof promotions !== 'boolean') {
    fields.promotions = 'Choose on or off.';
  }

  if (Object.keys(fields).length > 0) {
    return fail(422, 'validation_failed', 'Please correct the highlighted fields.', fields);
  }

  try {
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');

    await readAs(
      'authenticated',
      async (client) => {
        await client.query(
          `update identity.profiles
           set display_name = coalesce($2, display_name),
               bio = coalesce($3, bio),
               locale = coalesce($4, locale)
           where account_id = $1`,
          [
            actor.id,
            typeof displayName === 'string' ? displayName.trim() : null,
            typeof bio === 'string' ? bio : null,
            typeof locale === 'string' ? locale : null,
          ],
        );
      },
      actor.id,
    );

    const wantsPreferenceChange =
      learningGoal !== undefined || topics !== undefined || emailNotifications !== undefined || promotions !== undefined;
    const preferences = wantsPreferenceChange
      ? await savePreferences(actor.id, {
          ...(await readPreferences(actor.id)),
          ...(learningGoal !== undefined ? { learningGoal: (learningGoal as LearningGoal | null) ?? null } : {}),
          ...(topics !== undefined ? { topicSlugs: topics as string[] } : {}),
          ...(emailNotifications !== undefined ? { emailNotifications: emailNotifications as boolean } : {}),
          ...(promotions !== undefined ? { promotions: promotions as boolean } : {}),
        })
      : await readPreferences(actor.id);

    return NextResponse.json({ data: { updated: true, preferences } });
  } catch (error) {
    console.error('[me] unhandled:', error instanceof Error ? `${error.name}: ${error.message}` : error);
    return serverError();
  }
}

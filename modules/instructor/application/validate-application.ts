import type { ApplicationPayload } from '../domain/application';

/**
 * The §7 limits, mirrored from `instructor.validate_application` (SN-MOD-006 s7).
 *
 * The SQL function remains the authority — this copy exists so a malformed body is answered with
 * the field names instead of a round trip, and it deliberately repeats the database's rules rather
 * than inventing friendlier ones. Values are trimmed before the length checks and before they are
 * sent, so what the function measures is what the applicant sees.
 */
export const APPLICATION_LIMITS = {
  expertiseMin: 1,
  expertiseMax: 5,
  biographyMin: 80,
  biographyMax: 2000,
  linksMax: 5,
  identityMin: 3,
  identityMax: 100,
} as const;

const LINK_PATTERN = /^https?:\/\/\S+$/i;

export type ApplicationFields = Record<string, string>;

export type PayloadRead =
  | { ok: true; payload: ApplicationPayload }
  | { ok: false; fields: ApplicationFields };

/** A list of non-empty trimmed strings, or null when the value is not one. */
function strings(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const out: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') return null;
    const trimmed = item.trim();
    if (!trimmed) return null;
    out.push(trimmed);
  }
  return out;
}

function trimmedString(value: unknown): string | null {
  return typeof value === 'string' ? value.trim() : null;
}

/** Reads a POST /api/v1/instructor/applications body into the payload the RPC takes. */
export function readApplicationPayload(body: unknown): PayloadRead {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, fields: { payload: 'Send your application as an object.' } };
  }

  const source = body as Record<string, unknown>;
  const fields: ApplicationFields = {};

  const expertise = strings(source.expertise);
  if (
    !expertise ||
    expertise.length < APPLICATION_LIMITS.expertiseMin ||
    expertise.length > APPLICATION_LIMITS.expertiseMax
  ) {
    fields.expertise = 'Choose between 1 and 5 areas of expertise.';
  }

  const biography = trimmedString(source.biography);
  if (
    biography === null ||
    biography.length < APPLICATION_LIMITS.biographyMin ||
    biography.length > APPLICATION_LIMITS.biographyMax
  ) {
    fields.biography = 'Write between 80 and 2,000 characters.';
  }

  // Absent links are an empty list: the RPC defaults the same way.
  const links = source.portfolioLinks === undefined ? [] : strings(source.portfolioLinks);
  if (!links || links.length > APPLICATION_LIMITS.linksMax) {
    fields.portfolioLinks = 'Add up to 5 links.';
  } else if (links.some((link) => !LINK_PATTERN.test(link))) {
    fields.portfolioLinks = 'Each link must start with http:// or https://.';
  }

  const identityReference = trimmedString(source.identityReference);
  if (
    identityReference === null ||
    identityReference.length < APPLICATION_LIMITS.identityMin ||
    identityReference.length > APPLICATION_LIMITS.identityMax
  ) {
    fields.identityReference = 'Give a reference between 3 and 100 characters.';
  }

  if (Object.keys(fields).length > 0) return { ok: false, fields };

  return {
    ok: true,
    payload: {
      expertise: expertise as string[],
      biography: biography as string,
      portfolioLinks: links as string[],
      identityReference: identityReference as string,
    },
  };
}

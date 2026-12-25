import { readAs } from '@/lib/db';

/**
 * Feature flags from `admin.settings` (SN-ORD-001 §4.7).
 *
 * The table is staff-readable, so the flag is read through `orders.setting_bool`, which `anon` may
 * execute because the course page it gates is public. A failed read answers the fallback: an
 * unreachable settings row must not turn a public page into an error, and the safe answer for a
 * payment control is off (D7).
 */
export async function readSettingFlag(key: string, fallback = false): Promise<boolean> {
  try {
    return await readAs('anon', async (client) => {
      const result = await client.query<{ value: boolean }>(
        'select orders.setting_bool($1, $2) as value',
        [key, fallback],
      );
      return result.rows[0]?.value ?? fallback;
    });
  } catch (error) {
    console.error(
      '[settings] flag read failed:',
      error instanceof Error ? error.message : 'unknown error',
    );
    return fallback;
  }
}

/** D7: the Buy control is rendered only when this is on, and it is `false` until the R3 gate. */
export function paymentsEnabled(): Promise<boolean> {
  return readSettingFlag('feature_payments');
}

/**
 * P12-1 D13: the referral routes answer 404 (click) or 403 `feature_disabled` (session routes)
 * while the flag is off, rather than quietly working behind a flag that says otherwise.
 */
export function referralsEnabled(): Promise<boolean> {
  return readSettingFlag('feature_referrals');
}

/**
 * P14-2 / SN-FS-ACA-001 F12: public academy pages return 404 while `feature_academies` is off.
 * The flag is seeded false in migration 20261218100100_academies.sql and opened by an Administrator
 * from `/admin/academies` after review. A failed read answers the safe value, false.
 */
export function academiesEnabled(): Promise<boolean> {
  return readSettingFlag('feature_academies');
}

/**
 * P14-3 / SN-FS-TOOLS-001 F13, SN-BR-420: the public Free Tools hub returns 404 while
 * `feature_tools` is off. The flag is seeded false in migration 20261218100200_tools.sql and opened
 * by an Administrator from `/admin/tools` after verification. A failed read answers false.
 */
export function toolsEnabled(): Promise<boolean> {
  return readSettingFlag('feature_tools');
}

/**
 * P14-5 / SN-FS-LIB-001 F18: the public Knowledge Library hub returns 404 while
 * `feature_library` is off. The flag is seeded false in migration 20261218100300_library.sql and
 * opened by an Administrator from `/admin/library` after review. A failed read answers false.
 */
export function libraryEnabled(): Promise<boolean> {
  return readSettingFlag('feature_library');
}

/**
 * P15-2 / SN-FS-AI-001 F01, SN-BR-429: `feature_ai` is the AI kill switch. It is seeded false in
 * migration 20261218110000_ai_platform.sql and stays false until the SN-QG-001 §5.5 gate is met.
 * All `/api/v1/ai/*` routes answer 404 while it is off.
 */
export function aiEnabled(): Promise<boolean> {
  return readSettingFlag('feature_ai');
}

/**
 * P16-2 / SN-FS-STU-001 F01: `feature_studio` is the Design Studio switch. It is seeded false in
 * migration 20261220130000_studio_core.sql and stays false until the SN-QG-001 §5.6 gate is met.
 * Every `/api/v1/studio/*` route and every Studio page answers 404 while it is off.
 */
export function studioEnabled(): Promise<boolean> {
  return readSettingFlag('feature_studio');
}

/**
 * P17-3 / SN-FS-COM-001 §1: `feature_community` is the Community switch. It is seeded false in
 * migration 20261224120000_community_core.sql. Every `/communities` page and `/api/v1/community/*`
 * route answers 404 while it is off. A failed read answers false.
 */
export function communityEnabled(): Promise<boolean> {
  return readSettingFlag('feature_community');
}

/**
 * P17-4 / SN-FS-OPP-001 §1: `feature_opportunities` is the Opportunities switch. It is seeded
 * false in migration 20261226090000_opportunity_core.sql. Every `/opportunities` page and
 * `/api/v1/opportunities/*` route answers 404 while it is off. A failed read answers false.
 */
export function opportunitiesEnabled(): Promise<boolean> {
  return readSettingFlag('feature_opportunities');
}

import type { Actor, StaffRole } from '@/lib/auth/actor';

export type AdminArea =
  | 'users'
  | 'courses'
  | 'categories'
  | 'academies'
  | 'tools'
  | 'library'
  | 'blog'
  | 'audit'
  | 'instructors'
  | 'pages'
  | 'orders'
  | 'withdrawals'
  | 'refunds'
  | 'ledger'
  | 'referrals'
  | 'ai'
  | 'ai_credits'
  | 'ai_reports'
  | 'ai_support'
  | 'studio'
  | 'community'
  | 'opportunities'
  | 'quiz_retention';

/**
 * Which staff role may do what, per the SN-FS-ADM role table. Kept beside the routes rather than
 * derived from capabilities: the console is a privileged surface and each area names its roles.
 * Writing uses the same table minus the audit log, which is append-only from server code.
 */
const AREA_ROLES: Record<AdminArea, StaffRole[]> = {
  users: ['admin'],
  courses: ['admin', 'course_manager', 'moderator'],
  categories: ['admin', 'course_manager', 'content_manager'],
  // P14-2 / SN-FS-ACA-001 F01–F04, SN-SEC-003 §4.1: academy taxonomy is Content Manager work too.
  academies: ['admin', 'course_manager', 'content_manager'],
  // P14-3 / SN-FS-TOOLS-001 F09/F10, SN-SEC-003 §4.1: Moderator and Course Manager read the tools
  // admin list; writes are narrowed in canWrite (Moderator is read-only, Course Manager and Content
  // Manager hold tool.manage per SN-SEC-003 §4.1).
  tools: ['admin', 'course_manager', 'moderator', 'content_manager'],
  // P14-5 / SN-FS-LIB-001 §2, SN-SEC-003 §4.1: Content Manager and Administrator manage the
  // Library; Course Manager and Moderator see a read-only admin list.
  library: ['admin', 'course_manager', 'moderator', 'content_manager'],
  // P14-6 / SN-FS-CH-001 §2, SN-SEC-003 §4.1: Content Manager and Administrator manage the blog;
  // Course Manager and Moderator read the admin list only.
  blog: ['admin', 'course_manager', 'moderator', 'content_manager'],
  audit: ['admin', 'course_manager', 'moderator', 'finance', 'super_admin'],
  // The three roles that hold `instructor.decide` in SN-SEC-003 s4, matching the
  // `identity.is_staff(array['moderator','course_manager','admin'])` guard in decide_application.
  instructors: ['admin', 'course_manager', 'moderator'],
  // Static page CMS (SN-SPC-001 D7). A moderator reviews courses, not policy or legal text, so
  // this matches `content.require_editor` in the database rather than `instructors`.
  pages: ['admin', 'course_manager'],
  // P11-1 §4.7: the orders console reads through `orders_staff_read`, whose roles are these four.
  // A moderator decides courses and never reads a learner's purchases, so it is not one of them.
  orders: ['admin', 'course_manager', 'finance', 'super_admin'],
  // P11-5 §4.3: the three roles `ledger.decide_withdrawal`, `record_payout` and `fail_payout` admit
  // through `identity.is_staff`. A course manager decides courses, never money, so it is not one.
  withdrawals: ['admin', 'finance', 'super_admin'],
  // P11-6 §4.6: the three roles `payments.decide_refund`, `process_refund` and `fail_refund` admit
  // through `identity.is_staff`. A course manager reads orders but never moves a refund.
  refunds: ['admin', 'finance', 'super_admin'],
  // P11-7 D3: the three reconciliation reads are guarded to `finance` and `super_admin`, the pair
  // `ledger.finance_balances` uses. An Administrator without the finance role reads the console
  // without the money, and a course manager never reads a financial summary.
  ledger: ['finance', 'super_admin'],
  // P12-1 D10: F10/F13/F14 and SN-BR-507 give referral configuration to the two administrator
  // roles, matching `referral.require_admin()` in the database. An instructor is never one of them.
  referrals: ['admin', 'super_admin'],
  // P15-2 / SN-FS-AI-001 §2, SN-SEC-003 §4.2: Administrator manages models, presets, prompts,
  // limits and kill switches; Finance reads credits and costs; Moderator reads the report queue.
  ai: ['admin'],
  ai_credits: ['admin', 'finance', 'super_admin'],
  ai_reports: ['moderator', 'admin'],
  // P15-6 follow-up / SN-FS-AI-001 F20, SN-FS-AIC-001 F14: Support Agent reads balance and run
  // status with audit; Admin and Super Admin may also read. No other role reads support diagnostics.
  ai_support: ['support_agent', 'admin', 'super_admin'],
  // P16-8 / SN-FS-STU-001 §2, SN-UIS-001 §8: Administrator manages Studio templates, fonts,
  // prices and the flag; Finance Manager and Super Administrator read the overview read-only.
  studio: ['admin', 'finance', 'super_admin'],
  // P17-3 / SN-FS-COM-001 §2, §7.1, SN-UIS-001 §8: community_moderator, Administrator and Super
  // Administrator open the Community console. Group, category and guideline edits are narrower
  // (canManageCommunity, or canEditCommunityGroups for Content Manager) and mirroed in the database.
  community: ['community_moderator', 'admin', 'super_admin'],
  // P17-4 / SN-FS-OPP-001 §2, §9: community_moderator, Administrator and Super Administrator
  // open the Opportunities console. Listing edits and publishing are Administrator-only
  // (canManageOpportunities); moderators handle reports only.
  opportunities: ['community_moderator', 'admin', 'super_admin'],
  // SN-QZ-001 Phase 4 s9: proctoring retention is an Administrator setting.
  quiz_retention: ['admin'],
};

export function canAccess(actor: Actor | null, area: AdminArea): actor is Actor {
  if (!actor) return false;
  return actor.roles.some((role) => AREA_ROLES[area].includes(role));
}

/** Roles that may mutate, as opposed to read. */
export function canWrite(actor: Actor | null, area: Exclude<AdminArea, 'audit'>): actor is Actor {
  if (!canAccess(actor, area)) return false;
  // SN-SEC-003 §4.1: a Moderator has a read-only view of the Tools admin list.
  if (area === 'tools') {
    return actor.roles.some(
      (role) => role === 'admin' || role === 'course_manager' || role === 'content_manager',
    );
  }
  // SN-FS-LIB-001 §2, SN-BR-423: only staff with `library.manage` (Administrator, Content Manager)
  // may write, publish, archive or take down Library items; Moderator and Course Manager read only.
  if (area === 'library') {
    return actor.roles.some((role) => role === 'admin' || role === 'content_manager');
  }
  // SN-FS-CH-001 F12, SN-BR-434: only blog.manage roles may write, publish, schedule or archive.
  if (area === 'blog') {
    return actor.roles.some((role) => role === 'admin' || role === 'content_manager');
  }
  // P15-2 / SN-SEC-003 §4.2: only an Administrator holds `ai.manage` and `ai.credit.adjust`.
  if (area === 'ai' || area === 'ai_credits' || area === 'ai_reports' || area === 'ai_support') {
    return actor.roles.includes('admin');
  }
  // P16-8 / SN-FS-STU-001 §2: only an Administrator writes Studio templates, fonts, prices or the flag.
  if (area === 'studio') {
    return actor.roles.includes('admin');
  }
  // P17-3 / SN-FS-COM-001 §7.1: every role that opens the Community console moderates reports.
  if (area === 'community') {
    return actor.roles.some(
      (role) => role === 'community_moderator' || role === 'admin' || role === 'super_admin',
    );
  }
  // P17-4 / SN-FS-OPP-001 §2: every role that opens the Opportunities console moderates reports;
  // listing edits are narrowed by canManageOpportunities.
  if (area === 'opportunities') {
    return actor.roles.some(
      (role) => role === 'community_moderator' || role === 'admin' || role === 'super_admin',
    );
  }
  return true;
}

/**
 * Platform-owned authoring (SN-FS-CM s9, SN-FS-ADM-F34). A moderator reviews courses but never
 * writes them, so this is narrower than the courses area. It matches `courses_staff_insert` and
 * identity.can_author_course in the database, which grant authoring to admin and course_manager.
 */
export function canAuthor(actor: Actor | null): actor is Actor {
  return actor !== null && actor.roles.some((role) => role === 'admin' || role === 'course_manager');
}

/** Reviews the application queue and records decisions (SN-FS-IM-F04/F05). */
export function canDecide(actor: Actor | null): actor is Actor {
  return canAccess(actor, 'instructors');
}

/**
 * Records a course moderation decision (SN-FS-CM-001 §9, SN-FS-ADM-001 §2): moderator, Course
 * Manager and Administrator, matching `identity.is_staff` in `decide_course`. Publishing is
 * narrower than this (SN-CMS-001 G5).
 */
export function canModerate(actor: Actor | null): actor is Actor {
  return canAccess(actor, 'courses');
}

/**
 * Publication of a course (SN-FS-CM-001 §9, SN-FS-ADM-001 §2, SN-CMS-001 G5/D13): Administrator and
 * Course Manager. A moderator reviews courses but never publishes one, so this is narrower than
 * `canModerate` and than the `courses` area itself.
 */
export function canPublish(actor: Actor | null): actor is Actor {
  return actor !== null && actor.roles.some((role) => role === 'admin' || role === 'course_manager');
}

/**
 * The withdrawal queue and its decisions (SN-WDR-001 §4.3, F32/F33): finance, Administrator and
 * Super Administrator, exactly the roles the guarded functions check.
 */
export function canFinanceWithdrawals(actor: Actor | null): actor is Actor {
  return canAccess(actor, 'withdrawals');
}

/**
 * The refund queue and its three decisions (SN-REF-001 §4.6, F10): finance, Administrator and
 * Super Administrator, exactly the roles the guarded functions check.
 */
export function canFinanceRefunds(actor: Actor | null): actor is Actor {
  return canAccess(actor, 'refunds');
}

/**
 * The reconciliation report and its variance detail (SN-REC-001 D3, F27, SN-FS-ADM-F44): finance and
 * Super Administrator, exactly the roles the guarded reads check.
 */
export function canFinanceLedger(actor: Actor | null): actor is Actor {
  return canAccess(actor, 'ledger');
}

/**
 * The referral console (P12-1 D10, F10/F13/F14, SN-BR-507): admin and super_admin, exactly the roles
 * `referral.require_admin()` admits.
 */
export function canConfigureReferrals(actor: Actor | null): actor is Actor {
  return canAccess(actor, 'referrals');
}

/**
 * Which About page the public sees (P8-13 follow-up): the platform setting `about_page_written` lives
 * in `admin.settings`, whose write policy `settings_admin_write` admits the Administrator role alone.
 * A Course Manager edits page text but cannot change which page is drawn, so this is narrower than
 * `canAccess(actor, 'pages')` on purpose — it mirrors the database rather than widening it here.
 */
export function canSwitchAboutSource(actor: Actor | null): actor is Actor {
  return actor !== null && actor.roles.includes('admin');
}

/**
 * The public academy flag `feature_academies` lives in `admin.settings`, whose write policy admits
 * the Administrator role alone (settings_admin_write). The guarded database function
 * `catalogue.set_academy_visibility` admits the same role and refuses everyone else, including
 * super_admin. Kept separate from academy taxonomy management on purpose: Content Manager and
 * Course Manager may edit academies but not open or close the public hub.
 */
export function canSwitchAcademyVisibility(actor: Actor | null): actor is Actor {
  return actor !== null && actor.roles.includes('admin');
}

/**
 * P14-3 / SN-FS-TOOLS-001 F13, SN-BR-420: `feature_tools` is opened by an Administrator from
 * `/admin/tools`. The database function `tools.set_tools_visibility` admits the same role alone.
 */
export function canSwitchToolsVisibility(actor: Actor | null): actor is Actor {
  return actor !== null && actor.roles.includes('admin');
}

/**
 * P14-5 / SN-FS-LIB-001 F18: `feature_library` is opened by an Administrator alone, matching the
 * database guard in `library.set_library_visibility`.
 */
export function canSwitchLibraryVisibility(actor: Actor | null): actor is Actor {
  return actor !== null && actor.roles.includes('admin');
}

/**
 * `instructor.revoke` belongs to `admin` alone (SN-SEC-003 s4), which is also the guard in
 * `revoke_instructor`. Kept narrower than `canDecide` on purpose.
 */
export function canRevokeInstructor(actor: Actor | null): actor is Actor {
  return actor !== null && actor.roles.includes('admin');
}

/** P15-2 / SN-SEC-003 §4.2: `ai.manage` and `ai.credit.adjust` belong to the Administrator. */
export function canManageAi(actor: Actor | null): actor is Actor {
  return actor !== null && actor.roles.includes('admin');
}

/** P15-2 / SN-SEC-003 §4.2: Finance Manager and Administrator read all credit ledgers and costs. */
export function canReadAiCredits(actor: Actor | null): actor is Actor {
  return actor !== null && actor.roles.some((role) => role === 'admin' || role === 'finance' || role === 'super_admin');
}

/** P15-2 / SN-SEC-003 §4.2: `ai.report.review` belongs to Moderator and Administrator. */
export function canReviewAiReports(actor: Actor | null): actor is Actor {
  return actor !== null && actor.roles.some((role) => role === 'moderator' || role === 'admin');
}

/** P15-6 follow-up / SN-FS-AI-001 F20, SN-FS-AIC-001 F14: Support Agent, Admin and Super Admin read audited support diagnostics. */
export function canReadAiSupport(actor: Actor | null): actor is Actor {
  return actor !== null && actor.roles.some((role) => role === 'support_agent' || role === 'admin' || role === 'super_admin');
}

/** P15-2 / SN-FS-AI-001 §7.4: only an Administrator opens or closes `feature_ai`. */
export function canSwitchAiVisibility(actor: Actor | null): actor is Actor {
  return canManageAi(actor);
}

/** P16-8 / SN-FS-STU-001 §2: `studio.manage` belongs to the Administrator alone. */
export function canManageStudio(actor: Actor | null): actor is Actor {
  return actor !== null && actor.roles.includes('admin');
}

/** P16-8 / SN-FS-STU-001 §2: Administrator, Finance Manager and Super Administrator read the Studio overview. */
export function canReadStudioAdmin(actor: Actor | null): actor is Actor {
  return actor !== null && actor.roles.some((role) => role === 'admin' || role === 'finance' || role === 'super_admin');
}

/** P17-3 / SN-FS-COM-001 §7.1: community_moderator, Administrator and Super Administrator moderate reports. */
export function canModerateCommunity(actor: Actor | null): actor is Actor {
  return actor !== null && actor.roles.some((role) => role === 'community_moderator' || role === 'admin' || role === 'super_admin');
}

/** P17-3 / SN-FS-COM-001 §3: Administrator and Content Manager edit groups, categories and guidelines; only an Administrator publishes or archives a group. */
export function canEditCommunityGroups(actor: Actor | null): actor is Actor {
  return actor !== null && actor.roles.some((role) => role === 'content_manager' || role === 'admin' || role === 'super_admin');
}

/** P17-3 / SN-FS-COM-001 §3, §7.1: only an Administrator publishes or archives groups and ends a ban. */
export function canManageCommunity(actor: Actor | null): actor is Actor {
  return actor !== null && actor.roles.some((role) => role === 'admin' || role === 'super_admin');
}

/** P17-4 / SN-FS-OPP-001 §2: community_moderator, Administrator and Super Administrator review opportunity reports. */
export function canModerateOpportunities(actor: Actor | null): actor is Actor {
  return actor !== null && actor.roles.some((role) => role === 'community_moderator' || role === 'admin' || role === 'super_admin');
}

/** P17-4 / SN-FS-OPP-001 §2, §3: only an Administrator and Super Administrator create, verify, publish, edit, unpublish, restore or archive a listing. */
export function canManageOpportunities(actor: Actor | null): actor is Actor {
  return actor !== null && actor.roles.some((role) => role === 'admin' || role === 'super_admin');
}

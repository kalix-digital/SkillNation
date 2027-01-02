# API Specification — ednori

| Field | Value |
|---|---|
| Document ID | SN-API-001 |
| Title | API Specification |
| Version | 1.32 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 1 January 2027 |
| Related | SN-SRS-001, SN-SDD-001, SN-DBD-001, SN-SEC-003, SN-FS-ACA-001, SN-FS-TOOLS-001, SN-FS-LIB-001, SN-FS-CH-001, SN-FS-AI-001, SN-FS-AIC-001, SN-FS-STU-001, SN-DSS-001, SN-FS-COM-001, SN-FS-OPP-001 |

---

## 1. SCOPE AND STYLE

The platform exposes a REST-style HTTP API under `/api/v1`, consumed by the web application's own client
components. The API is designed so that a mobile application in Release 10 can use it without redesign.

| Aspect | Decision |
|---|---|
| Protocol | HTTPS only |
| Format | JSON request and response bodies (`application/json; charset=utf-8`) |
| Authentication | Session cookie for browser; bearer token permitted for future clients |
| Versioning | Path version `/api/v1`; breaking changes require a new version |
| Naming | Plural nouns for resources; kebab-case paths; camelCase JSON fields |
| Idempotency | `Idempotency-Key` header required on financial mutations |
| Time format | ISO 8601 UTC (`2026-11-15T10:30:00Z`) |
| Money format | `{ "amount": 1000000, "currency": "NGN" }` where amount is minor units (kobo) |
| Pagination | Cursor-based: `?limit=20&cursor=<opaque>` |
| Filtering | Query parameters, validated against allow-lists |
| Sorting | `?sort=field` or `?sort=-field` for descending |

---

## 2. AUTHENTICATION AND AUTHORISATION

| Concern | Rule |
|---|---|
| Session | HttpOnly, Secure, SameSite=Lax cookie issued after login |
| Token refresh | Session rotation on privilege change; absolute expiry default 30 days |
| CSRF | Same-site cookie plus origin check on mutations |
| Roles | `student` (default capability), `instructor`, `moderator`, `course_manager`, `admin`, `finance` (labelled Finance Manager), `content_manager` (R5); `community_moderator` and `support_agent` added in their phases |
| Authorisation | Every endpoint declares required capability; server checks ownership and entitlement |
| Anonymous access | Catalogue read endpoints only |

### 2.1 Error format

```json
{
  "error": {
    "code": "entitlement_required",
    "message": "You do not have access to this lesson.",
    "fields": {},
    "correlationId": "01HBX3Z6K4G8S2V9QY7T0M5R1C"
  }
}
```

| HTTP | When | Example codes |
|---|---|---|
| 400 | Malformed request | `invalid_json` |
| 401 | Not authenticated | `unauthenticated`, `session_expired` |
| 403 | Authenticated but not allowed | `forbidden`, `entitlement_required`, `instructor_not_approved` |
| 404 | Resource absent or not visible | `course_not_found` |
| 409 | State conflict | `course_not_published`, `order_already_fulfilled`, `insufficient_balance` |
| 422 | Validation failure | `validation_failed` with `fields` |
| 429 | Rate limited | `rate_limited` with `Retry-After` |
| 500 | Unexpected error | `internal_error` (no internal detail) |
| 502 | Provider failure | `provider_error` |

### 2.2 Mobile client token session (SN-MOB-001, SN-DEC-076)

Cookies are not a session store for a native app. A client that sends `x-sn-client: mobile` takes the
token path; browser requests keep the HttpOnly cookie pair unchanged.

| Concern | Rule |
|---|---|
| Login | `POST /api/v1/auth/login` with `x-sn-client: mobile` returns `accessToken`, `refreshToken` and `expiresIn` in `data` and sets no cookies. Device binding through `x-sn-device` is required as on web |
| Use | Requests send `Authorization: Bearer <accessToken>`. The cookie pair is checked first, so a web request never changes behaviour |
| Refresh | `POST /api/v1/auth/refresh` with `{ "refreshToken": "..." }` returns a new `accessToken`, `refreshToken` and `expiresIn`. A suspended or deactivated account answers `403 account_inactive` and the fresh token is revoked |
| Logout | `POST /api/v1/auth/logout` with `x-sn-client: mobile` answers `200 { "data": { "signedOut": true } }` instead of clearing cookies (browser answer stays `204`) |
| Config | `GET /api/v1/config` (public) returns `data.features` with `ai`, `studio`, `community` and `opportunities` booleans |
| Limits | Login and refresh use the authentication rule (5 per 15 minutes per IP) |

---

## 3. ENDPOINT CATALOGUE

### 3.1 Authentication (SN-MOD-002)

| ID | Method | Path | Auth | Purpose |
|---|---|---|---|---|
| SN-API-001 | POST | `/api/v1/auth/register` | Public | Create account, send verification |
| SN-API-002 | POST | `/api/v1/auth/verify-email` | Public | Verify email token |
| SN-API-003 | POST | `/api/v1/auth/resend-verification` | Public | Resend verification (rate limited) |
| SN-API-004 | POST | `/api/v1/auth/login` | Public | Create session |
| SN-API-005 | POST | `/api/v1/auth/logout` | Session | Revoke session |
| SN-API-006 | POST | `/api/v1/auth/forgot-password` | Public | Send reset email (rate limited) |
| SN-API-007 | POST | `/api/v1/auth/reset-password` | Public | Consume reset token |
| SN-API-008 | GET | `/api/v1/me` | Session | Current actor, capabilities, instructor status |
| SN-API-009 | PATCH | `/api/v1/me` | Session | Update profile |
| SN-API-010 | POST | `/api/v1/me/password` | Session | Change password |
| SN-API-211 | POST | `/api/v1/account/region` | Session, verified | Save profile country (`country`) and time zone (`timezone`) through `identity.record_own_region`; sets the `sn_tz` cookie; answers `422` (`validation_failed`) with an `invalid_country` or `invalid_timezone` field message when a value is not valid (P20-1, SN-DEC-057) |

**Device binding (P20-1, SN-DEC-057).** Session-creating flows (`SN-API-001`, `SN-API-002`, `SN-API-004`, `SN-API-007`) require the `x-sn-device` header that carries the browser fingerprint; the server stores only its SHA-256 hash. They answer `422` (`validation_failed`) when the header is missing, `403` (`device_in_use`) when the device is bound to another account, and `403` (`device_mismatch`) when the account is bound to another device; registration checks the hash before the account is created. A refused session is revoked at once. Login, email verification and region save set the `sn_tz` HttpOnly cookie so server-rendered dates use the profile time zone.

### 3.2 Catalogue (SN-MOD-001, SN-MOD-005)

| ID | Method | Path | Auth | Purpose |
|---|---|---|---|---|
| SN-API-011 | GET | `/api/v1/courses` | Public | Published catalogue with search/filter/sort |
| SN-API-012 | GET | `/api/v1/courses/{slug}` | Optional | Course detail with curriculum outline |
| SN-API-013 | GET | `/api/v1/categories` | Public | Category taxonomy |
| SN-API-014 | GET | `/api/v1/courses/{slug}/reviews` | Public | Published reviews (R4) |
| SN-API-015 | GET | `/api/v1/instructors/{slug}` | Public | Instructor profile and published courses |

### 3.3 Enrolment and learning (SN-MOD-003, SN-MOD-004)

| ID | Method | Path | Auth | Purpose |
|---|---|---|---|---|
| SN-API-020 | POST | `/api/v1/courses/{slug}/enrol` | Session | Enrol in a free course |
| SN-API-021 | GET | `/api/v1/me/enrolments` | Session | Learner dashboard list |
| SN-API-022 | GET | `/api/v1/me/enrolments/{courseId}` | Session | Progress detail |
| SN-API-023 | GET | `/api/v1/learn/{courseId}/lessons/{lessonId}` | Session | Lesson payload + signed media URL |
| SN-API-024 | POST | `/api/v1/learn/{courseId}/lessons/{lessonId}/complete` | Session | Mark lesson complete (idempotent) |
| SN-API-025 | POST | `/api/v1/learn/{courseId}/lessons/{lessonId}/position` | Session | Save playback position |
| SN-API-026 | GET | `/api/v1/learn/{courseId}/resources/{resourceId}` | Session | Signed download URL |

### 3.4 Orders and payments (SN-MOD-009)

| ID | Method | Path | Auth | Purpose |
|---|---|---|---|---|
| SN-API-030 | POST | `/api/v1/orders` | Session | Create order for a paid course |
| SN-API-031 | POST | `/api/v1/orders/{reference}/pay` | Session | Initialise provider transaction |
| SN-API-032 | GET | `/api/v1/orders/{reference}` | Session | Order status |
| SN-API-033 | GET | `/api/v1/me/orders` | Session | Purchase history |
| SN-API-034 | POST | `/api/v1/orders/{reference}/verify` | Session | Client-triggered verification (server re-checks provider) |
| SN-API-035 | GET | `/api/v1/receipts/{reference}` | Session | Receipt rendering |
| SN-API-036 | POST | `/api/v1/orders/{reference}/refund-request` | Session | Request refund per policy |
| SN-API-037 | POST | `/api/v1/webhooks/payments` | Signed | Provider webhook (no session) |

### 3.5 Instructor (SN-MOD-006, SN-MOD-007)

| ID | Method | Path | Auth | Purpose |
|---|---|---|---|---|
| SN-API-040 | POST | `/api/v1/instructor/applications` | Session | Submit instructor application |
| SN-API-041 | GET | `/api/v1/instructor/applications/me` | Session | Application status |
| SN-API-042 | GET | `/api/v1/instructor/courses` | Instructor | Owned courses |
| SN-API-043 | POST | `/api/v1/instructor/courses` | Instructor | Create course draft |
| SN-API-044 | PATCH | `/api/v1/instructor/courses/{courseId}` | Instructor | Update metadata |
| SN-API-045 | POST | `/api/v1/instructor/courses/{courseId}/chapters` | Instructor | Add chapter |
| SN-API-046 | PATCH | `/api/v1/instructor/courses/{courseId}/chapters/reorder` | Instructor | Reorder chapters |
| SN-API-047 | POST | `/api/v1/instructor/courses/{courseId}/chapters/{chapterId}/lessons` | Instructor | Add lesson |
| SN-API-048 | PATCH | `/api/v1/instructor/courses/{courseId}/lessons/{lessonId}` | Instructor | Update lesson |
| SN-API-049 | POST | `/api/v1/instructor/courses/{courseId}/submit` | Instructor | Submit for review |
| SN-API-050 | POST | `/api/v1/uploads/intent` | Instructor/Admin | Request upload authorisation |
| SN-API-051 | GET | `/api/v1/instructor/analytics` | Instructor | Own-course analytics |
| SN-API-052 | GET | `/api/v1/instructor/earnings` | Instructor | Earnings list with commission shown |

### 3.6 Withdrawals (SN-MOD-011)

| ID | Method | Path | Auth | Purpose |
|---|---|---|---|---|
| SN-API-060 | GET | `/api/v1/instructor/balance` | Instructor | Available and pending balance |
| SN-API-061 | POST | `/api/v1/instructor/withdrawals` | Instructor | Request withdrawal |
| SN-API-062 | GET | `/api/v1/instructor/withdrawals` | Instructor | Withdrawal history |
| SN-API-063 | GET | `/api/v1/instructor/bank-accounts` | Instructor | Saved bank accounts |
| SN-API-064 | POST | `/api/v1/instructor/bank-accounts` | Instructor | Add account (name verification) |

### 3.7 Referral (SN-MOD-008)

| ID | Method | Path | Auth | Purpose |
|---|---|---|---|---|
| SN-API-070 | GET | `/api/v1/me/referral` | Session | Referral code and stats |
| SN-API-071 | POST | `/api/v1/referrals/click` | Public | Record click (server-side attribution attempt) |
| SN-API-072 | GET | `/api/v1/me/referrals` | Session | Referral list with qualification state |
| SN-API-073 | GET | `/api/v1/me/unlocks` | Session | Courses unlocked and progress toward threshold |

### 3.8 Reviews and certificates (SN-MOD-016, SN-MOD-014)

| ID | Method | Path | Auth | Purpose |
|---|---|---|---|---|
| SN-API-080 | POST | `/api/v1/courses/{courseId}/reviews` | Enrolled session | Submit review |
| SN-API-081 | PATCH | `/api/v1/reviews/{reviewId}` | Owner | Update own review |
| SN-API-090 | GET | `/api/v1/me/certificates` | Session | Own certificates |
| SN-API-091 | GET | `/api/v1/certificates/{reference}` | Public | Verify certificate facts |
| SN-API-092 | GET | `/api/v1/certificates/{reference}/document` | Owner/Public per policy | Signed document URL |

### 3.9 Admin (SN-MOD-017)

| ID | Method | Path | Auth | Purpose |
|---|---|---|---|---|
| SN-API-100 | GET | `/api/v1/admin/users` | Admin | User search and list |
| SN-API-101 | PATCH | `/api/v1/admin/users/{userId}` | Admin | Status or role change |
| SN-API-102 | GET | `/api/v1/admin/instructors/applications` | Moderator/Admin | Review queue |
| SN-API-103 | POST | `/api/v1/admin/instructors/applications/{id}/decision` | Moderator/Admin | Approve/reject/request changes |
| SN-API-104 | POST | `/api/v1/admin/courses/{courseId}/decision` | Moderator/Admin | Moderation decision |
| SN-API-105 | POST | `/api/v1/admin/courses/{courseId}/publish` | Admin | Publish/unpublish |
| SN-API-106 | CRUD | `/api/v1/admin/categories` | Admin | Category management |
| SN-API-107 | GET | `/api/v1/admin/withdrawals` | Finance | Withdrawal queue |
| SN-API-108 | POST | `/api/v1/admin/withdrawals/{id}/decision` | Finance | Approve/reject payout |
| SN-API-109 | GET | `/api/v1/admin/ledger/summary` | Finance | Period totals and reconciliation |
| SN-API-110 | GET | `/api/v1/admin/audit-log` | Admin | Filterable audit entries |
| SN-API-111 | GET/PUT | `/api/v1/admin/settings` | Admin | Platform policy settings |
| SN-API-112 | GET | `/api/v1/admin/reports/{report}` | Admin/Finance | CSV export |
| SN-API-113 | POST | `/api/v1/admin/entitlements/grant` | Admin | Manual entitlement grant |
| SN-API-114 | POST | `/api/v1/admin/referrals/{id}/revoke` | Admin | Revoke fraudulent unlock |

### 3.10 Productivity (SN-MOD-021, 022, 026, 001, 018) — R5

| ID | Method | Path | Auth | Purpose |
|---|---|---|---|---|
| SN-API-120 | GET | `/api/v1/academies` | Public | Active academies with real category and course counts |
| SN-API-121 | GET | `/api/v1/academies/{slug}` | Public | Active academy with active categories and published courses |
| SN-API-122 | GET | `/api/v1/tools` | Public | Active tools with optional `category` and `q` filter |
| SN-API-123 | GET | `/api/v1/tools/{slug}` | Public | Tool metadata and related published content |
| SN-API-124 | GET | `/api/v1/library` | Public | Published resources with search, category, tag, type, academy and page |
| SN-API-125 | GET | `/api/v1/library/{slug}` | Public | Published resource detail and related published items |
| SN-API-126 | POST | `/api/v1/library/{slug}/download` | Public, rate limited | Signed download URL (5 min) or external link target; increments real counter |
| SN-API-127 | GET | `/api/v1/search` | Public, rate limited | Unified search across courses, tools, library, articles |
| SN-API-128 | GET | `/api/v1/blog` | Public | Published posts with search, category, tag and page |
| SN-API-129 | GET | `/api/v1/blog/{slug}` | Public | Published post with related posts and Library resources |
| SN-API-130 | CRUD | `/api/v1/admin/academies` | Content Manager/Admin | List, create, update, deactivate academies (`academy.manage`) |
| SN-API-131 | POST | `/api/v1/admin/academies/reorder` | Content Manager/Admin | Reorder academies in one transaction |
| SN-API-132 | PATCH | `/api/v1/admin/categories/{id}` | Content Manager/Admin | Assign a category to an academy |
| SN-API-133 | CRUD | `/api/v1/admin/tools` | Content Manager/Admin | Edit tool metadata, order and visibility (`tool.manage`) |
| SN-API-134 | CRUD | `/api/v1/admin/library/categories` | Content Manager/Admin | Library categories and tags (`library.manage`) |
| SN-API-135 | GET/POST | `/api/v1/admin/library/resources` | Content Manager/Admin | List resources; create draft with file upload or external link |
| SN-API-136 | PATCH | `/api/v1/admin/library/resources/{id}` | Content Manager/Admin | Edit metadata; replace file or link with rights confirmation |
| SN-API-137 | POST | `/api/v1/admin/library/resources/{id}/publish` | Content Manager/Admin | Publish (rights required), archive, restore or take down with reason |
| SN-API-138 | GET/POST | `/api/v1/admin/blog` | Content Manager/Admin | List posts; create draft (`blog.manage`) |
| SN-API-139 | PATCH/POST | `/api/v1/admin/blog/{id}` | Content Manager/Admin | Edit, preview, publish, schedule, unpublish, archive or roll back |
| SN-API-140 | GET | `/api/v1/admin/blog/{id}/versions` | Content Manager/Admin | Append-only version list for comparison and rollback |

Admin tool and blog mutations accept a JSON body validated against the owning spec; file uploads use
multipart/form-data and return `422` with field errors on invalid type or size. Content Manager calls to finance,
user-management or settings-write endpoints return `403`.

### 3.11 ednori AI (SN-MOD-023, SN-MOD-024) — R6

All `/api/v1/ai/*` routes return `404` while `feature_ai` is off. No route accepts a model ID, provider key, system
prompt, price or credit amount from the client. User routes require a signed-in, email-verified account.

| ID | Method | Path | Auth | Purpose |
|---|---|---|---|---|
| SN-API-150 | GET | `/api/v1/ai/presets` | Public | Enabled preset metadata (key, name, description, allowed attachments); never prompt text |
| SN-API-151 | GET | `/api/v1/ai/conversations` | Account | Own conversations, cursor paginated, newest first |
| SN-API-152 | POST | `/api/v1/ai/conversations` | Account | Create a conversation for an enabled preset |
| SN-API-153 | GET | `/api/v1/ai/conversations/{id}` | Owner | Own conversation with messages and run status |
| SN-API-154 | PATCH | `/api/v1/ai/conversations/{id}` | Owner | Rename conversation |
| SN-API-155 | DELETE | `/api/v1/ai/conversations/{id}` | Owner | Delete own conversation and messages |
| SN-API-156 | POST | `/api/v1/ai/conversations/{id}/messages` | Owner, rate limited | Validate, safety-check, hold credits, call provider and stream the response (`text/event-stream`) |
| SN-API-157 | POST | `/api/v1/ai/runs/{id}/cancel` | Owner | Stop an active run; release unused hold |
| SN-API-158 | POST | `/api/v1/ai/runs/{id}/feedback` | Owner | Thumbs up or down with optional comment |
| SN-API-159 | POST | `/api/v1/ai/runs/{id}/report` | Owner | Report a response; creates a review queue item |
| SN-API-160 | GET | `/api/v1/ai/usage` | Account | Own quota, remaining daily allowance and credit balance (claims today's daily free credits first, P15-7) |
| SN-API-161 | GET | `/api/v1/ai/credits` | Account | Own balance, live lots with expiry, active holds and `dailyFreeCredits` (claims today's daily free credits first, P15-7) |
| SN-API-162 | GET | `/api/v1/ai/credits/packages` | Public | Active credit packages with NGN price and credits |
| SN-API-163 | POST | `/api/v1/ai/credits/purchase` | Account, rate limited | Create an NGN order for a credit package through the existing checkout (SN-API-100 path) |
| SN-API-164 | GET | `/api/v1/ai/credits/ledger` | Account | Own append-only credit entries, cursor paginated |
| SN-API-165 | CRUD | `/api/v1/admin/ai/models` | Admin | List, add, edit, enable/disable model roles and prices (`ai.manage`) |
| SN-API-166 | CRUD | `/api/v1/admin/ai/presets` | Admin | List, edit limits and enable/disable presets (`ai.manage`) |
| SN-API-167 | GET/POST | `/api/v1/admin/ai/prompts` | Admin | List prompts and versions; save draft, publish, archive or roll back (`ai.manage`) |
| SN-API-168 | CRUD/POST | `/api/v1/admin/ai/credits` | Admin; Finance read | Manage packages and rate card; issue promotional credits or adjustments with a reason; read all ledgers and cost/margin reports |
| SN-API-169 | PATCH | `/api/v1/admin/ai/controls` | Admin | Set spend cap, under-18 ceiling, daily free credits amount (`dailyFreeCredits`), rate limits and kill switches (`ai.manage`) |
| SN-API-170 | GET/POST | `/api/v1/admin/ai/reports` | Moderator/Admin | Safety report queue; mark reviewed, actioned or dismissed with note |

**P15-2 status (18 December 2026).** SN-API-160, 161, 162, 164 and 165…170 are implemented with
the `ai` schema and credit ledger, together with `GET/POST /api/internal/jobs/ai` behind `JOBS_SECRET`
(lot expiry and daily usage refresh; not part of the public API). Conversation, message, run cancel,
feedback and report routes SN-API-151…159 remain P15-3; purchase SN-API-163 remains P15-5. While
`feature_ai` is off every `/api/v1/ai/*` route answers `404`; admin routes answer to their role
guards. Admin mutation routes accept JSON bodies and answer `422` with field errors. No route accepts
a model ID, provider key, system prompt, price or credit amount from the client for a run.

**P15-3 status (18 December 2026).** SN-API-150…159 are implemented: public enabled preset metadata;
owner conversation list (cursor), create, detail, rename and delete; the streaming message route
(`text/event-stream` with `meta`, `delta`, `done`, `refused` or `error`); cancel; feedback; report.
Pre-call failures use the statuses in §4.10: `404` flag off/unknown/not owner, `401` unverified,
`402` no credits (field `packages: /ai/credits`), `403` account or age restrictions, `422` validation
or `safety_refused`, `429` with `Retry-After` and a `limit` field, `503` spend cap or provider
unavailable. The message route calls the provider only through the server `AiProvider` port (OpenAI
adapter, key from server environment); no live call runs in the tests. Purchase SN-API-163 remains
P15-5.

**P15-4 status (19 December 2026).** Migration `20261218130000_ai_presets_guardrails.sql` seeds the
thirteen presets from SN-FS-AI-001 §4.3 (enabled, approved order, default model roles, limits and
allowed document types) and one published prompt version per preset with its role guardrails and a
test record. Every preset is still served by the one orchestrator and credit/safety path; the
platform safety preamble is prepended in server code, so no preset can remove it. No new route is
added. A design brief sent to the `design` preset (and a design brief sent to `general`) is
answered without a provider call or credit charge: the stream sends `delta` with the routing
explanation and `done` with `runId: null`, `creditsCharged: 0`, `balance` unchanged, `label` and
`route: { "target": "/studio", "label": "Open Design Studio" }`; no `meta` event is sent. The
`/studio` page is an honest wait page until R7 (P16), and the answer never imitates an editable
design. The hosted database holds the migration (`20261218130000`, ledger 76) with all 13 presets,
13 prompts and 13 published prompt versions seeded and verified; `feature_ai` remains false.

**P15-5 status (19 December 2026).** SN-API-163 is implemented. `POST /api/v1/ai/credits/purchase`
takes `packageId` and an optional `idempotencyKey`, never an amount, currency or credit count; the
guarded function snapshots the package and creates an NGN order through the existing checkout
(`/checkout/{reference}`). It answers `201` for a new order, `200` for the same live key, `404`
among other cases while `feature_ai` is off or the package is unknown, `409` for an inactive
package, `422` for an invalid body and `429` with `Retry-After` after 10 requests per hour per
account. `GET /api/v1/admin/ai/credits` now also returns all account credit balances, recent
credit entries, package sales and provider usage/cost rows for Administrator and Finance, read
through guarded database functions. Migration `20261219100000_ai_credit_checkout.sql` activates
the three default packages, adds credit-order snapshots to `orders.orders`, extends fulfilment and
refund reversal for credit lots and adds the staff ledger reads; no transfer, cash-out or
credit-to-cash endpoint exists. Migration `20261219100000_ai_credit_checkout.sql` is in the hosted
ledger (ledger 77, latest `20261219100000`; three active packages, credit order columns and
constraints, and the seven functions verified); the site is not yet deployed with this change,
and `feature_ai` remains false.

**P15-6 status (20 December 2026).** `GET /api/v1/admin/ai/credits` adds two guarded staff reads for
Administrator and Finance, `costDaily` and `negativeMarginRuns`, backed by `ai.staff_cost_daily(limit)` and
`ai.staff_negative_margin_runs(limit)` (migration `20261220100000_ai_cost_dashboard.sql`, applied to the hosted
database on 20 December 2026; hosted ledger 80, latest `20261220120000`). `costDaily` rows carry `day`, `runs`, `providerCostUsdMicros`, `providerCostMinor`,
`creditsCharged`, `creditRevenueMinor`, `marginMinor` and `negativeMarginRuns`; `negativeMarginRuns` rows
carry `runId`, `startedAt`, `modelName`, `presetKey`, `creditsCharged`, `providerCostUsdMicros`,
`fxNgnPerUsd` and `marginMinor`. Provider cost in naira uses each run's recorded FX rate; credit revenue
values captured credits at ₦1.00 each. No route or action is added, no message text or account contact
detail is returned, and no cash-out or transfer action exists.

**P15-6 follow-up status (20 December 2026).** Two migrations add the remaining AI gate code; all three P15-6
migrations were applied to the hosted database on 20 December 2026 (ledger 80 = 80 files).
`20261220110000_support_agent_role.sql` adds the `support_agent` staff role. `20261220120000_ai_spend_alerts_support.sql`
adds: (a) the daily spend alert path — `ai.evaluate_spend_alert` and a completed-run trigger write one
`admin.audit_log` row (`ai.spend_alert`) plus one in-app notice and one queued `ai_spend_alert@1` email to
Admin, Finance and Super Admin at 70% and 90% of `ai.daily_spend_cap_usd`, once per UTC day per threshold; the
cap refusal in `ai.begin_run` is unchanged; and (b) `GET /api/v1/admin/ai/support` (query `accountId`, `ticket`,
optional `includeContent=true`) backed by `ai.support_diagnostics(account, ticket, include_content)`. The read is
guarded to Support Agent, Administrator and Super Admin; it returns balance, live lots, recent credit entries
and recent run status, hides conversation content by default and writes `ai.support_diagnostics` audit on every
read and `ai.support_content_viewed` when content is requested. No write route or action is added. The commits
are pushed to `main`; no deployment was verified and `feature_ai` remains false.

**P15-7 status (23 December 2026).** Daily free AI credits (SN-FS-AIC-001 §4, SN-DEC-053). Migration
`20261223110000_ai_daily_free_credits.sql` adds the Administrator control `ai.daily_free_credits` (default 5,
0–1000, 0 disables), the `daily_free` lot source and entry kind, the end-of-UTC-day expiry rule for daily free
lots, the owner function `ai.claim_daily_free_credits()` and the internal grant called by `ai.begin_run` and
`studio.place_job_hold` before the hold check. No new route: `GET /api/v1/ai/usage` and `GET /api/v1/ai/credits`
claim today's free credits before reading the balance, and the credits response adds `dailyFreeCredits` plus the
`daily_free` lot and entry kinds. `PATCH /api/v1/admin/ai/controls` accepts `dailyFreeCredits`. The grant is
idempotent per account per UTC day; free credits expire at the end of the day and renew the next day. No
transfer, cash-out or withdrawal path is added. Migration `20261223110000_ai_daily_free_credits.sql` was applied
to the hosted database on 23 December 2026 at the owner's instruction (ledger 88, latest `20261223110000`); the
application code for the credits response and screens is not deployed yet, so the live API and pages do not
return `dailyFreeCredits` until the next deployment.

**P15-8 status (23 December 2026).** Time-based AI credit billing (SN-FS-AIC-001 v1.2, SN-DEC-055). Migration
`20261224100000_ai_time_credits.sql` sets 1 credit = 1 second of answer time: `ai.complete_run` charges
`greatest(1, ceil(latency_ms / 1000))` credits, `ai.run_estimate` adds `holdSeconds` from `ai.hold_seconds`
(default 60), and `ai.daily_free_credits` defaults to 300 (control range 0–86400). `ai.set_control` and
`PATCH /api/v1/admin/ai/controls` accept `holdSeconds`; the daily free amount remains the Administrator control
`dailyFreeCredits` and can be changed at any time. `POST /api/v1/ai/conversations/{id}/messages` and
`GET /api/v1/ai/credits` keep their shapes: `done.creditsCharged` is now the answer seconds (minimum 1),
`meta.creditHold` is the time hold, and the credits response keeps `dailyFreeCredits`, lots and entries. Token
counts and provider cost are still recorded on the run for cost and margin reports. No new route, transfer or
cash-out path is added. The migration is not applied to the hosted database and the code is not deployed yet.

### 3.12 AI Design Studio (SN-MOD-025) — R7, P16-2 shell, P16-3 editor, P16-4 Mode 1, P16-5 Modes 2/5, P16-6 Mode 4, P16-7 Mode 3 and P16-8 templates/admin implemented

**Authority:** SN-FS-STU-001 and SN-DSS-001 (both approved 20 December 2026). Every `/api/v1/studio/*` route
answers `404` while `feature_studio` is off; Studio use needs a signed-in, active, email-verified account aged 18+.
Request bodies never carry a price, credit amount, provider key or client-supplied account id. **Implemented in
P16-2:** SN-API-171, SN-API-172, SN-API-173, SN-API-174 (upload plus `GET` asset list) with rate limits (reads
60/min, writes 30/min, uploads 30/hour per account). `POST /api/v1/studio/projects` also accepts `duplicateOf` to
copy an owned project's current version; `POST /api/v1/studio/projects/{id}/versions` saves a manual document
version (`{ document, note? }`) or restores one as a new version (`{ versionId, note? }`). **Implemented in P16-3:**
`GET /api/v1/studio/projects/{id}/versions?versionId=...` returns one owned version with its document for the
before/after compare view (otherwise the list is unchanged); `POST .../versions` refuses changes to a locked layer
from the previous version (unlocking it alone is allowed). The editor renders the canonical renderer markup with
layers, drag/resize, properties, undo/redo, zoom, compare, autosave and browser PNG/JPG/PDF export; there is no
server-side export route yet. **Implemented in P16-4:** SN-API-175 `POST /api/v1/studio/projects/{id}/generate`
(body `{ brief, idempotencyKey? }`, `Idempotency-Key` header accepted; answers `503 provider_unavailable` while
`feature_ai` is off; 10/min generate limit; `202` with the job record, quality report, result version or
`clarifyingQuestions` when critical facts are missing), SN-178 `GET .../jobs/{jobId}` (job status, quality report,
credit outcome, result version id; owner only) and SN-179 `POST .../jobs/{jobId}/cancel` (cancels a queued, dispatched
or running job and releases the hold in full). Mode 1 jobs run synchronously in the request through the shared
`AiProvider`; provider cost/margin rows in `ai.runs` and raster image generation wait for the AI sandbox gate and
worker host (SN-DEC-048). **Implemented in P16-5:** SN-API-176 `POST /api/v1/studio/projects/{id}/analyze` (body
`{ mode?, assetId?, question?, idempotencyKey? }`, `Idempotency-Key` header accepted; answers `503 provider_unavailable`
while `feature_ai` is off; 10/min analyze limit; `202` with the job record and the structured report, no edit). Mode 2
analysis sends a 5-minute signed URL of an uploaded project image to the enabled `vision` model from
`studio.analysis_model()`; Mode 5 consultation answers a design question about an uploaded image (vision) or the
current project document (text); the report is stored in `studio.jobs.result.report` only, the credit hold uses the
`analyse` or `consult` price, and no version, asset or document changes. Provider cost/margin rows in `ai.runs` and
OCR/layout worker measurements wait for the AI sandbox gate and worker host (SN-DEC-049). **Implemented in P16-6:**
SN-API-175 also serves Mode 4 reference-based creation for `reference` projects: the body adds
`references: [{ assetId, role }]` (one to four uploaded, rights-attested project images, each with one role
`layout`, `colour`, `typography`, `photo` or `decoration`; one reference per role). The brief and signed reference
URLs go to the enabled `vision` model from `studio.analysis_model()`; each role affects only its own purpose
(colour palette, text alignment and margins, approved fonts, decorative shapes, or photo placement guidance),
reference text and logos are never copied, the credit hold uses the `reference` price, and a version is written.
Raster image generation, worker colour/grid/font-metric measurements and `ai.runs` cost rows wait for the AI
sandbox gate and worker host (SN-DEC-050). **Implemented in P16-7:** SN-API-177 `POST /api/v1/studio/projects/{id}/edit`
(body `{ instruction, assetId?, regions?, confirmOptional?, confirmProtected?, idempotencyKey? }`; `Idempotency-Key`
header accepted; answers `503 provider_unavailable` while `feature_ai` is off; 10/min generate/edit limit; `202` with the
job record, applied changes, diff flags, optional suggestions, quality report and, for a clean result, the delivered
version; a flagged result returns `pendingDocument` for acceptance through SN-API-173 with the flags in the version
note) and SN-API-180 `PUT /api/v1/studio/projects/{id}/regions` (body `{ regions: [{ elementId?, assetId?, class,
shape, geometry, maskAssetId? }] }`, studio write limit; element class rows and normalised 0–1 rect/polygon regions;
`studio.list_regions` and `studio.save_regions` replace the project's regions and record `confirmed_by`). Mode 3 uses
`kind = 'edit'` jobs with the `edit` credit price; Protected wins over Optional and Editable on overlap; Protected or
locked targets fail with `protected_target` and release the hold, Optional-only plans fail with `confirmation_required`
and release the hold, and flattened projects with no editable document are refused with `flattened_image_unsupported`
before any job. The worker OCR, segmentation, masks, compositing and pixel-difference map wait for the worker host and
AI sandbox gate (SN-DEC-051). **Implemented in P16-8:** SN-API-183 `GET /api/v1/studio/templates` lists published templates publicly while
the flag is on (honest empty state, no documents); with `?templateId=...` a signed-in active email-verified
18+ account receives one published template document (`studio.get_published_template`). Using a template is
`POST /api/v1/studio/projects` (SN-API-171) with `title`, `mode` and `templateId` (`duplicateOf` and
`templateId` are mutually exclusive); `studio.use_template` copies the document into a new owned project as
immutable version 1, so later template edits never change existing projects. SN-API-184
`GET/POST/PATCH /api/v1/admin/studio/templates` lets an Administrator list, create, edit, publish, archive
and reorder templates (`studio.admin_list_templates`, `studio.save_template`; validated schema v1 document,
slug uniqueness conflict `409`, audited `studio.template_saved`). SN-API-185 `GET/PATCH/POST
/api/v1/admin/studio` gives an Administrator, Finance Manager or Super Administrator read access to the
overview (`studio.admin_studio_overview`: `feature_studio`, fonts with licence evidence, all prices, queue
depth by status, latest failed jobs, usage by kind/status and credits held/captured/released; provider cost
and margin are reported `null` with an honest note because Studio jobs do not yet write `ai.runs`); PATCH
`{ featureStudio }` or `{ fontId, enabled }` and POST `{ operation, creditCost, isActive }` are
Administrator-only and audited (`studio.feature_flag_updated`, `studio.font_updated`,
`studio.pricing_updated`). Finance has no write path. SN-API-181/182 server-side worker exports remain
**planned** for the worker container host.

| ID | Method | Path | Caller | Purpose |
|---|---|---|---|---|
| SN-API-171 | GET/POST | `/api/v1/studio/projects` | Account 18+ | List own projects (cursor) and create a project |
| SN-API-172 | GET/PATCH/DELETE | `/api/v1/studio/projects/{id}` | Owner | Read, rename or soft-delete an own project |
| SN-API-173 | GET/POST | `/api/v1/studio/projects/{id}/versions` | Owner | List immutable versions; save a manual document version; restore a version as a new version |
| SN-API-174 | POST | `/api/v1/studio/projects/{id}/assets` | Owner | Upload a PNG/JPEG/WebP reference or asset with rights attestation; returns normalised asset metadata and signed URL |
| SN-API-175 | POST | `/api/v1/studio/projects/{id}/generate` | Owner | Mode 1 or Mode 4 job: brief, optional role-tagged reference ids, options; returns job id and credit hold |
| SN-API-176 | POST | `/api/v1/studio/projects/{id}/analyze` | Owner | Mode 2 analysis or Mode 5 consultation request; returns job id; no edit |
| SN-API-177 | POST | `/api/v1/studio/projects/{id}/edit` | Owner | Mode 3 precision-edit job: instruction and protection regions/classes |
| SN-API-178 | GET | `/api/v1/studio/projects/{id}/jobs/{jobId}` | Owner | Job status, progress stage, error code, quality report, credit outcome and result version id |
| SN-API-179 | POST | `/api/v1/studio/projects/{id}/jobs/{jobId}/cancel` | Owner | Cancel a queued/running job; release the hold in full |
| SN-API-180 | PUT | `/api/v1/studio/projects/{id}/regions` | Owner | Save Editable/Protected/Optional regions or element classes |
| SN-API-181 | POST | `/api/v1/studio/projects/{id}/exports` | Owner | Request PNG/JPG/PDF export of a version at 1×, 2× or 3× scale |
| SN-API-182 | GET | `/api/v1/studio/projects/{id}/exports/{exportId}` | Owner | Export status and 5-minute signed download URL while kept |
| SN-API-183 | GET | `/api/v1/studio/templates` | Public while flag on; Account | List published templates by category; `?templateId=` returns one template document to a signed-in 18+ account; use a template through SN-API-171 `templateId` |
| SN-API-184 | GET/POST/PATCH | `/api/v1/admin/studio/templates` | Admin | List, create, edit, publish, archive and reorder templates (`studio.manage`); audited `studio.template_saved` |
| SN-API-185 | GET/PATCH/POST | `/api/v1/admin/studio` | Admin; Finance read | `feature_studio`, queue, fonts, pricing and cost/usage report; font, price and flag changes audited; Finance read-only; provider cost/margin reported `null` with a limit note until Studio cost rows exist |

Internal routes (not public API): `POST /api/internal/jobs/studio` (scheduled dispatch/retry, behind `JOBS_SECRET`)
and `POST /api/internal/studio/worker/callback` (worker completion, HMAC `STUDIO_WORKER_SECRET`). Responses use the
shared error shape; `401` unverified, `403` under-18/suspended/forbidden, `404` flag off/unknown/not owner, `409`
limit or idempotency conflict, `413` upload too large, `422` validation or upload type, `429` with `Retry-After`,
`503` kill switch/spend cap/worker unavailable. Every Studio API and route is defined by SN-FS-STU-001 §9.

### 3.13 Community and Opportunities (SN-MOD-027, SN-MOD-028) — R8, planned

**P17-5 status (25 December 2026).** No new route. The retention jobs `community.purge_due()` and
`opportunity.purge_due()` (execute for `service_role` only, no HTTP route) are added by
`20261226100000_r8_retention_purge.sql`, applied to the hosted database on 25 December 2026 (ledger 97,
latest `20261226100000`); nothing deployed. SN-API-198's staff overview stays open to `community_moderator` and Administrators (SN-DEC-061). The
abuse, rate-limit, audit and acceptance evidence is recorded in SN-ACC-006; SN-FS-COM-001 and SN-FS-OPP-001
remain Draft pending Product Owner approval.

**P17-4 status (25 December 2026).** The Opportunity routes SN-API-202…210 are implemented: public reads
SN-API-202 (`GET /api/v1/opportunities` with `category`, `type`, `remote`, `closingSoon`, `cursor`, `limit`) and
SN-API-203 (`GET /api/v1/opportunities/{slug}`, expired listing answers state `expired` and no apply link),
signed-in report SN-API-204, public aggregate click counter SN-API-205, and staff routes under
`/api/v1/admin/opportunities/*`: overview SN-API-206, create/edit listings SN-207 (`POST /listings`,
`PATCH /listings/{id}`), verification SN-207 (`POST /listings/{id}/verify`), publish SN-208,
unpublish/archive SN-209 and report actions SN-210. Every route answers 404 while `feature_opportunities` is
off. Pages `/opportunities`, `/opportunities/[slug]`, `/opportunities/[slug]/apply` (external-apply notice
with the trust notice) and `/admin/opportunities` are built. Category management has no HTTP route and is done
by server actions on `/admin/opportunities`; `opportunity.expire_due()` is the idempotent scheduled expiry job
(execute for `service_role` only, no HTTP route). The new migration `20261226090000_opportunity_core.sql` was applied to the hosted database on 25 December 2026
(hosted ledger 96, latest `20261226090000`); nothing is deployed. SN-FS-OPP-001 remains Draft pending
Product Owner approval.

**P17-3 status (25 December 2026).** The Community routes SN-API-186…201 are implemented: 12 public and
learner routes under `/api/v1/community/*` and 5 staff routes under `/api/v1/admin/community/*`, all answering
404 while `feature_community` is off. The pages `/communities`, `/communities/[slug]`,
`/communities/[slug]/posts/[postId]`, `/community-guidelines` and `/admin/community` are built.
`community.viewer_state(uuid, uuid)` (authenticated only, in `20261225100000_community_viewer_state.sql`)
returns the caller's own follow, guideline acceptance and Helpful reaction state for one group and post, so
the pages show true state without opening direct table reads. SN-API-201 covers group create/edit and
publish/archive; purpose-category and guideline-version management has no HTTP route and is done by server
actions on `/admin/community` that call the audited staff functions. Learner appeals still go through the
Contact page (`community.create_appeal` has no HTTP route). These routes are not deployed yet;
the new migration was applied to the hosted database on 25 December 2026 at the owner's instruction (ledger 95). SN-FS-COM-001 and
SN-FS-OPP-001 remain Draft pending Product Owner approval.

**P17-2 status (23 December 2026).** The `community` schema, forced RLS and guarded database functions exist
locally in `20261224110000_community_moderator_role.sql` and `20261224120000_community_core.sql` with
`feature_community` seeded false; they are applied to the hosted database (ledger 93, latest `20261224120000`). No HTTP route is added by P17-2.
Database functions behind the routes are `community.list_groups` (186),
`community.get_group` with `community.list_posts` (187), `community.get_post` (188), `community.create_post`
(189), `community.edit_post` (190), `community.delete_post` (191), `community.create_comment` (192),
`community.delete_comment` (193), `community.toggle_reaction` (194), `community.toggle_follow` (195),
`community.report_item` (196), `community.accept_guidelines` (197), `community.admin_overview` (198),
`community.moderate_report`/`require`/`mute_author`/`ban_author`/`restore_item` (199), `community.appeal_decision`
(200), and `community.save_group`/`publish_group`/`archive_group` (201). There is no cross-group feed function.
SN-FS-COM-001 and SN-FS-OPP-001 remain Draft pending Product Owner approval.

All routes answer `404` while `feature_community` (Community routes) or `feature_opportunities` (Opportunity
routes) is off. Community writes require a signed-in, active, email-verified account aged 18 or over and
accepted guidelines; under-18 accounts receive `403 community_adults_only`. Staff routes require the named role.
Error format and auth follow §2. Opportunity routes are public reads or signed-in reports; all listing writes are
Administrator-only.

Community endpoints (SN-MOD-027):

| API ID | Method and path | Purpose | Auth |
|---|---|---|---|
| SN-API-186 | `GET /api/v1/community/groups` | List published groups and categories | Public |
| SN-API-187 | `GET /api/v1/community/groups/{slug}` | Group detail with posts page (`cursor`) | Public |
| SN-API-188 | `GET /api/v1/community/groups/{slug}/posts/{postId}` | Post with comments | Public |
| SN-API-189 | `POST /api/v1/community/groups/{slug}/posts` | Create post (title optional, body 10–5,000) | Learner 18+ |
| SN-API-190 | `PATCH /api/v1/community/posts/{postId}` | Edit own post within 30 minutes | Author |
| SN-API-191 | `DELETE /api/v1/community/posts/{postId}` | Soft delete own post | Author |
| SN-API-192 | `POST /api/v1/community/posts/{postId}/comments` | Add comment or reply (`parentId` optional) | Learner 18+ |
| SN-API-193 | `DELETE /api/v1/community/comments/{commentId}` | Soft delete own comment | Author |
| SN-API-194 | `POST /api/v1/community/reactions` | Toggle Helpful on a post or comment | Learner 18+ |
| SN-API-195 | `POST /api/v1/community/groups/{slug}/follow` | Toggle group follow | Learner 18+ |
| SN-API-196 | `POST /api/v1/community/reports` | Report a post or comment (`targetType`, `targetId`, `category`, `detail?`) | Signed-in, any verified age |
| SN-API-197 | `POST /api/v1/community/guidelines/accept` | Accept the current guidelines version | Learner 18+ |
| SN-API-198 | `GET /api/v1/admin/community/overview` | Staff overview: groups, queue counts, restrictions | Moderator/Admin |
| SN-API-199 | `POST /api/v1/admin/community/reports/{reportId}/actions` | Hide, remove, restore, warn, mute, ban, resolve with reason | `community_moderator`/Admin |
| SN-API-200 | `POST /api/v1/admin/community/appeals/{appealId}/decide` | Decide an appeal (different Administrator) | Admin |
| SN-API-201 | `POST /api/v1/admin/community/groups` and `PATCH /api/v1/admin/community/groups/{id}` | Create/edit group; publish/archive | Admin (Content Manager edit only) |

Opportunity endpoints (SN-MOD-028):

| API ID | Method and path | Purpose | Auth |
|---|---|---|---|
| SN-API-202 | `GET /api/v1/opportunities` | List published, unexpired listings with filters (`category`, `type`, `remote`, `closingSoon`, `cursor`) | Public |
| SN-API-203 | `GET /api/v1/opportunities/{slug}` | Listing detail; expired listing returns state `expired` and no apply link | Public |
| SN-API-204 | `POST /api/v1/opportunities/{slug}/report` | Report a listing | Signed-in verified |
| SN-API-205 | `POST /api/v1/opportunities/{slug}/click` | Count an apply-link click (aggregate only) | Public |
| SN-API-206 | `GET /api/v1/admin/opportunities/overview` | Admin list by state with report queue and click counts | Admin/Moderator reports |
| SN-API-207 | `POST /api/v1/admin/opportunities/listings` and `PATCH /api/v1/admin/opportunities/listings/{id}` | Create/edit listing; save verification | Admin |
| SN-API-208 | `POST /api/v1/admin/opportunities/listings/{id}/publish` | Publish (requires verified content and future expiry) | Admin |
| SN-API-209 | `POST /api/v1/admin/opportunities/listings/{id}/unpublish` and `/archive` | Unpublish or archive with reason | Admin |
| SN-API-210 | `POST /api/v1/admin/opportunities/reports/{reportId}/actions` | Restore or keep hidden; dismiss report | `community_moderator`/Admin |


---

### 3.14 Online quiz (SN-MOD-013, SN-QZ-001 Phases 1–4)

**Phase 1 status (1 January 2027, SN-DEC-085).** The course quiz feature is implemented on the existing
`assessment` schema (SN-DBD-001 §10). Instructor routes need an approved instructor and course
ownership; learner routes need a signed-in, email-verified account enrolled in the course. Correct
answers are never sent to a learner before the attempt is submitted. Authoring failures answer `422`
(`validation_failed` with field messages), `403` (`forbidden` or `instructor_not_approved`), `404` or
`401`; learner state conflicts (attempt limit, closed attempt, quiz not open, empty quiz) answer `409`
(`conflict`); a learner without an enrolment answers `403` (`entitlement_required`).

| ID | Method | Path | Auth | Purpose |
|---|---|---|---|---|
| SN-API-212 | POST | `/api/v1/quizzes` | Instructor | Create or update the course quiz settings (`quizId` updates, `courseId` selects the course); `201` on create |
| SN-API-213 | GET/PATCH/DELETE | `/api/v1/quizzes/{quizId}` | Instructor | Read the quiz with questions and correct answers; update settings; `DELETE` removes a quiz with no attempts (`409 quiz_has_attempts` otherwise) |
| SN-API-214 | POST | `/api/v1/quizzes/{quizId}/questions` | Instructor | Add a `single_choice`, `multiple_choice`, `true_false` or `short_answer` question |
| SN-API-215 | PATCH/DELETE | `/api/v1/quizzes/{quizId}/questions/{questionId}` | Instructor | Update or delete one question |
| SN-API-216 | GET | `/api/v1/quizzes/{quizId}/attempts` | Instructor | Submitted attempts with student name, student ID, score, pass state and status |
| SN-API-217 | GET | `/api/v1/quizzes/{quizId}/export?format=docx\|xlsx\|pdf&from=&to=` | Instructor | Download the results file; format chosen at export time; optional ISO date range filters attempts by start time; proctored or event-bearing quizzes include the behaviour columns and risk flag |
| SN-API-218 | GET | `/api/v1/learn/{courseId}/quiz` | Enrolled session | The course's published quiz and the caller's attempt summary, or `null` |
| SN-API-219 | POST | `/api/v1/learn/{courseId}/quiz/attempts` | Enrolled session | Start or resume an attempt; `201` with `attemptId` |
| SN-API-220 | GET | `/api/v1/quiz-attempts/{attemptId}` | Owner | Attempt questions (no answers) while in progress, or the graded result after submit |
| SN-API-221 | POST | `/api/v1/quiz-attempts/{attemptId}/answer` | Owner | Save one answer (`{ questionId, answer }`) while in progress |
| SN-API-222 | POST | `/api/v1/quiz-attempts/{attemptId}/submit` | Owner | Grade and submit the attempt (idempotent); returns score, pass state and per-question review |
| SN-API-223 | GET | `/api/v1/me/quiz-results` | Session | The caller's submitted quiz attempts |
| SN-API-224 | GET/POST | `/api/v1/quizzes/{quizId}/links` | Instructor | List the stand-alone quiz links, or create one (`opensAt`, `closesAt`, `maxAttempts`, `accessCode`, `paymentRequired`, `priceMinor`, `currency`); `201` on create |
| SN-API-225 | PATCH/DELETE | `/api/v1/quizzes/{quizId}/links/{linkId}` | Instructor | Update one link (omit `accessCode` to keep the code, send `""` to remove it) or revoke it |
| SN-API-226 | GET | `/api/v1/quiz-links/{token}` | Session | The link's quiz, timing window (`open`, `not_open_yet`, `closed`), access gates and the caller's attempt summary |
| SN-API-227 | POST | `/api/v1/quiz-links/{token}/verify-code` | Session, verified | Check the access code (`{ code }`) and remember it for this account on this link |
| SN-API-228 | POST | `/api/v1/quiz-links/{token}/start` | Session, verified | Start or resume a stand-alone attempt; `201` with `attemptId`; refusals `quiz_not_open`/`quiz_closed`/`access_code_required`/`payment_required` answer `409` |
| SN-API-229 | POST | `/api/v1/quiz-links/{token}/order` | Session, verified | Create or reuse the paid quiz-link order through the existing checkout flow; `201` (or `200` for the live order) |
| SN-API-230 | POST | `/api/v1/quizzes` | Instructor | A body with `scope: "standalone"` and no `courseId` creates or updates a stand-alone quiz |

**Phase 2 status (1 January 2027, SN-DEC-086).** Stand-alone quizzes have no course; approved instructors own them and share them through links. A link can set an opening and closing time, an attempt cap, an access code (stored as an MD5 hash) and a price. Before `opensAt` a link answers `not_open_yet`; at or after `closesAt` it is `closed` and an attempt still in progress is graded as `timed_out` on the next read or answer. Payment reuses `orders.create_quiz_order` and the existing checkout at `/checkout/{reference}` with zero commission. Unknown, revoked or unpublished links answer `null` on SN-API-226 and `404` elsewhere.

#### Proctoring (SN-QZ-001 Phase 4, SN-DEC-089)

- `GET /api/v1/quiz-attempts/{id}/proctoring` — the caller's own attempt: `{ attemptId, enabled, status, proctoringMode, consentAt, eventCount, photoCount, referenceCaptured, referenceCapturedAt, intervalSeconds, retentionDays }`.
- `POST /api/v1/quiz-attempts/{id}/proctoring-consent` — empty body; records consent; `{ data: { consentAt } }`. The attempt's `proctoringMode` is `mobile` when the start route received `x-sn-client: mobile`, else `web`.
- `POST /api/v1/quiz-attempts/{id}/proctor-event` — `{ eventType, detail? }`, where `eventType` is one of `no_face, different_face, multiple_faces, looked_away, app_background, app_switch, screen_minimized, screenshot, tab_switch, window_blur, fullscreen_exit`; `201 { data: { eventId } }`. The last three (web basic checks) are accepted for any in-progress attempt; the others need proctoring enabled.
- Server gate (SN-DEC-090): for a proctored attempt, `POST /api/v1/quiz-attempts/{id}/answer` and `/submit` answer `409 consent_required` before consent is recorded, and `409 reference_photo_required` for a mobile attempt without the reference photo. `GET /api/v1/quiz-attempts/{id}` and the result include `proctoringEnabled`, `proctoringMode` and `consentAt`.
- Retention: photos and events are deleted after the retention days counted from the later of the quiz link close and the attempt end. `PATCH /api/v1/admin/quiz-retention` applies to records already held. `GET /api/v1/quizzes/{id}/export` takes optional `from`/`to` and includes per-attempt behaviour counts and risk flags when proctoring is on or events exist.
- `POST /api/v1/quiz-attempts/{id}/face` — `{ kind: "reference" | "capture", imageBase64 }` (JPEG or PNG under 1.5 MB). Uploads to the private bucket (`QUIZ_PROCTOR_BUCKET`, default `quiz-proctoring`) and registers the path; `201 { data: { photoId, kind, capturedAt, deleteAfter } }`. `503` when storage is not configured.
- `GET /api/v1/quizzes/{id}/proctoring` — quiz author only; per-attempt counts, risk flags, events and photo metadata.
- `GET /api/v1/proctoring-photos/{photoId}` — quiz author only; `{ url, expiresAt, kind }` with a short-lived signed URL.
- `POST /api/v1/quiz-attempts/{id}/flag-mismatch` — quiz author only; records a reviewer-observed `different_face` event (no automatic face-matching provider is configured).
- `GET`/`PATCH /api/v1/admin/quiz-retention` — admin only; `{ retentionDays, updatedAt }`, `PATCH` body `{ retentionDays }` (1–3650).
- `GET`/`POST /api/internal/jobs/quiz-retention` — `Authorization: Bearer $JOBS_SECRET`; lists due photos, removes their storage objects first, then deletes only those photo rows (`assessment.proctoring_due_photos`, `assessment.purge_quiz_proctoring(uuid[])`) and all due events. A failed storage delete keeps the photo rows for the next run and answers `503`.
- Follow-up (SN-DEC-091): `DELETE /api/v1/quizzes/{id}` also refuses a quiz with orders (`quiz_has_orders`, `409`). The time limit starts after consent, and after the reference photo for mobile attempts. The web runner refuses a `mobile`-mode attempt; the mobile runner applies face proctoring only to `mobile`-mode attempts.

## 4. REPRESENTATIVE CONTRACTS

### 4.1 `GET /api/v1/courses`

```json
{
  "data": [
    {
      "id": "crs_01HBX3",
      "slug": "ui-ux-design-foundations",
      "title": "UI/UX Design Foundations",
      "subtitle": "From research to interface",
      "category": { "id": "cat_design", "name": "UI/UX Design" },
      "level": "beginner",
      "accessType": "paid",
      "price": { "amount": 1000000, "currency": "NGN" },
      "thumbnailUrl": "https://cdn.example.com/thumbs/uiux.jpg",
      "instructor": { "id": "ins_01HBX9", "displayName": "Tunde A." },
      "rating": { "average": 4.6, "count": 128 },
      "lessonCount": 24,
      "durationMinutes": 320
    }
  ],
  "page": { "nextCursor": "eyJpZCI6ImNyc18wMUhCWDMifQ", "hasMore": true }
}
```

### 4.2 `POST /api/v1/courses/{slug}/enrol`

Request: empty body. Response `201`:

```json
{
  "enrolmentId": "enr_01HBX4",
  "courseId": "crs_01HBX3",
  "entitlement": { "id": "ent_01HBX4", "source": "free", "revokedAt": null },
  "progress": { "completedLessons": 0, "totalLessons": 24, "percent": 0 }
}
```

Errors: `403 entitlement_required` (paid course), `409 course_not_published`, `404 course_not_found`.

Idempotent: enrolling again is not an error. The call returns `201` with the existing enrolment,
entitlement and current progress, and never creates a second enrolment (SN-FS-SM s7, SN-TEST-061).

### 4.3 `GET /api/v1/learn/{courseId}/lessons/{lessonId}`

```json
{
  "lesson": {
    "id": "lsn_01HBY1",
    "title": "Wireframing basics",
    "type": "video",
    "durationSeconds": 742,
    "media": { "playbackUrl": "https://stream.example.com/signed/…", "expiresAt": "2026-11-15T14:30:00Z" },
    "resources": [{ "id": "res_01", "name": "wireframe-template.fig", "sizeBytes": 248000 }]
  },
  "navigation": { "previousLessonId": null, "nextLessonId": "lsn_01HBY2" },
  "progress": { "completed": false, "positionSeconds": 120 }
}
```

Errors: `403 entitlement_required`, `403 preview_not_available`, `404 lesson_not_found`.

### 4.4 `POST /api/v1/orders`

Headers: `Idempotency-Key: 6f0c…`
Request:

```json
{ "courseId": "crs_01HBX3", "currency": "NGN" }
```

Response `201`:

```json
{
  "order": {
    "reference": "ORD-20261115-8F2K1",
    "status": "pending",
    "amount": { "amount": 1000000, "currency": "NGN" },
    "courseId": "crs_01HBX3",
    "expiresAt": "2026-11-15T15:00:00Z"
  }
}
```

Errors: `409 course_not_published`, `409 price_changed` (client must refetch), `403 already_entitled`.

### 4.5 `POST /api/v1/orders/{reference}/pay`

```json
{
  "authorizationUrl": "https://checkout.provider.com/…",
  "provider": "paystack",
  "reference": "ORD-20261115-8F2K1"
}
```

The client redirects to `authorizationUrl`. It never receives a secret or a price it can alter.

### 4.6 Payment webhook (inbound)

```
POST /api/v1/webhooks/payments
X-Provider-Signature: <hmac>
```

Processing:

1. Verify signature and timestamp tolerance (±5 minutes).
2. Persist the raw event with payload hash.
3. Extract reference; look up the order.
4. Perform authoritative provider lookup.
5. Fulfil inside a transaction (idempotent).
6. Return `200` even for duplicates; return `4xx` only for invalid signatures or unknown resources.

Response `200`:

```json
{ "received": true, "status": "fulfilled" }
```

### 4.7 `POST /api/v1/instructor/withdrawals`

```json
{ "amount": { "amount": 5000000, "currency": "NGN" }, "bankAccountId": "bank_01" }
```

Response `201`:

```json
{
  "withdrawal": {
    "id": "wdr_01HBZ",
    "amount": { "amount": 5000000, "currency": "NGN" },
    "status": "requested",
    "requestedAt": "2026-11-15T11:00:00Z",
    "estimatedSettlementAt": "2026-11-18T11:00:00Z"
  }
}
```

Errors: `409 insufficient_balance`, `422 amount_below_minimum`, `403 bank_account_unverified`.

### 4.8 `POST /api/v1/referrals/click`

```json
{ "code": "SN7K2QP", "courseId": "crs_01HBX3", "context": "course_detail" }
```

Response `204 No Content`. Attribution is decided at registration, not at click time.

### 4.9 Admin moderation decision

```json
{ "decision": "reject", "reason": "Audio quality below platform standard in lessons 3 and 4.", "notify": true }
```

Response `200` with the updated course state and the recorded moderation entry.

---

### 4.10 `POST /api/v1/ai/conversations/{id}/messages`

Request:

```json
{
  "content": "Explain the difference between GDP and GNP in simple terms.",
  "clientMessageId": "9b6e0cf0-0c2f-4a0e-8c3a-1c3c6f6a5b10"
}
```

Response is `text/event-stream`:

```text
 event: meta
data: {"runId":"run_01J...","preset":"study","creditHold":6,"balanceAfterHold":1244,"modelRole":"fast_text"}

event: delta
data: {"text":"GDP measures output produced inside a country..."}

event: done
data: {"runId":"run_01J...","creditsCharged":4,"balance":1246,"label":"AI-generated. Check important facts."}
```

A design brief routed to Design Studio ends without a provider call or charge:

```text
 event: delta
data: {"text":"This is a design brief. ednori AI does not make an editable design in chat..."}

event: done
data: {"runId":null,"creditsCharged":0,"balance":1246,"label":"AI-generated. Check important facts.","route":{"target":"/studio","label":"Open Design Studio"}}
```

Refusals and failures end with `event: error` or `event: refused` and a plain reason code; the hold is released and
no credit is charged. `404` covers flag off, wrong owner or unknown conversation; `401` covers unverified account;
`402` means no spendable credits (with package link); `429` carries `Retry-After` and the limit name; `503` means
the provider is unavailable or the spend cap is reached.

### 4.11 `POST /api/v1/ai/credits/purchase`

Request (a client-sent amount, currency or credit count is ignored):

```json
{
  "packageId": "00000000-0000-4000-8000-000000000001",
  "idempotencyKey": "9b6e0cf0-0c2f-4a0e-8c3a-1c3c6f6a5b10"
}
```

Response `201` (or `200` when the same live key returns the existing order):

```json
{
  "data": {
    "reference": "ord_2f1c6b0d9a5e4f7c8b3a1d6e2c4f8a90",
    "courseId": null,
    "creditPackageId": "00000000-0000-4000-8000-000000000001",
    "creditPackageName": "Starter",
    "creditCredits": 1000,
    "amountMinor": 100000,
    "currency": "NGN",
    "commissionBps": 0,
    "state": "created",
    "expiresAt": "2026-12-19T10:30:00.000Z"
  }
}
```

The learner pays on the existing checkout page; the payment webhook fulfils the order in one
transaction with a 12-month purchase lot, an order-linked `purchase` credit entry and the platform
commission ledger credit. A failed or mismatched payment grants nothing; a replay returns
`settled` and grants nothing twice. A legal refund reverses the remaining credits as
`refund_reversal`; credits are never paid out as cash. A client-sent amount, currency or credit
count is ignored. `404` flag off/unknown package, `409` not purchasable, `422` validation, `429`
rate limited.

---

## 5. RATE LIMITS

| Endpoint group | Limit |
|---|---|
| Registration, login, password reset | 5 / 15 min per IP and per account |
| Verification resend | 3 / hour per account |
| Referral click | 60 / hour per IP |
| Course search | 120 / minute per IP |
| Lesson payload | 240 / minute per user |
| Order creation | 10 / hour per user |
| Refund request | 5 / day per user |
| Admin mutations | 300 / hour per staff account |
| Webhook | 600 / minute per source |

`429` responses include `Retry-After`.

### 5.1 R5 productivity limits

| Endpoint | Limit |
|---|---|
| `GET /api/v1/search` | 30 requests per minute per IP |
| `POST /api/v1/library/{slug}/download` | 15 requests per minute per IP per resource |
| `GET /api/v1/library` and `/api/v1/blog` | 60 requests per minute per IP |
| Admin uploads | 20 per hour per staff account |
| Admin write endpoints | 120 requests per minute per staff account |

### 5.2 R6 AI limits

| Endpoint | Limit |
|---|---|
| `POST /api/v1/ai/conversations/{id}/messages` | 10 requests per minute, 60 per hour and 200 per day per account; one active stream per account; lower daily credit ceiling for under-18 accounts |
| `POST /api/v1/ai/credits/purchase` | 10 requests per hour per account |
| `GET /api/v1/ai/*` reads | 120 requests per minute per account |
| `GET /api/v1/ai/presets` and `/api/v1/ai/credits/packages` | 60 requests per minute per IP |
| Provider calls | Global daily spend cap `ai.daily_spend_cap_usd` checked before each call; calls refused with `503` once reached |
| Admin AI writes | 120 requests per minute per staff account |

### 5.3 R8 Community and Opportunities limits

| Endpoint group | Limit |
|---|---|
| Community posts | 5 per 10 minutes and 20 per UTC day per account |
| Community comments | 15 per 10 minutes and 60 per UTC day per account |
| Community reactions, follows | 60 per 10 minutes per account |
| Community reports | 20 per UTC day per account |
| Guidelines acceptance | 10 per hour per account |
| Public Community and Opportunity reads | 120 per minute per IP |
| Opportunity reports | 20 per UTC day per account |
| Staff community/opportunity writes | 120 per minute per staff account |

All over-limit responses return `429` with `Retry-After`.


---

## 6. SECURITY REQUIREMENTS ON THE API

| ID | Requirement |
|---|---|
| SN-SEC-API-01 | No endpoint accepts a price, commission, entitlement, role or progress value from the client |
| SN-SEC-API-02 | Every mutation checks origin and CSRF protections |
| SN-SEC-API-03 | Admin endpoints require role capability and write audit entries |
| SN-SEC-API-04 | Media and resource endpoints return only signed, short-lived URLs |
| SN-SEC-API-05 | Webhook endpoints verify signatures and tolerate replays |
| SN-SEC-API-06 | Error responses never reveal internal identifiers, SQL or stack traces |
| SN-SEC-API-07 | Personal data appears only in responses to the owning actor or authorised staff |
| SN-SEC-API-08 | No AI endpoint accepts a system prompt, model ID, provider key, credit amount or price from the client |
| SN-SEC-API-09 | AI responses stream through the server only; provider keys and raw provider URLs never appear in any response |
| SN-SEC-API-10 | AI conversation, run and credit reads are scoped to the owner or an authorised staff role with audit |

---

## 7. VERSIONING AND COMPATIBILITY

- Additive fields are non-breaking and may appear without a version change; clients must ignore unknown fields.
- Removing or renaming a field, changing a type, or changing validation semantics is breaking and requires
  `/api/v2` plus a deprecation window of at least one release.
- Deprecated endpoints return `Deprecation` and `Sunset` headers.

---

## 8. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Technical Lead | | |
| | Product Owner | | |

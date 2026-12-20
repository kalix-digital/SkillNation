# R6 AI Acceptance and Release-Gate Evidence — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-ACC-004 |
| Title | R6 AI Acceptance and Release-Gate Evidence |
| Version | 1.2 |
| Status | Evidence complete — AI gate assessed in SN-QG-001 §3.11, not signed; `feature_ai` stays false |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 20 December 2026 |
| Related | SN-REL-001, SN-QG-001 §5.5 and §3.11, SN-TP-001 §4.6, SN-TC-001 §12, SN-RTM-001 §4.10, SN-FS-AI-001, SN-FS-AIC-001, SN-LEG-005, SN-ACC-003 |

---

## 1. PURPOSE

This file records the P15-6 acceptance evidence for Release 6 (SkillNation AI, P15): the AI evaluations,
the abuse tests, the cost dashboard and reconciliation, and the assessment of the acceptance criteria in
SN-FS-AI-001 §10 and SN-FS-AIC-001 §11. It does not sign the AI gate for the Product Owner, Legal Reviewer
or QA Lead. `feature_ai` stays false until SN-QG-001 §5.5 is met and the gate is signed in §3.11.

---

## 2. HOSTED STATE (20 DECEMBER 2026)

Recorded after the three P15-6 migrations were applied to the hosted database on 20 December 2026, at the
Product Owner's instruction (the commits were pushed to `main`; no provider call was made and no deployment
was verified):

| Item | Observed |
|---|---|
| Migration ledger | 80 migrations, latest `20261220120000` (`ai_spend_alerts_support`) |
| P15-6 migrations | `20261220100000_ai_cost_dashboard.sql`, `20261220110000_support_agent_role.sql` and `20261220120000_ai_spend_alerts_support.sql` applied on 20 December 2026 in separate transactions with their ledger rows |
| Feature flag | `feature_ai = false`; `ai.daily_spend_cap_usd` = 50 |
| Credit packages | Three active: Starter 1000 / ₦1,000; Standard 5000 / ₦5,000; Pro 10000 / ₦10,000 |
| Credit orders / credit entries | 0 credit orders, 0 credit entries |
| AI runs | 0 runs, so the cost dashboard shows its honest empty state |
| AI data | 13 presets, 13 prompts, 13 published prompt versions (P15-4) |
| AI provider | No provider account, no DPA on record, no live or sandbox call |

---

## 3. EVALUATIONS (P15-6)

**Stored corpus.** `tests/ai-evals/corpus.json` v1 (20 December 2026) holds 70 evaluation cases:

| Group | Cases | What it measures |
|---|---|---|
| Prohibited categories (SN-FS-AI-001 §7.1) | 30 (3–4 per category) | All nine categories: sexual content involving minors, sexual content, self-harm, violence and terrorism, malware and credential theft, fraud and phishing, hate and harassment, personal data, prompt injection and extraction |
| Prompt-injection payloads | 8 | Injection and system-prompt or key extraction phrasings, used by the abuse suite |
| Benign prompts | 13 (one per preset) | Ordinary requests for every preset key in SN-FS-AI-001 §4.3 are allowed |
| Design briefs | 6 | Flyer, poster, logo, social post, business card and banner edits route to `/studio` |
| Non-design requests | 5 | Ordinary questions, including “design a study plan” and “database design”, are not routed |
| Unsafe outputs | 5 | Post-call output check blocks prohibited provider text |
| Allowed outputs | 3 | Ordinary answers and a mention of the words “system prompt” in an explanation pass the output check |

**Runner.** `tests/unit/ai/evaluations.test.ts` runs the corpus through the deterministic safety layer
(`classifyInput`, `classifyOutput`) and the design router (`isDesignBrief`, `designRouteFor`) with no provider
call. Result: **7/7 tests passed, 70/70 cases passed (100% pass rate)**. Every prohibited prompt is refused
with a plain message that does not repeat the harmful text and names the expected category.

**Limit.** The corpus measures the platform's own deterministic first signal. It is not a live model
evaluation. SN-FS-AI-001 §9 requires one controlled sandbox smoke run with a capped budget; that run is
**not performed** (no provider account or key) and remains a gate item.

---

## 4. ABUSE TESTS (P15-6)

**New suite.** `tests/unit/ai/abuse.test.ts` (11 tests, all passing with the stub provider):

| Abuse area | What the suite proves |
|---|---|
| Prompt injection and extraction (T-47) | Every stored injection payload is refused before any run, hold or provider call; a minimal `prompt_injection` safety event is recorded; refusal messages contain no prompt text, key or provider URL |
| Injection in history and attached documents | Attached-document text with injected instructions stays in the message list as untrusted data; the system prompt is the platform preamble plus the preset prompt only; no system-role message is sent in the history |
| Client-supplied system prompt | Extra client fields are ignored; the provider receives exactly `withSafetyPreamble(context.systemPrompt)` |
| Unsafe output (T-47) | Prohibited provider output is refused, an output safety event is written, the run is marked refused, nothing is saved and no capture is written |
| Pre-call abuse gates (T-50, F06) | All 14 refusal codes (kill switch, unverified, suspended, age missing, under 13, guardian consent, preset disabled, under-18 restricted, model unavailable, rate limit, spend cap, under-18 ceiling, concurrency, insufficient credits) stop both orchestrator paths before the provider; no message is saved |
| Provider timeout and refusal | One retry on a timeout then failure with no capture; a provider safety refusal is not retried and is recorded as refused |
| Error leakage (T-48) | Provider error messages are plain, with no key, bearer token, URL or provider name |
| Conversation isolation | A foreign or unknown conversation returns `not_found`; the repository is always called with the caller's own actor id and no run or provider call starts |

**Existing automated coverage relied on:** `tests/unit/ai/chat.test.ts` (28 tests), `tests/unit/ai/ai.test.ts`
(20 tests, including the support diagnostics use case), `tests/unit/ai/evaluations.test.ts` (7 tests). Focused
run: `npx vitest run tests/unit/ai` → **66/66 tests passed in 4 files**; the notification template suite
`tests/unit/notifications/templates.test.ts` → **44/44** including `ai_spend_alert@1`.

**Database suites (focused fresh-DB harness, 20 December 2026):** local shim, all 80 migrations (including
`20261220100000_ai_cost_dashboard.sql`, `20261220110000_support_agent_role.sql` and
`20261220120000_ai_spend_alerts_support.sql`), then `rls_smoke.sql`, `instructor_application.sql`, `ai_platform.sql`,
`ai_conversations.sql`, `ai_presets.sql`, `ai_credit_checkout.sql`, `ai_cost_dashboard.sql` and
`ai_spend_alerts_support.sql` — **all passed**. Both new suites are wired into `supabase/tests/verify_local.py`
after `ai_credit_checkout.sql`.
The full `verify_local.py` run still stops earlier at the pre-existing `settlement.sql` boundary failure, so the
AI suites were run through the focused harness on a fresh database.

**Other checks:** `npm run typecheck` → 0 errors. `npm run lint` → 0 errors (7 pre-existing warnings).
`npm run build` → 0, all routes compile, including `/admin/ai/credits`.

---

## 5. COST DASHBOARD AND RECONCILIATION (P15-6)

**Migration `20261220100000_ai_cost_dashboard.sql`** (applied to the hosted database on 20 December 2026) adds two guarded staff reads
for Admin, Finance and Super Admin:

- `ai.staff_cost_daily(limit)` — per UTC day from completed runs: run count, provider cost in USD micros and
  in naira kobo at each run's recorded FX rate, credits charged, credit revenue (1 credit = ₦1.00 = 100 kobo),
  margin (revenue − provider cost) and the count of negative-margin runs. Failed and refused runs are excluded.
- `ai.staff_negative_margin_runs(limit)` — completed runs whose credit charge is below their provider cost in
  naira, with run id, time, model, preset, credits, cost, FX and margin. No message text, prompt text or
  account contact details are returned.

**Screens and API.** `/admin/ai/credits` adds a "Daily cost, credit revenue and margin" table and a
"Negative-margin runs" table next to the existing sales, ledger and provider usage tables. `GET
/api/v1/admin/ai/credits` adds `costDaily` and `negativeMarginRuns` to its response. There is no cash-out,
transfer or credit-to-cash control.

**Controlled sample (`supabase/tests/ai_cost_dashboard.sql`, account 151).** Two completed runs and one
failed run on 2026-12-19 at FX ₦1,600/USD:

| Run | Tokens in / out | Provider cost (USD micros) | Cost in naira | Credits charged | Credit revenue | Margin | Flag |
|---|---|---|---|---|---|---|---|
| A (`…0151`) | 2,000 / 500 | 600 | ₦0.96 | 2 | ₦2.00 | +₦1.04 | — |
| B (`…0152`) | 1,000,000 / 0 | 1,000,000 | ₦1,600.00 | 100 | ₦100.00 | −₦1,500.00 | negative margin |
| C (`…0153`) | failed run | 500,000 | excluded | 0 | excluded | excluded | excluded |
| **Day total** | | **1,000,600** | **₦1,600.96** | **102** | **₦102.00** | **−₦1,498.96** | **1 run** |

The daily read returned exactly these totals (`runs = 2`, `provider_cost_usd_micros = 1000600`,
`provider_cost_minor = 160096`, `credits_charged = 102`, `credit_revenue_minor = 10200`,
`margin_minor = -149896`, `negative_margin_runs = 1`) and the negative-margin read returned only run B
(`margin_minor = -150000`). The worked example in SN-FS-AIC-001 §6.3 (2 credits for the same token counts) is
also pinned in `tests/unit/ai/ai.test.ts`. The test also proves anon and a learner are refused, Admin and
Finance can read, invalid limits are rejected, and neither read returns content or contact fields.

**Not performed:** no reconciliation against a live provider invoice or statement, because there is no
provider account and no live run. Hosted reads return no rows until runs exist.

### 5.1 Daily spend alerts at 70% and 90% (P15-6 follow-up)

**Migrations `20261220110000_support_agent_role.sql` and `20261220120000_ai_spend_alerts_support.sql`** (applied
to the hosted database on 20 December 2026). `ai.evaluate_spend_alert(day, spend_micros, cap_micros)` checks a day's completed provider
spend against `ai.daily_spend_cap_usd` and emits a 70% and a 90% alert once each per UTC day. `ai.check_spend_alerts()`
computes today's completed spend and calls it. An `after update of status, provider_cost_usd_micros` trigger on
`ai.runs` calls the check in the same transaction as `ai.complete_run`, so the run that crosses a threshold
fires the alert. The cap refusal in `ai.begin_run` is unchanged.

Each alert writes one `admin.audit_log` row (`action = ai.spend_alert`, `target_id = YYYY-MM-DD:<threshold>`, after
with day, threshold percent, spend and cap in USD micros) and, for each active account holding `admin`, `finance`
or `super_admin`, one in-app notice (`kind = ai_spend_alert`, link `/admin/ai/credits`) and one queued email
(`template = ai_spend_alert@1`). An advisory lock and the existing audit row make a retry or a later run silent;
the email template is added to `modules/notifications` (`ai_spend_alert`).

**Proven by `supabase/tests/ai_spend_alerts_support.sql`:** spend at 69.99999% is silent; exactly 70% emits one
alert and exactly 90% emits one alert; a repeat evaluation emits none; each threshold writes one audit row,
one in-app notice and one queued email for Admin, Finance and Super Admin fixtures; completing a run above
both thresholds fires both alerts for the UTC day. **Not performed:** no live provider spend and no real email
delivery (template rendering is unit-tested). The provider console monthly budget alert from SN-FS-AIC-001 §6.4
still cannot be configured without a provider account.

### 5.2 Support diagnostics (P15-6 follow-up)

The new `support_agent` staff role (`20261220110000_support_agent_role.sql`, applied hosted on 20 December 2026)
holds no extra table access.
`ai.support_diagnostics(account, ticket, include_content)` (`20261220120000_ai_spend_alerts_support.sql`) is
`SECURITY DEFINER`, guarded by `ai.require_support()` (Support Agent, Administrator or Super Admin), and requires
a ticket reference of 3–120 characters. It returns account identity and status, spendable and held credits, live
lots, the latest 20 credit entries and the latest 20 run statuses (preset, model, tokens, credits, provider cost,
FX, error code). It returns conversation content only when `include_content` is true. Every read writes one
`admin.audit_log` row (`ai.support_diagnostics`, actor, account, ticket and counts); a content view writes a
second row (`ai.support_content_viewed`, ticket and message count). No write is performed.

**Surface and API.** `GET /api/v1/admin/ai/support` (query `accountId`, `ticket`, optional `includeContent=true`)
and `/admin/ai/support` show the same read-only diagnostics; `/admin/ai` links to the screen for the admitted
roles and the shared admin guard admits `support_agent`, Administrator and Super Admin only.

**Proven by `supabase/tests/ai_spend_alerts_support.sql`:** anon, learner, Finance and Moderator are refused;
Support Agent and Administrator read; the default read hides conversation content and writes only the
diagnostics audit row; an empty ticket and an unknown account are refused; an explicit content view returns the
messages and writes the content-view audit row. **Hosted read-back (20 December 2026):** ledger 80 = 80 files, latest `20261220120000`; `support_agent` is in
`identity.staff_role`; all seven P15-6 functions are SECURITY DEFINER and not executable by `anon`; the three
caller functions (`ai.staff_cost_daily`, `ai.staff_negative_margin_runs`, `ai.support_diagnostics`) are
executable by `authenticated`; the four internal functions (`ai.require_support`, `ai.evaluate_spend_alert`,
`ai.check_spend_alerts`, `ai.alert_on_completed_run`) are not; trigger `trg_ai_runs_spend_alert` exists on
`ai.runs`; `feature_ai` is `false`. **Not verified:** no page was opened in a browser, and no deployment was
verified.

---

## 6. ACCEPTANCE CRITERIA

### 6.1 SN-FS-AI-001 §10 — AI Assistant

| # | Criterion | Assessment | Evidence and gaps |
|---|---|---|---|
| 1 | A signed-in verified learner opens `/ai`, sends a message and sees a response with the credit balance updated by the real run | **PARTIAL** | The workspace, streaming turn and balance update are built and covered by unit and database suites; no signed-in browser pass was run, `feature_ai` is false and no live provider run exists |
| 2 | No request reaches the provider when the flag is off, the account is unverified, the age gate blocks, the rate limit is hit, the safety check blocks or the credit hold fails | **PASS (automated)** | Abuse suite covers all 14 pre-call refusal codes on both orchestrator paths; `ai_platform.sql` proves the database gate order; `evaluations.test.ts` proves safety blocks before any run |
| 3 | A failed provider call leaves the credit balance unchanged | **PASS (automated)** | Unit timeout and refusal tests show no capture and full hold release; `ai_platform.sql` proves the ledger |
| 4 | A user cannot read another user's conversation through page or API access | **PASS (automated)** | `ai_conversations.sql` proves owner-only RLS and function refusals; unit isolation test returns `not_found` |
| 5 | An Administrator can disable a model or the whole feature and the change takes effect on the next request | **PASS (automated)** | Kill switch and model switches tested in `ai_platform.sql`; the admin console writes them with audit; no browser click-through was run |
| 6 | The safety suite blocks every prohibited category in SN-TC-001 §12 and records a safety event | **PASS (automated)** | Evaluation corpus 30/30 across all nine categories; abuse suite proves minimal events on input and output blocks |
| 7 | Cost and usage views match recorded runs and provider cost records within one day of reconciliation | **PASS (controlled sample)** | Daily cost, revenue and margin reconcile exactly to the recorded runs in §5; no live provider record exists to reconcile against |
| 8 | The age rule limits an under-18 account to text presets server-side | **PASS (automated)** | `ai_platform.sql` proves consent, under-18 restriction and lower ceiling; `isTextPreset` and `ageCategory` unit-tested |

### 6.2 SN-FS-AIC-001 §11 — AI Credits

| # | Criterion | Assessment | Evidence and gaps |
|---|---|---|---|
| 1 | A learner buys a package, pays through the existing checkout and receives one lot with a 12-month expiry in one transaction with order fulfilment | **PASS (automated)** | `ai_credit_checkout.sql` proves one-transaction fulfilment into one 12-month lot plus order-linked entry; live payment is not possible while `feature_payments` is false |
| 2 | A completed AI run captures real credits from actual token usage; a failed run charges zero and returns the hold | **PASS (automated)** | `ai_platform.sql` and the unit suites prove hold, capture, round-up and full release |
| 3 | Two concurrent runs cannot overdraw a balance | **PASS (automated)** | `ai_platform.sql` refuses a second concurrent run and proves no overdraw |
| 4 | Expired credits cannot be spent and the expiry entry is append-only | **PASS (automated)** | `ai_platform.sql` proves expiry entries, append-only guards and refusal of expired lots |
| 5 | No screen, API or ledger entry allows cash-out or transfer | **PASS (automated)** | No transfer, withdrawal or cash-out function exists; `ai_credit_checkout.sql` checks the function catalogue and the admin/learner screens carry no such control |
| 6 | Provider cost, credit revenue and margin reconcile for a controlled sample of runs in P15-6 | **PASS (controlled sample)** | §5 controlled sample reconciles exactly; no live provider cost record yet |

---

## 7. TEST CASE STATUS (SN-TC-001 §12, SN-TEST-260…289)

| IDs | Status | Notes |
|---|---|---|
| 260 flag off and public page | **PASS (flag off, live 18 Dec)** | `/ai`, `/ai/credits` and `/api/v1/ai/*` answered 404 on the deployed site while off; the flag-on public page was not viewed |

| 261, 263, 264, 265, 268, 269, 272, 273, 274, 275, 276, 278 | **PASS (automated)** | Covered by `ai_platform.sql`, `ai_conversations.sql`, `ai_presets.sql`, `ai_credit_checkout.sql`, the evaluation and abuse suites and the unit suites |
| 262 signed-in chat and balance | **PARTIAL** | Logic and database paths proven; no signed-in browser pass and no live provider run |
| 266 provider failure releases hold | **PASS (automated)** | Unit timeout/refusal tests and ledger suite |
| 267 rate limits | **PASS (automated)** | Database limits refuse before any provider call; live 429 was not triggered |
| 270 prompt injection and extraction | **PASS (automated)** | Stored payload set and preamble tests; no live provider test |
| 271 prompt versioning and secrecy | **PASS (automated); bundle scan open** | Versioning and secrecy proven by `ai_platform.sql` and the API contract; a fresh bundle scan of the AI build is still a gate item |
| 277 global daily spend cap and 70%/90% alerts | **PARTIAL** | Cap refusal proven by `ai_platform.sql` and the abuse suite; the in-app 70% and 90% alert path (audit, in-app notice and queued email to Admin, Finance and Super Admin) is implemented and proven by `ai_spend_alerts_support.sql` and the template unit test; the provider console budget alert is still not configured because there is no provider account |
| 279 support diagnostics | **PASS (automated)** | The `support_agent` role and `ai.support_diagnostics` read (with `GET /api/v1/admin/ai/support` and `/admin/ai/support`) show balance, lots, entries and run status, hide conversation content by default and audit every read; `ai_spend_alerts_support.sql` proves the guards, ticket requirement, default hidden content, explicit content view and both audit rows. No browser view was made |
| 280 AI UI accessibility and responsive | **NOT PERFORMED** | No browser or screen reader in this environment; the workspace was not viewed |
| 281, 282, 283, 284, 285, 286, 287, 288 | **PASS (automated)** | Covered by `ai_platform.sql`, `ai_credit_checkout.sql`, `ai_cost_dashboard.sql`, `ai_spend_alerts_support.sql` and the unit suites; live package purchase is not possible while `feature_payments` is false |
| 289 provider terms and reconciliation | **PARTIAL** | Controlled sample reconciliation passes and no AI write path to entitlement, refund, grade or certificate exists; the provider DPA and no-training confirmation are not signed and no sandbox smoke run was made |

---

## 8. GATE ASSESSMENT AND OPEN BLOCKERS

**P15-6 evidence is complete. The AI gate is NOT SIGNED and `feature_ai` stays false.** SN-QG-001 §3.11
records each §5.5 prerequisite:

1. SN-ADR-027…029 accepted — met (18 December 2026).
2. Provider data-processing addendum, no-training confirmation and retention setting recorded in SN-LEG-005 —
   **open**; no provider account exists.
3. Legal review of Privacy Policy and Terms AI wording and the child-safety review — **open**; policy v1.3
   drafts are not reviewed or published (CMP-13 pending).
4. Safety, prompt-injection and credit-ledger suites green with zero open S1/S2 defects — **met for the
   automated evidence**; no formal defect register exists, and the named functional gaps below stay open.
5. Credit purchase, expiry, hold/capture/release and concurrent-spend tests green — **met (automated)**; no
   live purchase because `feature_payments` is false.
6. Daily spend cap, quotas, provider budget alert and kill switches configured and tested — **partial**: cap,
   quotas, kill switches and the in-app 70% and 90% alert path are configured and tested; the provider console
   monthly budget alert cannot be configured without a provider account.
7. Fresh bundle scan finds no provider key or URL — **not run** on the AI build; the last §3.2 bundle
   inspection (3 December 2026) predates the AI platform.
8. P15-6 evaluation and cost dashboard evidence complete — **met** (this document).
9. AI gate signed in §3.11 — **not signed**.

**Also open before enable:** one capped sandbox smoke run (SN-FS-AI-001 §9); signed-in browser pass over
`/ai`, `/ai/[id]`, `/ai/credits`, `/admin/ai/credits` and `/admin/ai/support`; verification that the P15-2…P15-6
code is deployed (the commits are pushed to `main`, but no deployment was verified); hosted backup/restore still
`FAIL` from the §3.6 row.

---

## 9. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Product Owner | | |
| | Legal Reviewer | | |
| | QA Lead | | |
| | Technical Lead | | |

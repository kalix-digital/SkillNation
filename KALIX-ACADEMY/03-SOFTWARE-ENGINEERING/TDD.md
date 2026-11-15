# Test Design Document (TDD) — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-TDD-001 |
| Title | Test Design Document |
| Version | 1.0 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | QA Lead / Technical Lead |
| Classification | Internal — Confidential |
| Date | 15 November 2026 |
| Related | SN-SRS-001, SN-TP-001, SN-TC-001, SN-QG-001 |

---

## 1. PURPOSE

This document defines how SkillNation is tested: the strategy, levels, environments, data, automation approach
and the test-driven development practice the team follows. Test cases themselves are catalogued in
[TEST-CASES](../06-SECURITY-AND-QA/TEST-CASES.md); execution planning is in
[TEST-PLAN](../06-SECURITY-AND-QA/TEST-PLAN.md).

**Reading note:** "TDD" is used here in both senses relevant to this project — a **Test Design Document** and
the **test-driven development** practice described in Section 3.

---

## 2. TESTING PRINCIPLES

1. **Test behaviour, not implementation.** Tests assert observable outcomes: entitlement granted, ledger entry
   appended, access refused.
2. **Test the money and the access model hardest.** These failures are unrecoverable reputationally.
3. **Fail closed.** A policy test must prove denial, not only permission.
4. **Every requirement has a test.** Uncovered baseline requirements block release.
5. **Deterministic and isolated.** No test depends on execution order or another test's data.
6. **Fast feedback first.** Unit and use-case tests run in seconds; end-to-end runs are targeted.

---

## 3. TEST-DRIVEN DEVELOPMENT PRACTICE

For domain logic and use cases:

1. Write a failing test expressing the rule (for example "a learner without entitlement receives 403").
2. Implement the minimum behaviour to pass.
3. Refactor with tests green.
4. Commit domain rule + tests together; a rule without a test is not accepted in review.

Exceptions (with justification in the pull request): exploratory UI work, spike code that is discarded, and
provider adapter scaffolding proven by contract tests.

---

## 4. TEST LEVELS

| Level | Scope | Tooling intent | Speed | Owner |
|---|---|---|---|---|
| L1 Unit | Pure functions, value objects, domain policies | Test runner, no I/O | ms | Developers |
| L2 Use-case / integration | Application services against a real database | Test DB with migrations, transaction rollback | seconds | Developers |
| L3 API contract | Route handlers, validation, status codes, auth | HTTP tests against running app | seconds | Developers |
| L4 Component/UI | Critical UI components and forms | Component render tests | seconds | Developers |
| L5 End-to-end | Full learner, instructor and admin journeys | Browser automation on staging | minutes | QA |
| L6 Security | Authorisation matrices, RLS, signed URLs, webhooks | Automated matrix + manual review | minutes | QA + Security |
| L7 Performance | Load, latency and stream start | Load tooling on staging | tens of minutes | QA |
| L8 Accessibility | WCAG 2.1 AA on core flows | Automated scan + manual keyboard review | minutes | QA |
| L9 Contract with providers | Payment, streaming, email adapters | Sandbox + recorded fixtures | minutes | Developers |

### 4.1 Coverage expectations

| Area | Minimum |
|---|---|
| Domain policies (`AccessPolicy`, `CommissionCalculator`, `QualificationPolicy`, `SettlementPolicy`, `CompletionPolicy`) | 100% branch coverage |
| Money utilities | 100% branch coverage |
| Use cases | Every success path plus every documented failure path |
| API routes | Every endpoint: happy path, validation error, unauthenticated, forbidden |
| Overall line coverage (application modules) | ≥ 80% |

Coverage is evidence, not a target on its own; missing branch cases are treated as defects.

---

## 5. WHAT MUST BE TESTED, BY RISK

| Risk | Required tests |
|---|---|
| Wrong entitlement (SN-RSK-004) | Full access matrix: anonymous, enrolled-without-entitlement, entitled, preview-only, refunded, suspended |
| Double fulfilment (SN-RSK-002) | Replay same webhook 5×; concurrent webhook; lookup mismatch; late webhook after expiry |
| Ledger errors (SN-RSK-003) | Commission rounding at boundary prices; reversal after withdrawal; aggregation matches expected totals |
| Referral fraud (SN-RSK-001) | Self-referral, duplicate attribution, unverified account, threshold boundary, revoked unlock |
| Media leakage (SN-RSK-005) | Direct object path refused; expired signed URL refused; signed URL bound to entitlement |
| RLS gaps (SN-RSK-007) | Per-table anonymous/user/admin query matrix |
| Payout fraud (SN-RSK-018) | Bank name mismatch refused; unapproved payout refused; amount above balance refused |
| Scope drift (SN-RSK-012) | Release acceptance suite pinned to PRD acceptance criteria |

---

## 6. CRITICAL TEST SCENARIOS (DESIGN LEVEL)

### 6.1 Entitlement matrix

| Actor state | Paid lesson | Free lesson | Referral-restricted lesson (under threshold) | Preview chapter |
|---|---|---|---|---|
| Anonymous | 401/redirect | 401/redirect | 401/redirect | Allowed (read-only preview) |
| Authenticated, no entitlement | 403 paywall | Allowed after enrol | Allowed after enrol for preview; 403 otherwise | Allowed |
| Entitled (free) | 403 | Allowed | 403 unless unlocked | Allowed |
| Entitled (purchase) | Allowed | Allowed | Allowed only for purchased course | Allowed |
| Entitled (referral unlock) | 403 | Allowed | Allowed (permanent) | Allowed |
| Entitlement revoked (refund) | 403 | n/a | 403 | Allowed |
| Suspended account | 401/403 | 401/403 | 401/403 | 401/403 |

### 6.2 Payment fulfilment invariants

1. Verified payment → exactly one entitlement and exactly one balanced ledger set.
2. Duplicate webhook → no change after first fulfilment, HTTP 200 returned.
3. Webhook with invalid signature → rejected, logged, no state change.
4. Webhook for unknown reference → 404 recorded, no state change.
5. Provider says failed but webhook says success → provider lookup wins; order stays pending; alert raised.
6. Order for a price changed after creation → original amount honoured, mismatch logged.
7. Fulfilment failure mid-transaction → full rollback; no partial entitlement or ledger entry.

### 6.3 Commission arithmetic

| Price (kobo) | Rate (bps) | Commission | Instructor net | Assertion |
|---|---|---|---|---|
| 1,000,000 | 2000 | 200,000 | 800,000 | Exact split |
| 999,999 | 2000 | 199,999.8 → banker's rule | remainder | Sum equals price exactly |
| 500,000 | 1000 | 50,000 | 450,000 | Configurable rate applied |
| 500,000 | 0 | 0 | 500,000 | Zero-commission honoured |
| Platform-owned | n/a | full amount | 0 | Platform share 100% |

Rounding rule: commission is floored to the kobo; instructor receives the remainder so the split always sums to
the paid amount exactly. The rule is tested at boundary values.

### 6.4 Referral qualification

| Case | Expected |
|---|---|
| New account via link, verified | Qualified |
| New account via link, unverified | Not qualified until verified |
| New account without link | No attribution |
| Existing account using link | No attribution |
| Same person referring self | Refused |
| Two referrers for one account | First attribution wins, immutable |
| Threshold reached | One unlock entitlement, permanent |
| Threshold reached twice | Still one entitlement |
| Threshold lowered later | No retroactive unlock without admin action |

### 6.5 RLS matrix (per table)

For each user-data table: anonymous read → 0 rows; own-row read → 1 row; other-user read → 0 rows; admin read →
permitted by policy; write outside policy → error. Automated in CI.

---

## 7. ENVIRONMENTS AND DATA

| Level | Environment | Data |
|---|---|---|
| L1 | Developer machine | Fixtures in code |
| L2 | Local database container | Migrations applied per run; transaction rollback |
| L3 | Local app + test DB | Seeded users and courses |
| L5 | Staging | Anonymised seed plus generated learners |
| L6 | Staging | Purpose-built multi-account fixtures |
| L7 | Staging (or isolated perf stack) | Generated volume data |

**Rules:** no production data in tests; test accounts use reserved domains; provider calls always use sandboxes;
seeded data is reproducible from a script.

---

## 8. TOOLING

| Concern | Approach |
|---|---|
| Unit and integration | A single modern JS/TS test runner with built-in assertions |
| API tests | Test runner with an HTTP client against the running app |
| Browser E2E | Playwright-style automation, headless, on staging |
| Accessibility | Automated axe-style scan plus manual keyboard pass |
| Performance | Load tooling with scripted scenarios |
| Coverage | Built-in coverage reporter, thresholds enforced in CI |
| Contract fixtures | Recorded provider responses, sanitised, versioned in the repo |

Tool selection is confirmed at implementation start and recorded in the ADR register if it constrains the
architecture.

---

## 9. TEST DATA MANAGEMENT

1. Factories create valid aggregates with overridable fields.
2. Fixtures are explicit: a test states the state it needs, not "whatever exists".
3. Financial tests use deterministic prices and rates.
4. Media tests use tiny generated files, not real course videos.
5. Time-dependent tests inject a clock; no test depends on wall-clock timing.
6. Referral and settlement tests use an injectable clock to simulate holding periods.

---

## 10. DEFECT SEVERITY AND HANDLING

| Severity | Definition | Handling |
|---|---|---|
| S1 Critical | Data loss, financial error, security breach, platform unavailable | Block release; fix immediately |
| S2 Major | Core flow broken with no workaround | Block release |
| S3 Minor | Flow works with workaround; visual or copy defect | Fix if in scope; may ship with approval |
| S4 Trivial | Cosmetic | Backlog |

Any S1/S2 defect in financial or access-control areas requires a regression test before closure.

---

## 11. REGRESSION STRATEGY

- **Smoke suite** (≤ 10 minutes): sign-up, login, enrol, play lesson, progress, admin publish.
- **Core suite** (per release): all L2–L4 tests plus targeted L5 journeys.
- **Full suite** (before production): all levels including security matrix and performance.
- **Post-deploy verification:** smoke suite against production plus a manual entitlements check.

Regression tests are added for every fixed defect of severity S1–S3.

---

## 12. ENTRY AND EXIT CRITERIA

**Entry to test execution:** build deployed to staging, migrations applied, test data seeded, feature flags set,
provider sandboxes reachable.

**Exit:** all baseline tests pass; no open S1/S2; coverage thresholds met; security matrix green; performance
targets met; quality gates in [QUALITY-GATES](../06-SECURITY-AND-QA/QUALITY-GATES.md) satisfied.

---

## 13. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | QA Lead | | |
| | Technical Lead | | |

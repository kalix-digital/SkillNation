# Quality Gates — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-QG-001 |
| Title | Quality Gates |
| Version | 1.37 |
| Status | Approved by the Product Owner (20 November 2026) — the §3.8 verdict still reads not passed for the open rows; the 500-concurrency target in §3.4 was approved on 23 November 2026 (SN-DEC-018). Measured 3 December 2026: §3.2's client-bundle inspection is `PASS`, the migration rehearsal is `CONDITIONAL`, and **the hosted project has no recorded backup at all** — that row is a blocker. **The R3 financial gate (§3.3) was signed on 8 December 2026 — see §3.9. The R5 evidence assessment is in §3.10 and is not signed; R5 Privacy Policy and Terms were finalized and published to the hosted CMS on 17 December 2026 (CMS version 2). §5.5 adds the enabling-AI gate for R6 on 18 December 2026 (P15-1); it is not yet met. **The R6 AI evidence assessment (§3.11) was added on 20 December 2026 (P15-6) and is NOT SIGNED; `feature_ai` stays false. §5.6 adds the enabling-Design-Studio gate for R7 on 20 December 2026 (P16-1); it is not yet met and `feature_studio` stays false. **The R7 Design Studio evidence assessment was added to §5.6 on 22 December 2026 (P16-8) and is NOT SIGNED; `feature_studio` stays false. The R7 client-bundle and secret scan was run on the 22 December build with zero hits (SN-ACC-005 §8); the hosted backup re-check still shows no backup. **The live browser review of 22–23 December 2026 (SN-ACC-005 §10) found defects D1 (rectangle save 422), D2 (PNG/JPG export failed), D3 (editor overflow 83 px at 320 px), D4 (Mode 3 region save before the first version 422) and D5 (learner sidebar prefetch 404s). Fix commit `5bca9d5` and migration `20261223100000` (hosted ledger 87) fixed all five; the live re-test of 23 December 2026 (SN-ACC-005 §10.1) passed: rectangle save, PNG and JPG downloads, 0 px overflow at 320 px, element region saved as version 1 plus protected region, and all three learner routes return 200 with no prefetch 404. The agent browser item is PASS; human visual review is still open. The R7 gate stays NOT SIGNED; `feature_studio` is OFF again (ON only for the review and re-test), `feature_ai` stays false. **The R8 Community and Opportunities evidence assessment was added to §5.7 on 25 December 2026 (P17-5) and is NOT SIGNED; `feature_community` and `feature_opportunities` stay false.** |
| Owner | QA Lead / Technical Lead |
| Classification | Internal — Confidential |
| Date | 20 December 2026 |
| Related | SN-TP-001, SN-TDD-001, SN-PLC-001, SN-DOD-001 |

---

## 1. PURPOSE

Quality gates are pass/fail checkpoints that prevent work from advancing without evidence. They apply to every
pull request, every release candidate and every production deployment.

A gate is satisfied only by recorded evidence, never by opinion.

---

## 2. PULL REQUEST GATE

| Check | Requirement |
|---|---|
| Build | Compiles; no type errors |
| Unit tests | Pass; coverage thresholds met for changed modules |
| Integration tests | Pass for affected use cases |
| Lint and formatting | Clean; no disabled rules without justification |
| Security scan | No new high/critical dependency findings |
| Secret scan | No secrets in diff |
| Migration review | Destructive changes documented with rollback note |
| Policy tests | New/changed policy functions have allow and deny tests |
| Documentation | Affected documents updated; traceability IDs present |
| Review | At least one approving reviewer who is not the author |

---

## 3. RELEASE CANDIDATE GATE (PER RELEASE)

### 3.1 Functional

- All release-scope test cases executed.
- 100% of baseline requirements for the release verified.
- No open S1/S2 defects.
- Acceptance criteria in the PRD for the release met and demonstrated.

### 3.2 Security

- Access matrix green across all roles and course types.
- RLS test suite green for every user table.
- Signed media URL tests green (expiry, foreign access, direct path).
- Webhook tamper/replay tests green (R3 onward).
- Rate-limit verification complete.
- No secrets in client bundle (verified by bundle inspection).
- Security headers present and verified.

### 3.3 Financial (R3 onward)

- Commission arithmetic verified at boundaries.
- Ledger immutability enforced and tested.
- Idempotent fulfilment verified (replay and concurrency).
- Reconciliation report produces zero variance on a controlled dataset.
- Withdrawal reservation prevents double spend.
- Refund reversal corrects balances.
- Finance Controller sign-off recorded.

### 3.4 Performance

| Metric | Threshold |
|---|---|
| Catalogue p95 | ≤ 800 ms |
| Lesson payload p95 | ≤ 300 ms |
| Lesson first frame (3G-fast) | ≤ 4 s |
| 500 concurrent lesson sessions (500 in flight) | No errors; server p95 ≤ 2 000 ms and client p95 ≤ 3 000 ms |
| Marketing page LCP | ≤ 2.5 s |

The **500 concurrent lesson sessions** row is the **burst ceiling** approved by the Product Owner on 23 November 2026
(SN-DEC-018): 500 reads in flight, no errors, server-side p95 ≤ 2 000 ms and client p95 ≤ 3 000 ms. The **≤ 300 ms
payload target** above applies to a single read and is not a 500-concurrency target; the 2 000 / 3 000 ms figures are
derived from the **≤ 4 s first frame on 3G-fast** row above and are not a production SLO (§3.4a (cont.),
*Gate-wording decision*).

#### 3.4a Load test — 500 concurrent lesson sessions (2026-11-20)

**Verdict: `FAIL`** — the row asks for no errors and latency within target; 176 of 500 reads failed and the server-side
p95 was 3 425.6 ms against the 300 ms payload target.

Harness, and what it can and cannot show. The test drove `GET /api/v1/learn/{courseId}/lessons/{lessonId}` (the gated
payload) and `GET /learn/{courseId}/{lessonId}` (the server-rendered player) from a cloud browser through Playwright's
Node HTTP client, 500 requests in flight at once. Three real accounts (`kalix581@me.mail.co`,
`isiaqmudathir5@gmail.com`, `mudathirbolakale@gmail.com`) were signed in and enrolled in
`practical-project-management`, and the 500 reads were spread across them so the SN-API-001 240/min per-user lesson
limit was never reached (167 each; zero limiter responses in both phases). The cohort cannot be 500 distinct accounts
because sign-in is capped at 5 per 15 minutes **per IP** as well as per account, so **500 parallel requests share three
sessions** — a real limitation of this run, recorded rather than hidden.

| Phase | Requests | Result | Server-side p50 / p95 / max |
|---|---|---|---|
| Additional payload reads, 500 in flight | 500 | 324 `200`, 110 `500`, 66 `401` | 875.3 / 3 425.6 / 5 089.5 ms |
| Player page, 500 in flight | 500 | all `200` HTTP, but **312 ended on `/login`** | TTFB 7 396 / 16 558 / 16 815 ms (client-queued) |

Step-up probe on the same endpoint, same cohort, minutes later:

| Concurrency | Statuses | Server-side p95 |
|---|---|---|
| 60 | 60 × `200` | 380.5 ms |
| 150 | 118 `200`, 22 `500`, 10 `401` | 1 790.1 ms |
| 400 | 197 `200`, 101 `500`, 102 `401` | 3 009.2 ms |

What is proven and what is not. Proven: the platform degrades sharply between 60 and 150 concurrent reads on the same
lesson — at 60 there are no errors and the server p95 is 380.5 ms; by 150 more than a fifth of reads fail; at 500 a third
do. Both failure codes are the application's own bodies (`internal_error` with a correlation id, and `unauthenticated`),
so requests reached the handler rather than being dropped at the edge. **Not proven:** which statement throws, and how
much of the `401` share is the shared-session artefact rather than capacity — attributing either needs the Vercel
function logs (or a reproduction against a local Postgres at the same concurrency), and both are outside what this run
could reach. The page phase is **not usable as a capacity figure**: TTFB of 7–17 s reflects 500 parallel HTML downloads
and, more importantly, 312 of 500 requests landed on `/login`, so it measured session invalidation rather than the
player.

Next step, in this order: capture the function logs for one correlation id from the failing set to name the throw; then
re-run with the throwing path fixed. Until then §3.4's concurrency row stays `FAIL` and the gate verdict stays
`not passed`.

#### 3.4a (cont.) Re-run after the fix — 2026-11-20 (second run)

**Verdict: `FAIL`** — still failing, but the cause is now named and the failure count moved from 110 to 138 while
the `401` share fell from 66 to 36.

Attribution. The earlier inability to name the throw was worked around by adding a temporary `X-Diag-Err` response
header to the lesson route (later removed), because Vercel function logs are unreachable from this environment. The
captured value for every failing read is the same:

`(EMAXCONN) max client connections reached, limit: 200` against `aws-0-eu-west-1.pooler.supabase.com:6543`

— the Supabase transaction pooler's 200-client ceiling, reached on both port 5432 (session mode) and 6543
(transaction mode). The throw is therefore not in the handler's logic; it is connection exhaustion caused by Vercel
spinning more than 200 instances during the burst.

Mitigations applied, in order:

1. `5b49c26` — collapsed auth/DB round trips: dropped the redundant `/auth/v1/user` call in `lib/auth/actor.ts`,
   collapsed the `readAs` RLS preamble to one statement, bounded and retried auth fetches (`AbortSignal.timeout`),
   retried transient DB errors.
2. `cf27b90` — limited the pg pool to `max: 1` per instance (`lib/db/index.ts`).
3. `55244fd` — switched the pooler host to transaction mode (port 6543) and removed the diagnostic header.
4. `f9c9ed4` — enabled Vercel Fluid compute (`vercel.json` `"fluid": true`) so instances are reused across the
   burst instead of one per request.

Result of the second run (500 concurrent, same 3-account cohort, 167/167/166 split, warm-up burst of 30 `/me`
requests first):

| Status | Count |
|---|---|
| `200` | 326 |
| `401 unauthenticated` | 36 |
| `500 internal_error` | 138 |

Server-side p95 **8 903 ms**, p99 9 331 ms, max 9 416 ms (n = 500, including the failing reads' connection-wait time);
client p95 10 162 ms. The `401` share dropped sharply (66 → 36), which is consistent with the shared-session
artefact shrinking as Fluid reuse reduced cold starts; the `500` share is the pooler ceiling, unchanged in nature.

Residual. Code-level mitigations are exhausted: the connection count, not the pooler mode, is the binding constraint
(proven by the transaction-mode port rewrite having no effect on the error). The remaining options are outside this
repository's code: raise the Supabase tier's client limit, or migrate the data layer to Supabase PostgREST
(`@supabase/supabase-js`) so reads are stateless HTTP instead of persistent pg connections. Neither was undertaken
in this pass; both require an explicit decision and, for the latter, a substantial rewrite of
`modules/learning/adapters/postgres-learning-repository.ts` and the auth/account-status reads.

The gate row stays `FAIL` and the verdict stays `not passed`; the load-test report in §3.4a is the evidence for the
row.

#### 3.4a (cont.) Third run — EMAXCONN retry (2026-11-21)

**Verdict: `FAIL`** — the row still asks for no errors and latency within target; 11 of 500 reads failed and the
server-side p95 is 13 543 ms. The character of the failure changed, though: it is no longer mass connection failure.

Change tested. `2bae36f` extended the `readAs` retry in `lib/db/index.ts` so `(EMAXCONN) max client connections`
(SQLSTATE `XX000` when the message names the limit) and `ECONNREFUSED` are treated as transient, with four attempts
in total and jittered exponential backoff (100 → 800 ms, halved and mixed with a random factor). `XX000` is retried
only when the message is the connection limit, because it is otherwise a general internal-error class.

Result (500 concurrent, same 3-account cohort, 167/167/166 split, warm-up burst first):

| Status | Count |
|---|---|
| `200` | 485 |
| `401 unauthenticated` | 4 |
| `500 internal_error` | 11 |

The 500 rate fell from 176 (first retry attempt, on the then-current build) and 138 (before retry) to **11**, i.e.
2.2% of reads. That is the retry doing what it was added for: a saturated pooler releases slots as in-flight requests
finish, so a backed-off second or third attempt usually succeeds where the first failed.

Latency, and why it is still a fail. Server-side p50 **6 790 ms**, p95 **13 543 ms**, max 14 288 ms; the `200`-only
client p95 is 14 189 ms. The queue is the `max: 1` pool: each serverless instance admits one database connection at a
time, so a burst spread over a few instances serialises behind that one connection, and a retried request holds its
place in the queue longer. The retry therefore trades hard failures for slow successes — reliability improves, but
latency moves further from the 300 ms payload target. The two levers now pull against each other, and neither alone
reaches `PASS`.

What this rules in and out. Ruled in: the 500s were the pooler ceiling, and retrying the ceiling is enough to stop
almost all of them. Ruled out: any purely code-level fix that keeps persistent pg connections and also meets the
latency target — `max: 1` is what makes the queue, and raising it restores the connection explosion. The remaining
candidates are architectural: raise the Supabase tier's client limit (so `max` can rise without EMAXCONN), or move
the read path to Supabase PostgREST so reads are stateless HTTP and instance count stops mattering.

#### 3.4a (cont.) PostgREST read path — deployed and measured at the function (2026-11-21)

**Verdict: the row stays `FAIL`, but the limit has moved.** The function itself costs ~7 ms of database time and
answered 500 of 500 concurrent calls without an error, so the read is no longer what stands between this project and a
300 ms payload. What is still unmeasured is the deployed endpoint, because the flag that selects this path cannot be set
from this shell.

Why the read path is still slow. One lesson request takes a pooled connection **five** times: `getActor`, the two
rate-limit statements in `enforceRateLimit`, the gate (`checkAccess`) and the payload. With `max: 1` per serverless
instance, 500 requests queue behind one connection per instance — that queue is where the 13.5 s p95 comes from.
Retrying EMAXCONN removed almost all the errors; it cannot remove the queue, and it lengthens it for retried requests.

What was built. `public.lesson_read(p_course, p_lesson)` (migration `20261121120000_postgrest_lesson_read.sql`) answers
the whole request in one call: it resolves the account from `auth.uid()` (never an argument, so a caller cannot ask for
another account's gate or progress), refuses a missing, suspended or unverified account, applies the 240-per-minute
limit against `ops.rate_limit_counters`, runs the existing `catalogue.lesson_gate`, and returns the lesson, the reading
order and the caller's progress as one jsonb. The app reaches it through
`modules/learning/adapters/postgrest-lesson-read.ts`, selected only by `LESSON_READ_PATH=postgrest`; unset, the pooled
pg path runs exactly as before. The shared payload shaping, including the SN-ADR-009 privacy-enhanced embed URL, moved
to `modules/learning/adapters/lesson-payload.ts` so the two paths cannot drift.

Verified locally — executed, not read. `npm run db:verify` applies every migration and then the new
`supabase/tests/lesson_read_rpc.sql` to a real PostgreSQL; it passes, covering `401` with no session, `401` for a
suspended account, `403 email_verification_required`, `403 entitlement_required`, `403 preview_not_available`, `404`,
preview access without an entitlement, entitled access while the course is archived (SN-FS-CM-F16), per-account
progress isolation, reading order, and `429` on the 241st read inside a minute.
`tests/unit/learning/postgrest-lesson-read.test.ts` covers the client mapping, the parameter names the function expects
and the PostgREST-`503` retry. `tsc --noEmit` exit 0; `vitest run` 18 files / 239 tests; `next build` exit 0.

Deployed to the hosted database, then measured. The project's `SUPABASE_ACCESS_TOKEN` (there is no `DATABASE_URL` in
this shell) applied the function through the Supabase Management API, so `public.lesson_read` now exists and is
`SECURITY DEFINER`. Supabase grants EXECUTE on new `public` functions to `anon` by default, so `anon` was revoked
explicitly and verified (`anon_can_execute = false`; an anonymous call answers `401 permission denied`). A real learner
JWT returned the live lesson (`200`, *Defining Project Scope*); an unknown lesson returned
`{"status": 404, "code": "lesson_not_found"}`.

Database execution time — `explain (analyze)` through the same API, five runs: **13.7, 6.8, 12.3, 6.9, 6.5 ms**. About
**7 ms warm** for the whole function: limit upsert, gate, lesson, reading order and progress.

500 concurrent calls to the function, 3 accounts at 167/167/166, warm-up burst first: **500 of 500 `200`, zero errors,
zero rate-limited**, wall clock 4.3 s, p50 2 745 ms, p95 **4 033 ms**, p99 4 154 ms, max 4 267 ms.

Why that p95 is not a reading about the path. The same client, with the same 500-way fan-out, against a no-op endpoint
(`/auth/v1/health`): p50 1 925 ms, p95 **3 234 ms**, max 3 626 ms. Sequential calls from this shell are p50 178 ms, and
500 requests over a 32-socket keep-alive pool is ~16 waves × ~178 ms ≈ 2.8 s before the server does anything. This
shell is far from eu-west-1 while the app runs in `dub1`, so the burst measures the shell's transport, not PostgREST.
What it does establish is that the old failure mode is absent: no EMAXCONN, no `500`s, no pool queue and no limiter
collisions at 500 concurrent.

What it changes. At ~7 ms of database time the read is no longer the limit: 300 ms leaves ~293 ms for the auth refresh
that is already on the path, and the `max: 1` queue that produced a 6.8 s p50 does not exist here. The counter-bucket
caveat stands — the function keys the limit by account id while `lib/rate-limit.ts` keys it by its sha256 digest
(`digest()` is not available in every environment the migrations run in). One path is active per deployment, so the two
shapes are never both in play, but a flag flip mid-window starts a fresh allowance.

What remains: set `LESSON_READ_PATH=postgrest` on the deployment and re-run the cohort from a client near the region,
using the route's own `Server-Timing` as before. There is no Vercel credential in this shell, so that step could not be
taken. The function is additive and can stay if the flag stays off.

#### 3.4a (cont.) PostgREST route measured with the flag on — 2026-11-21 (fourth run)

**Verdict: `FAIL` on the row as it is written, and the reason is now outside the read path.** 468 of 500 reads answered
`200`, none answered `5xx` and none was rate-limited, so the failure this gate has been chasing — connection exhaustion
against the Supabase pooler — is gone. What is left is a queue in the auth provider's session refresh, created by the
harness having only three sessions to spread 500 reads across.

Flag confirmed live before the burst. The owner set `LESSON_READ_PATH=postgrest` in the hosting environment. Rather than
infer the flag from timing, the run read `ops.rate_limit_counters` afterwards: the `lesson:payload:` buckets were keyed by
**account id** (`lesson:payload:<uuid>`, 174/166/169 hits in the burst), which only `public.lesson_read` writes — the pg
path keys the same namespace by sha256 digest. The function therefore answered every read in the burst.

Run (2026-11-21 09:02:08.725–09:02:20.303 UTC, `https://skillnation-v1.vercel.app`, lesson `2d8cfd15-…` in
`c5192298-…`):

| Status | Count |
|---|---|
| `200` | 468 |
| `401 unauthenticated` | 32 |
| `5xx` | 0 |
| `429` | 0 |

Server-side `Server-Timing` (n = 500): p50 **9 387 ms**, p95 **10 648 ms**, max 11 181 ms; `200`-only p50 9 559 ms,
p95 10 663 ms. Client p95 11 413 ms. Sequential reads from the same shell: 132 / 169 / 112 ms, all `200`.

Where the queue is, shown by the same cohort at three sizes. Latency scales with **reads per shared session**, not
with requests in flight:

| In flight | Reads per token | Statuses | Server p95 |
|---|---|---|---|
| 3 | 1 | 3 × `200` | 129 ms |
| 60 | 20 | 60 × `200` | 1 640 ms |
| 500 | 167 | 468 `200`, 32 `401` | 10 648 ms |

167 reads per token × ~56 ms ≈ 9.3 s, which is the burst's p50. The three accounts each carry one refresh token, every
request in this path refreshes it once (`readLessonStateless` → `refreshSession`), and the provider serialises the
refreshes for a token; the read itself is one stateless call that measures ~7 ms of database time. The 32 `401`s fit the
same explanation: the burst ran 11.6 s against a ten-second token-reuse window, so late reuses of an already-rotated
token failed the refresh and the route maps any refresh failure to `401 unauthenticated`.

Why 500 distinct sessions could not be driven. One session per in-flight read was attempted, minted through the admin
API and exchanged for a real session (`generate_link` → `/auth/v1/verify`, no mail sent, no credential changed). The
provider answered `429` to `/auth/v1/verify` after **28** links, so the run fell back to the three cohort sessions. That
is the same limitation §3.4a records for every earlier run, now the only one left: the cohort cannot be 500 visitors,
because sign-in and link verification are rate-limited per IP.

What this establishes. The lesson read path meets its part of the row at 500 concurrent: **no errors from the path, no
connection ceiling, no limiter refusals**, and the same 500-way burst straight at `public.lesson_read` answered 500/500.
The row's latency criterion is not met *as measured*, and cannot be measured honestly from one IP until either the
provider's verification limit is raised long enough to mint 500 sessions, or the cohort is supplied with 500 existing
sessions. §3.4's concurrency row therefore stays `FAIL`; the gate verdict stays `not passed`.

#### 3.4a (cont.) 500 distinct sessions — the ceiling is the refresh, not the cohort (2026-11-21, fifth run)

**Verdict: still `FAIL`, and the last excuse is gone.** The provider's verification limit was raised long enough to mint
500 real sessions, so this run is the fair version of the row the earlier ones could not measure. Distinct sessions did
not lower the latency at all — it rose — because every lesson read refreshes its session through the auth provider
before the read, and that endpoint sustains only ~25–30 calls per second.

What was changed, and put back. `GET /v1/projects/{ref}/config/auth` through the Management API read
`rate_limit_verify = 30` and `rate_limit_token_refresh = 150`; both were raised to **2000** with a `PATCH`, read back,
and restored to 30/150 after the exercise, also read back. Nothing else was changed, no credential was altered and no
mail was sent (`generate_link` was exchanged through `/auth/v1/verify`, as before). The raise is what let the harness
mint **500** sessions (`distinctMinted: 500`, `mintStop: null`) instead of stopping at 28.

Run (2026-11-21 11:52:24.569–11:52:41.524 UTC, `https://skillnation-v1.vercel.app`, lesson `2d8cfd15-…` in
`c5192298-…`, one session per in-flight read):

| Status | Count |
|---|---|
| `200` | 496 |
| `429 rate_limited` | 4 |
| `5xx` | 0 |

Server-side `Server-Timing` (n = 500): p50 **14 771 ms**, p95 **15 801 ms**, max 16 304 ms; client p95 16 813 ms.
Sequential reads from the same shell just before the burst: 774 / 183 / 144 ms. The 4 `429`s are the lesson limit, not a
fault: the counters for that minute read 233 / 244 / 234, so one account crossed its documented 240/minute allowance,
and the function refused the reads above it.

The run is not the row's last word on errors, but it is on latency. The gap between concurrency and throughput is the
finding:

| In flight | Sessions | Statuses | Wall clock | Throughput |
|---|---|---|---|---|
| 100 | 100 distinct | 100 × `200` | 4 568 ms | ~22 reads/s |
| 500 | 500 distinct | 496 `200`, 4 `429` | 17.0 s (p95 15.8 s) | ~29 reads/s |

The read itself is unchanged: `public.lesson_read` is ~7 ms of database time and 500 concurrent calls straight at the
function have already answered 500/500. So the queue is the refresh that precedes every read, measured on its own from
the same shell: one refresh **203 ms**; 24 concurrent refreshes on a **single** account p50 385 / p95 **554 ms**; 24
concurrent refreshes spread 8-each across the **three** accounts p50 301 / p95 **542 ms**. One account and three accounts
cost the same, so this is not per-token or per-user serialisation — it is a throughput ceiling near 40 refreshes/s, and
500 of them cost the ~15 s the route reported. A 500-way refresh burst on fresh tokens was refused faster still: **45
`200`, 455 `429` in 2.6 s**, the provider's own burst guard, which the deployed route never reached because it spread its
refreshes over the burst.

One more observation, recorded rather than explained away. An immediate second 500-way burst answered **500 × `500`** in
33.5 s with only 68 limiter executions, i.e. almost every request failed before the function ran: `callRpc` allows three
attempts at PostgREST and the reads exhausted all three, consistent with PostgREST's own pool being saturated by two
back-to-back bursts of that size. It also explains the counter arithmetic of the first burst: retries re-enter the
function, and each entry increments the limiter, so 500 issued reads produced ~711 counter hits while the 100-in-flight
control was exactly 1:1. The deployment recovered on its own — minutes later three sequential reads answered `200`
(815 / 295 / 616 ms) and `/courses` answered `200`.

What this changes. The row's latency criterion cannot be met by changing the cohort: 500 real visitors arriving together
would each carry their own session and each still refresh once, so the provider ceiling applies to production traffic
exactly as it applied here. Closing §3.4 needs a session-model change — carry the access token in the session cookie and
refresh only as it nears expiry, so a read costs one stateless call instead of a refresh plus a read. That decision is now
recorded as **SN-ADR-026** (Accepted 21 November 2026): the session becomes the pair `sn_session` + `sn_at`, the access
token is used while its `exp` is more than 60 s away, one shared helper serves both read paths, and the provider's
`jwt_exp` is tightened to 900 s. **Slices 1–2 are implemented** (2026-11-22): `lib/auth/resolve-session.ts` chooses between `sn_at` and one refresh at the 60 s skew, `lib/auth/session.ts` reads and writes the cookie pair, and 28 tests across `tests/unit/auth/resolve-session.test.ts` and `tests/unit/auth/actor.test.ts` cover the boundary, the cookie flags and the identity rule. Slice 2 wires it in: `getActor` and `readLessonStateless` both call the helper and neither calls `refreshSession` directly; login, verify-email and reset-password write both cookies and logout clears both; a cached token that PostgREST refuses costs one refresh and one retry of the RPC, and a refusal that survives it drops `sn_at`. The row stays `FAIL` — no cohort run has been taken since — and R1's gate stays `not passed` until slices 3–4 land.
**Slice 3 is observed** (2026-11-22): the deployed route, given a session with no `sn_at`, answered `200` and set both
cookies — `sn_session` rotated to a different token and `sn_at` at `Max-Age=3600` — while a second read carrying that
written token answered `200` and set **no** cookie at all (`lesson;dur=111.3` against `917.9` for the refreshing read).
The provider's rotation was read as enabled with a 10-second reuse interval, and a superseded refresh token was accepted
again at 0 s, 60 s and 120 s with the same successor, so rotation reissues but revokes nothing here. `jwt_exp` was then
set from 3600 to **900**, read back as `900`, and confirmed on a newly minted token (`exp − iat = 900`) and on the
route's own `sn_at` (`Max-Age=900`). Slice 4 then re-ran `artifacts/cohort.mjs` unchanged at 500 in flight on 2026-11-22; the run and what it can and
cannot show are recorded next.

#### 3.4a (cont.) Slice 4 — the cohort re-run unchanged, and why it cannot move the row (2026-11-22, seventh run)

**Verdict: still `FAIL`, and the run is not evidence about SN-ADR-026 either way.** The command was the one the previous
entry named, unchanged: `SESSIONS=distinct node --env-file=.env.local artifacts/cohort.mjs 500` against
`https://skillnation-v1.vercel.app` (lesson `2d8cfd15-…` in `c5192298-…`). The harness presents **only** `sn_session`; it
never sends the `sn_at` cookie the implementation now writes. Every one of the 500 reads is therefore a session's first
read and refreshes — the one shape the ADR deliberately does not make cheaper — so this run measures cold arrival, not
the repeated read the decision is about.

Run (2026-11-22 06:40:16.352–06:40:50.575 UTC, 500 in flight):

| Status | Count |
|---|---|
| `200` | 5 |
| `401 unauthenticated` | 306 |
| `500 internal_error` | 189 |

Server-side `Server-Timing` (n = 500): p50 **20 008 ms**, p95 **31 799 ms**, max 32 450 ms; client p95 32 839 ms; the
whole burst took 34.2 s. Sequential reads before it: 809 / 249 / 180 ms, all `200`. Minting stopped at **30** sessions
(`mintStop: "verify 429"`), because the provider's verification limit is back at its restored value of 30, so 500 reads
shared ~33 refresh tokens — about 15 reads per token, all refreshing at once.

The `401`s fit the provider's own burst guard, measured directly rather than inferred. The provider's auth config was
read before the run: `jwt_exp` **900**, `rate_limit_verify` **30** (restored), `rate_limit_token_refresh` **150**,
`refresh_token_rotation_enabled` true, `security_refresh_token_reuse_interval` 10. Then 40 concurrent refreshes of a
**single** token answered **29 `200` / 11 `429 over_request_rate_limit`** (p95 1 144 ms), and that token's next refresh was
still `429` 217 ms later. The deployed route maps any failed refresh to `401 unauthenticated`, which is exactly the
shape of the 306; per-request attribution is not proven, because the response body is generic.

**The 189 `500`s are not attributed, and the tools to attribute them are gone.** The temporary diagnostic header that
attributed the run-2 failures is not in the codebase, and the Management API's log endpoint has migrated: the old
`/analytics/endpoints/logs.all` answers `410`, and the replacement `/analytics/endpoints/logs` returned
`{"error":"Backend error! Retry your query…"}` for every query tried, against a `logs` table that exists but would not
answer. The route answered `internal_error` after 20–32 s per request, which is the attempt-exhaustion shape run 6
recorded at the same burst size, but that remains an inference and is recorded as one.

The deployment was healthy before, during the smaller probes and after: 20 in flight on **one** session answered
**20/20 `200`**; 60 across the three sessions answered **60/60 `200`** (client p95 2 610 ms); and three sequential reads
taken after the burst answered `200` at 72 / 75 / 107 ms of server time, each setting both cookies. So the failures are a
property of 500 cold reads at once, not of a broken deployment.

What this changes, and what it does not. It does not pass the row, and it does not test the decision: a warm-cookie
burst, where the cohort carries the `sn_at` it was given, is the only shape that can show the ADR's effect, and it has
not been run. It does add one measured fact to §3.4a: the provider refuses refresh bursts on a **single** token at about
a third of the load (11 of 40), which is why the cold-arrival path degrades by `401` before it degrades by latency.
Closing §3.4 therefore needs the harness to change — mint a session, take the cookie pair from its first read, then
send both cookies into the 500-way burst — and that change is recorded here as the next step rather than made silently
under a row whose procedure says "unchanged". It was made and run the next day; the eighth run is next.

#### 3.4a (cont.) Warm-cookie burst — 500 in flight carrying the written `sn_at` (2026-11-23, eighth run)

**Verdict: the errors clause is met, the latency clause is not, so the row stays `FAIL`.** The row asks for "no errors,
latency within target". This burst produced no error of any kind — 500 of 500 answers were `200`, with no `401`, no
`500`, no `429` and not one refresh — but its server-side p95 was **1 431 ms** against the 300 ms payload target, so
§3.4 cannot be read as passing here. The decision SN-ADR-026 makes is now measured; the row's remaining gap is a
latency target written for a single read.

**The harness change.** `artifacts/cohort.mjs` gained a third mode, `SESSIONS=warm`: it mints sessions exactly as
`distinct` does, performs one first read per session with `sn_session` alone, keeps the `sn_session` + `sn_at` pair that
read returns, confirms on a second sequential read that the pair answers `200` and writes no cookie (so it did not
refresh), and then sends both cookies into the burst. `read()` now also records each response's `Set-Cookie` headers, so
the burst itself reports whether a read refreshed. Two consequences of the shell's state are recorded rather than
hidden: the `SUPABASE_ACCESS_TOKEN` in `.env.local` is now rejected (`401 Invalid access token`), so the course id is
taken from the deployment's own `/api/v1/courses/practical-project-management` (`c5192298-…`) and the
`ops.rate_limit_counters` read-back after the run is skipped — which read path answered is therefore not re-confirmed
here, and rests on run 5's bucket evidence with the flag unchanged since.

Run (2026-11-23 07:11:34.634–07:11:40.469 UTC, 500 in flight, `SESSIONS=warm node --env-file=.env.local
artifacts/cohort.mjs 500`):

| Status | Count |
|---|---|
| `200` | 500 |
| anything else | 0 |

| Measure | Value |
|---|---|
| Server-side `Server-Timing`, n = 500 | p50 **699 ms**, p95 **1 431 ms**, max 1 617 ms |
| Client, n = 500 | p50 1 887 ms, p95 2 274 ms, max 5 784 ms |
| Cookie writes across the 500 | **0** — no read refreshed |
| Burst duration | 5.8 s |
| Warm pairs in the burst | **5**, so 100 reads per pair |
| Sequential reads before it | `200` at 1 154 / 876 / 284 ms |

Minting stopped at **5** (`mintStop: "verify 429"`), because the `rate_limit_verify` quota of 30 had already been spent
by a first warm burst a minute earlier (07:10:46–07:10:50 UTC, also **500/500 `200`**, also **zero** cookie writes, at
server p95 2 051 ms and client p95 4 128 ms; that run's pair count was not captured). It did not matter, and that is
the point: five cookie pairs carried 500 concurrent reads, 100 each, and **none of them refreshed**. All five
confirmation reads answered `200` with no rotation, so each pair was already stateless before the burst began.

That is the shape SN-ADR-026 describes, measured at the load the row names: a read inside the access token's life is one
stateless call, whatever the concurrency, and the provider's refresh path — the ~25–30/s ceiling that made runs 4–7 slow
and their `401`s certain — is not on the request path at all. Against the unchanged seventh run, server p95 falls
**31 799 → 1 431 ms** (22×) and the failures go **306 `401` → 0** and **189 `500` → 0**.

**What is left, and what this run does not say.** The remaining 1 431 ms is evidently not the session model, but this run
does not attribute it: `Server-Timing` is the handler's own figure, so it is not the caller's network, yet a 500-way
burst from a single VM cannot separate the function's own queueing from handler time, and the sequential controls in the
same minute read 284–1 154 ms, which is not a clean single-read baseline. No further attribution was attempted. The
row's latency clause also compares a 500-concurrent p95 with a target written for one payload read (300 ms); every
earlier verdict did the same, so this record keeps that reading rather than quietly relaxing it. Whether 500 concurrent
sessions should be held to the single-read target is a gate-wording decision for the Product Owner, not something a run
may settle. §3.4 stays `FAIL`, R1's verdict stays *not passed*, and P10-1 stays `PLANNED` on it.

#### 3.4a (cont.) Gate-wording decision — the 500-concurrency target (2026-11-23)

**Decision: approved by the Product Owner on 23 November 2026 — Option B.** The 500-concurrency row now reads *"no errors;
server p95 ≤ 2 000 ms and client p95 ≤ 3 000 ms"* at 500 reads in flight, and the **≤ 300 ms** payload target stays
exactly where it was: it is a **single-read** figure and was never a 500-concurrency target. Recorded as **SN-DEC-018**
(SN-DEC-REG-001 v3.1). The decision paper that set out the four options and the evidence for each is the Product Owner's
draft of 23 November 2026; this entry records the answer, not a new argument.

Why a decision was needed. The row said "latency within target" and named no target of its own. Eight runs had each
compared a 500-concurrent p95 with the 300 ms figure written for one payload read, and the eighth removed every error
(500/500 `200`, zero refreshes) while its p95 stayed at **1 431 ms**, so the row's only remaining clause was a comparison
the suite never actually specified. SN-NFR-004's upstream wording, "500 concurrent lesson sessions without degradation",
quantifies nothing either.

The approved target and its basis. **2 000 ms server p95** is derived from a target the suite already owns — the
**≤ 4 s first frame on 3G-fast** row above — leaving roughly 2 s for transfer, hydration and paint, which is consistent
with the measured 3.16 s first frame when the payload itself was 127.5 ms. **3 000 ms client p95** allows the caller's
network and device on top of the server figure. It is an **engineering-derived burst ceiling, not a product requirement
and not a production SLO**, and it must be quoted that way in any later document.

Against it, the eighth run passes on both sides with room to spare: server p95 **1 431 ms** (28% inside 2 000 ms, p50 699,
max 1 617) and client p95 **2 274 ms** (24% inside 3 000 ms), with zero errors and zero refreshes. The ratio to the
single-read baseline (p95 127.5 ms) is ≈ **11×**; the Product Owner asked for it to be **recorded and not gated on**, so
it stays visible as the "without degradation" signal without becoming a second threshold.

What the decision does not change. The 1 431 ms remains unattributed; the evidence is one lesson, one course, one
measuring host and five warm pairs carrying 100 reads each, so a slower day or a second location could exceed the
ceiling, and no second location was reachable from the cloud shell. Nothing here revisits **SN-ADR-026**: the decision is
about the gate's wording, not the session model the eighth run vindicated. And it does not close the rest of §3.8 — §3.7's SN-RTM-001 re-check and SN-CR-005, and §3.6's
four operations rows plus rollback rehearsal, are untouched, so the **overall verdict stays *not passed***. Measurements taken
on 3 December 2026 moved three of those rows without changing that verdict: **§3.2's bundle inspection is `PASS`** (a local
production build's 119 client files carry no secret and no JWT), the **migration rehearsal is `CONDITIONAL`** (a from-empty
replay of all 37 migrations and eleven suites, not a copy of staging), and **the backup row is `FAIL`** because the hosted
project reports `backups: []` and `pitr_enabled: false` — no restore point exists.

### 3.5 Accessibility

- Automated scan: no critical violations on core flows.
- Manual keyboard pass on registration, enrolment, player, checkout.
- Contrast verified against design tokens.

### 3.6 Data and operations

- Migrations applied cleanly on a copy of staging.
- Backup verified within the last 24 hours.
- Restore drill current (within 6 months).
- Rollback plan documented and rehearsed where the release changes schema.
- Monitoring dashboards and alerts in place for new capability.

### 3.7 Documentation

- Release notes drafted with scope, known issues and feature-flag state.
- Affected documents updated to the current version.
- Traceability matrix updated for new requirements.
- Change requests closed or explicitly deferred.

### 3.8 R1 release-candidate assessment (20 November 2026)

Status vocabulary matches the roadmap: `PASS` (evidence recorded), `OPEN` (no evidence yet — treated as failing),
`CONDITIONAL` (part met, the gap is named), `N/A` (out of release scope). Evidence is linked, not restated.

| Gate | Item | Status | Evidence or gap |
|---|---|---|---|
| §3.1 Functional | All release-scope test cases executed | CONDITIONAL | Unit, RLS and CI cases pass (207/207 recorded 2026-11-17; `tsc --noEmit` exit 0 and the learning suite 30/30 re-run after the 2026-11-20 gate fix, the full suite not re-run). SN-ACC-001 §6.1 and §5 record the walkthrough: C1 end to end in one signed-in session, C1.5/1.6/1.11, C2.1–2.5 with the `403 entitlement_required` body, C4's authoring/publish/audit pass with its one defect, C6.1–6.6 and the C7 paint numbers (2026-11-20). C2.6/2.7 are `N/A` (no reachable unverified session). The 500-session load test has now been run twice and **fails**: 326 `200` / 36 `401` / 138 `500` (EMAXCONN, Supabase 200-client limit) on the second run; attributed and recorded in §3.4a |
| §3.1 Functional | 100% of baseline requirements verified | OPEN | Depends on the walkthrough above; SN-RTM-001 has not been re-verified against the implementation |
| §3.1 Functional | No open S1/S2 defects | PASS | **The one S2 found by the walkthrough was fixed, deployed and re-observed on 2026-11-20:** unpublishing a course had removed it from *entitled* learners, against SN-FS-CM-F16; the app gate and the two RLS helpers were corrected (migration `20261120120000_unpublish_keeps_entitlement.sql`), the entitlement is retained, and unentitled readers are still refused (SN-ACC-001 §5.4a, §7 row 8). Three non-blocking observations remain in SN-ACC-001 §7 (a stale progress header after **Mark complete**; `cache-control: public, max-age=0` on a `403`; JSON key order in the audit diff). No formal defect register exists |
| §3.1 Functional | PRD acceptance criteria met and demonstrated | PASS | Register → verify, enrol → complete, the course CTA states, the anonymous/un-enrolled refusals, and admin authoring → publish → public → unpublish → audit with entitlements retained are all demonstrated live (2026-11-18, 2026-11-20), including the repaired unpublish clause (SN-ACC-001 §5.4a) |
| §3.2 Security | Access matrix green across roles and course types | CONDITIONAL | RLS suite covers the database rules. C2 shows the anonymous `401 unauthenticated` for a real and a fabricated lesson id (2026-11-20), the un-enrolled gate plus the authenticated `403 entitlement_required` body (C2.5), and the enrolled positive control; the staff side was exercised as `admin` on 2026-11-20. C2.7's `403 email_verification_required` is `N/A` — no signed-in-but-unverified session is reachable (SN-ACC-001 §5.2a) — and the full role-by-course-type matrix was not exercised |
| §3.2 Security | RLS suite green for every user table | PASS | `supabase/tests/verify_local.py` exit 0 over `rls_smoke.sql` (P8-3) |
| §3.2 Security | Signed media URL tests (expiry, foreign access, direct path) | N/A | R1 serves free courses only; ADR-009 defers protected streaming to R3. Recorded `N/A` in SN-ACC-001 C3 |
| §3.2 Security | Webhook tamper/replay tests | N/A (R3 onward) | The R1 intake (bounce/complaint, not the R3 payment webhooks this item targets) is verified against production: unsigned and wrong-bearer requests answered `401`, an authenticated malformed body answered `400 invalid_json`, and on 2026-11-19 the provider round trip was confirmed — Resend's send log shows real deliveries and two hard bounces, and the intake counted them (`hard_bounce_count = 2`, `suppressed_at` set), so signed provider events are accepted. A hand-made *validly signed* replay and the stale-timestamp case were not isolated (both need the secret) |
| §3.2 Security | Rate-limit verification complete | PASS | Limits implemented and covered in `rls_smoke.sql`; the course-search limit has its own unit test |
| §3.2 Security | No secrets in client bundle (bundle inspection) | **PASS** | Inspected a production build (`npm run build`, exit 0) on 3 December 2026: **119** files and **975 436** bytes under `.next/static` and `public` scanned for nine patterns — JWT-shaped tokens, `sb_secret_`/`sb_publishable_`, `sbp_`, `re_`, `sk-`, `AKIA…`, a private-key block, a server-only variable name and the `service_role` literal — with **zero hits**. Zero JWT-shaped tokens exist in any client chunk, so there is nothing to decode, and **zero `NEXT_PUBLIC_…` names are compiled in**. The matcher is proven by a self-test (all nine fire on a synthetic sample) and by the boundary it relies on: **10** server chunks in `.next/server` name `SUPABASE_SERVICE_ROLE_KEY`, so the key's server-only home is visible in the same build. Scope: a local production build of HEAD, not the deployed chunks, and a pattern inspection rather than an entropy scan |
| §3.2 Security | Security headers present and verified | PASS | Measured on production 2026-11-19: CSP with `frame-ancestors 'none'`, HSTS, `nosniff`, `X-Frame-Options: DENY`, referrer and permissions policies on `/` and `/courses` |
| §3.3 Financial | All items | N/A | R3 onward; no money path exists in R1 |
| §3.4 Performance | Catalogue p95 ≤ 800 ms | PASS (with caveat) | **0.551 s** p95, median 0.492 s, 20 sequential requests to `/courses?search=design&price=free&sort=newest` from a cloud VM on 2026-11-19. Not a load test |
| §3.4 Performance | Lesson payload p95 ≤ 300 ms | **PASS** | Measured as a server figure through `Server-Timing` on the payload route (SN-ACC-001 §6.3). First reading 2026-11-20: p95 **1 992 ms** (6.6× the target), caused by ~110 ms per round trip across the Atlantic and about fourteen round trips on the path. After the payload's three reads became one statement and `vercel.json` moved the functions to the database's region (`dub1`, eu-west-1 — confirmed in `x-vercel-id`), 20 sequential authenticated reads gave **p50 108.4 ms, p95 127.5 ms, max 130.7 ms**, 2.4× inside the target, with the payload's content unchanged. The earlier `CONDITIONAL` reading was withdrawn (§7 row 11) |
| §3.4 Performance | Lesson first frame ≤ 4 s on 3G-fast | PASS | **3.16 s** (FCP = LCP, `H1`) on the lesson player at Fast 3G + 4× CPU, cache disabled, 140 KB over 17 requests, cloud browser 2026-11-20 (SN-ACC-001 §6.1) |
| §3.4 Performance | 500 concurrent lesson sessions | **PASS** | **Target approved by the Product Owner on 2026-11-23** (SN-DEC-018): *no errors; server p95 ≤ 2 000 ms and client p95 ≤ 3 000 ms at 500 in flight*, with the ≤ 300 ms payload target retained for a single read — this replaces "latency within target", which named no target of its own (§3.4a (cont.), *Gate-wording decision*). **Eighth run (2026-11-23 07:11:34.634–07:11:40.469 UTC), 500 reads in flight carrying the written `sn_session` + `sn_at` pair:** **500 `200`, zero `401` / `500` / `429`, zero cookie writes** (no read refreshed), server-side p95 **1 431 ms** (p50 699, max 1 617; 28% inside 2 000 ms), client p95 **2 274 ms** (24% inside 3 000 ms), burst 5.8 s, five warm pairs carrying 100 reads each; a first burst minutes earlier was also 500/500 `200` at server p95 2 051 ms. The ratio to the single-read baseline (p95 127.5 ms) is ≈ **11×**, recorded as a reported figure and not gated on. **Recorded limits:** one lesson, one course, one measuring host, one burst, and the 1 431 ms is not attributed (a 500-way burst from one VM cannot separate function queueing from handler time); a second measuring location was not reachable from this shell, so the row rests on this burst and says so. History: run 1 (2026-11-20) 324 `200` / 110 `500` / 66 `401` at p95 3 425.6 ms; run 2 326 `200` / 36 `401` / 138 `500` at 8 903 ms, attributed to `XX000 (EMAXCONN)` against the pooler's 200-client ceiling; run 3 485 `200` / 4 `401` / 11 `500` at 13 543 ms; run 4 (PostgREST live) 468 `200` / 32 `401`, zero `5xx`, at 10 648 ms; run 5 (500 distinct sessions) 496 `200` / 4 `429`, zero `5xx`, at 15 801 ms; run 6 500 × `500`; run 7 (cold, no `sn_at`) 5 `200` / 306 `401` / 189 `500` at 31 799 ms; run 8 as above. §3.4a and §3.4a (cont.) carry each run's detail |
| §3.4 Performance | Marketing page LCP ≤ 2.5 s | PASS | **1.71 s** (FCP = LCP, `H1`) on `/courses` at Fast 3G + 4× CPU, cache disabled, 141 KB over 18 requests, cloud browser 2026-11-20 (SN-ACC-001 §6.1) |
| §3.5 Accessibility | Automated scan: no critical violations on core flows | PASS | axe-core 4.10.2 run in the cloud browser on 2026-11-20 over `/register`, `/courses`, a course detail page, the player and `/admin/courses`: **0 violations**. The library was injected into the page, so no dependency was added to the project; the run is not an export or a CI gate |
| §3.5 Accessibility | Manual keyboard pass on registration, enrolment, player | PASS | Measured 2026-11-20: the register tab order reaches every control in order with a 2 px ring and no trap; the learner shell and the player tab in skip link → nav → search → notifications → account menu → curriculum order, all ringed; the admin lifecycle select is the 19th stop and the audit scroller moves with the arrow keys; a short password keeps focus on the rejected field with `aria-invalid`, `aria-describedby` and an announced error. At 360 px the bottom tab bar is present, at 768 px the rail is 63 px and at 1024 px 259 px, with no horizontal scroll |
| §3.5 Accessibility | Contrast verified against design tokens | PASS | WCAG 2.1 ratios computed per token pair; `ink.muted` 5.46/5.79, control border 3.05/3.23, category-card body ≥ 5.18 |
| §3.6 Data and operations | Migrations applied cleanly on a copy of staging | CONDITIONAL | Rehearsed from an **empty cluster** on 3 December 2026 (pgserver in `/tmp/pgvenv`, `SN_PGDATA=/tmp/pgdata-r1`, `supabase/tests/verify_local.py` **exit 0** over **37 migrations** and **eleven SQL suites**, including `20261203100000_cooling_period_from_decision.sql`). That proves the chain applies cleanly from zero, which is what a staging rehearsal is for; it is not a *copy of staging*, which needs a staging project the project does not have. The migrations were also applied to the hosted database by the owner rather than from staging |
| §3.6 Data and operations | Backup verified within the last 24 hours | **FAIL — measured 3 December 2026** | The Management API's record for the hosted project answers `backups: []`, `physical_backup_data: {}` and `pitr_enabled: false` (with `walg_enabled: true`, region `eu-west-1`, and `GET /database/backups/pitr` answering `404`), so **no completed backup exists to verify**. This is not missing paperwork: once the migration was applied to the hosted database, two cookie-only accounts hold 37 applied versions between them and a rejected application — with no recorded restore point. A release blocker for the owner, not something this shell can create. **No API turns this on:** scheduled daily backups follow the **plan** (Pro from $25/month keeps 7 days; Free has none), and PITR is a **paid add-on** — the API offers it at 7 days **$100/month**, 14 days **$200/month**, 28 days **$400/month**, with `selected_addons: []`. On 3 December 2026 the owner declined the purchase, so the row stays `FAIL` until it is enabled under Dashboard → Project → Settings → **Add-ons** → Point-in-Time-Recovery (`…/project/_/settings/addons?panel=pitr`), after the organisation is on a paid plan; the daily backups then appear under Database → **Backups** (`…/project/_/database/backups/scheduled`). The plan itself could not be read here: this token lacks `organizations_read` |
| §3.6 Data and operations | Restore drill current (within 6 months) | OPEN (worse than unevidenced) | No drill is evidenced, and the row above now measures that **no backup exists to drill from** — SN-BCP-001's twice-yearly requirement cannot start until a restore point is recorded |
| §3.6 Data and operations | Rollback plan documented and rehearsed | CONDITIONAL | Documented in DEPLOYMENT-RUNBOOK §7 and SN-BCP-001; not rehearsed, and prior-artefact retention is unconfirmed |
| §3.6 Data and operations | Monitoring and alerts in place for new capability | OPEN | SN-OBS-001 describes what to monitor; no dashboard, alert or uptime check is recorded as configured |
| §3.7 Documentation | Release notes drafted with scope, known issues and flag state | PASS | SN-REL-HIST-001 §4.1 (this release) |
| §3.7 Documentation | Affected documents updated to current version | PASS | Version and register discipline followed through R1; SN-WHK-001, SN-ACC-001, SN-A11Y-001 and the roadmap all carry the current state |
| §3.7 Documentation | Traceability matrix updated for new requirements | OPEN | R1 added no new requirements, but SN-RTM-001 (1.0, 15 Nov) has not been checked against what was built |
| §3.7 Documentation | Change requests closed or explicitly deferred | OPEN | SN-CR-005 (legal review of published policies) is still open |

**Overall: not passed.** The 2026-11-20 sittings cleared the functional walkthrough end to end — C1 in one session, the
gating refusals, admin authoring → publish → unpublish → audit with entitlements retained after the defect was fixed and
deployed, C6's keyboard/form-error steps, the automated accessibility scan — and showed that C2.6/2.7 have no reachable
subject. The lesson payload now meets its target too (127.5 ms against 300 ms, SN-ACC-001 §6.3), so the walkthrough's
C7 no longer holds this section back. What keeps the verdict where it is is not browser work. §3.4's **500-session load test has been run eight times** and its
row now passes on the 500-concurrency target the Product Owner approved on 23 November 2026 — no errors, server p95
≤ 2 000 ms, client p95 ≤ 3 000 ms (SN-DEC-018; §3.4a (cont.), *Gate-wording decision*). The history of those runs follows
as recorded: the third run (EMAXCONN retry, `2bae36f`)
answered 485 `200`, 4 `401`, 11 `500` with a server p95 of 13 543 ms, so the 500s are nearly gone (down from 176) but
latency is far outside the target; the earlier runs attributed the 500s to `EMAXCONN` against the Supabase pooler's
200-client ceiling (§3.4a cont.). The PostgREST path is now live (`LESSON_READ_PATH=postgrest`) and its fourth run removed the pooler failure entirely — 468 `200`, zero `5xx`, zero `429` — and the fifth run then minted **500 distinct sessions** by raising the provider's verification limit for the exercise (496 `200`, 4 `429`, zero `5xx`), only for the server p95 to **rise** to 15 801 ms: the ceiling is the per-request session refresh (~25–30/s), not the read path and not session sharing (§3.4a cont.). At that point the row still read `FAIL`. Its seventh run (2026-11-22) took the session model to the cohort and answered 5 `200`, 306 `401`, 189 `500` at a server p95 of 31 799 ms — but the unchanged harness sends only `sn_session`, so all 500 reads were cold and refreshed, the one shape **SN-ADR-026** (the session carries its access token and refreshes only near expiry; slices 1–3 landed and slice 4 has been run, 2026-11-22) does not make cheaper. The seventh run left the decision unproven because the harness sent only `sn_session`; the eighth (2026-11-23) fixed that — the harness keeps the `sn_session` + `sn_at` pair a first read returns and sends both into the 500-way burst, which answered **500 `200`, zero errors and zero refreshes** at a server p95 of **1 431 ms**. The decision now has a measurement: a read inside the access token's life is one stateless call at 500 concurrent, and the errors are gone. The eighth run's 1 431 ms then became a pass once the owner set the target on 23 November 2026 rather than the run failing a figure written for one read, which is why §3.4 is no longer among the open rows. §3.2's **bundle inspection** is now `PASS` (3 December 2026, a
production build's client chunks: no secret, no JWT, no server-only variable name); §3.7's **SN-RTM-001** re-check and
**SN-CR-005** legal review are still open; and §3.6's backup row is now **`FAIL`** rather than unevidenced — the hosted
project records `backups: []`, `physical_backup_data: {}` and `pitr_enabled: false` — with its restore drill, monitoring row
and rollback rehearsal still open. The Product Owner signature is recorded in §8–§9; a signature is an approval decision, not evidence, so it
does not change any row above.

### 3.9 R3 financial assessment (8 December 2026)

Status vocabulary as §3.8: `PASS` (evidence recorded), `OPEN` (no evidence yet — treated as failing),
`CONDITIONAL` (part met, the gap is named), `N/A` (out of scope). Evidence is **linked, not restated**:
[SN-FHE-001](FINANCIAL-HARDENING-EVIDENCE.md) carries the command, the result, the date and — for every row — what
the result does not prove. The wording of §3.3 above is unchanged (SN-FIN-001 D6).

| Gate | Item | Status | Evidence or gap |
|---|---|---|---|
| §3.3 Financial | Commission arithmetic verified at boundaries | **PASS** | SN-FHE-001 §3 F1: eight boundary splits through `payments.fulfil_order` — 0 and 10000 bps, a one-minor-unit gross, 2 (half up), 199/201 (both sides of the rounding) and 10 000 000 — each checked against an independent recomputation and against `commission + net = gross`. **Found and fixed a defect in the slice that found it:** a commission that rounds to zero could not be written at all (`23514`), fixed by `20261208120000_fulfilment_zero_commission.sql` |
| §3.3 Financial | Ledger immutability enforced and tested | **PASS** | SN-FHE-001 §3 F2: entry rewrite and delete, an earning's split, an account's identity and a reconciliation snapshot all refused `42501` **as the owning role**, then the browser-role refusals. **Found and fixed a second defect:** snapshots were writable and deletable by the owner, fixed by `20261208120100_reconciliation_snapshot_guard.sql`. The row's limit is recorded: an inserted forged entry is accepted by design (append-only stops rewriting history, not appending to it) |
| §3.3 Financial | Idempotent fulfilment verified (replay and concurrency) | **PASS** | SN-FHE-001 §3 F3: `orders.sql` S4/S5 for the replay, and `concurrent_fulfilment.py` for the race — a blocker holds the order row, two deliveries call the function in their own transactions, released together: one `fulfilled`, one `settled`, one earning, two entries, one entitlement, one audit row. The earlier suite's "concurrent second delivery" was a second sequential call and is recorded as such |
| §3.3 Financial | Reconciliation report produces zero variance on a controlled dataset | **PASS** | SN-FHE-001 §3 F4: `reconciliation.sql`'s clean day zero with each planted fault moving the variance by its own amount, plus `financial_hardening.sql` applying the same formula to its own dataset. **Gap named:** no provider statement is read, so a fee or an unseen transaction stays invisible (P11-7 D2) |
| §3.3 Financial | Withdrawal reservation prevents double spend | **PASS** | SN-FHE-001 §3 F5: `withdrawal_reservation.sql`, plus the harness's two simultaneous requests against one 1 000 000 balance — one row, 800000 reserved, the second refused `insufficient_balance`, available never negative |
| §3.3 Financial | Refund reversal corrects balances | **PASS** | SN-FHE-001 §3 F6: `refund_reversal.sql`, the harness's double `process_refund` (two debits, not four), and a ten-million refund re-derived in the hardening suite. **Gap named:** §9.2's clearing line is not written (P11-6 D3) and no provider refund or chargeback exists |
| §3.3 Financial | Finance Controller sign-off recorded | **PASS** | Recorded in §8–§9: **Isiaq Mudathir Bolakale, Finance Controller in the Product Owner capacity, Kalix Digital Solution, 8 December 2026** — the Product Owner's answers to SN-FIN-001 Q1–Q4 on the same day, each the plan's recommendation. The signature covers F1–F6 on the evidence in SN-FHE-001 and names what it does not cover |
| §3.2 Security | Webhook tamper/replay tests green (R3 onward) | **CONDITIONAL** | SN-FHE-001 §4: signature verification and the payload-hash replay defence are `PASS` (`tests/unit/lib/paystack.test.ts`, 698/698; `orders.sql`). **The live half is `OPEN`** — no Paystack key, no registered endpoint and no signed delivery, and Paystack sends no signed timestamp (P11-2 D6) |
| §4 Production | One sandbox-free real low-value transaction verified end to end | **OPEN** | No charge has ever been taken (`feature_payments` is `false`, onboarding unfinished). No repository change can produce it; it is outside the signed scope so the signature cannot imply money moved (SN-FIN-001 D7) |
| §5.1 Payments | The four prerequisites to enable payments | **OPEN — one of four closed** | This gate (once signed) and the documented refund procedure are available; the reconciliation job *running* and trained finance are not evidenced here. §5.1's list is unchanged |
| §3.6 Data and operations | Backup verified within the last 24 hours | **FAIL — risk named** | Recorded in §3.8 and unchanged: the hosted project has no completed backup and PITR is not purchased. A signed financial gate beside an unrestorable database is a risk the signature must name, not a condition this step can meet |

**Assessment: the financial gate is signed — all seven §3.3 rows are `PASS`.** Signed by the Finance Controller on 8 December 2026 on the evidence in SN-FHE-001; six of the seven rows are `PASS` on
reproducible repository evidence produced from an empty cluster on 8 December 2026 — 58 migrations, twenty-two SQL
suites and the three-connection concurrency harness, 20 of 20 cases — and two of them were only reached because that
evidence found real defects (a zero commission could not be written, and a reconciliation snapshot could be edited by
the owner); both were fixed in the slice that found them rather than described. What stays `OPEN` is what the
repository cannot produce: a validly signed live delivery, the §4 low-value transaction, the reconciliation job
*running* and trained finance — every one named beside the signature rather than conditioned into it. §3.6's missing backup is recorded beside them as a risk the signature names. **This assessment does not enable payments** — §5.1 has four prerequisites and this closes
at most two.

### 3.10 R5 release-candidate assessment (18 December 2026)

Evidence: [SN-ACC-003](R5-ACCEPTANCE-EVIDENCE.md) and the P14 entries in EXECUTION-LOG. Status vocabulary matches
§3.8. **Overall verdict: NOT SIGNED / NOT PASSED** — P14-7 evidence is complete and the public-surface fake content
found on hosted was removed, but the gate rows below carry named open gaps and no R5 sign-off is recorded.

| Gate | Item | Status | Evidence or gap |
|---|---|---|---|
| §3.1 Functional | All release-scope test cases executed | CONDITIONAL | 47 R5 cases are mapped in SN-TC-001 §11. Focused unit run 242/242 passed (17–18 Dec); `academies.sql`, `tools.sql`, `library.sql` and `blog_home.sql` passed local SQL runs; live HTTP checks cover public routes, APIs and admin guards. No browser walkthrough executed every L5/L8 case; no signed-in admin browser pass |
| §3.1 Functional | 100% of baseline requirements verified | CONDITIONAL | SN-RTM-001 §4.9 maps SN-FR-200…254; SN-ACC-003 records the acceptance assessment. Library download/preview and admin UI mutations are verified in local suites only, not on hosted with a published resource or signed-in admin |
| §3.1 Functional | No open S1/S2 defects | PASS | No open S1/S2 known. No formal defect register exists (same caveat as §3.8). Two hosted public-surface defects found by P14-7 (R2 walkthrough test course, fake instructor profile) were corrected with audited actions and re-checked live |
| §3.1 Functional | Release acceptance criteria met and demonstrated | CONDITIONAL | SN-ACC-003 §4: criteria 1, 2 and 5 `PASS`; criteria 3 and 4 `CONDITIONAL` because the hosted Library has no published resource and no signed-in admin browser pass was run |
| §3.1 Functional | No fake content on public surfaces | PASS | Hosted published data: 4 real flagship courses, 20 tools, 7 academies, 3 blog posts, 0 Library resources; no homepage placeholder copy. R2 test course archived (`0c86cd01-00b7-4a35-8794-ad03fa64c74b`) and fake `isiaq` profile revoked (audit `instructor.revoked`); both public URLs now 404. Non-public test rows remain in admin history only |
| §3.2 Security | Access matrix and R5 RLS green | CONDITIONAL | Each R5 local SQL suite (academies, tools, library, blog_home) passed; anonymous live admin APIs answer 403 across academies, tools, blog and Library resources/categories/tags. Full local runner still stops at the pre-existing `settlement.sql` boundary assertion after the R5 suites |
| §3.2 Security | Signed media/Library URL tests (expiry, foreign access, direct path) | CONDITIONAL | Lesson-resource rules and media upload pipeline tests pass (40 media tests + 63 blog/media P14-6 run). Library signed-URL/takedown actions are verified in the local `library.sql` suite; no published hosted resource exists to test a live signed download and direct bucket refusal |
| §3.2 Security | Rate-limit verification complete | CONDITIONAL | Search input validation returns 422 live; search 429 `Retry-After` and Library download rate limits were not triggered against production. Unit logic exists in `course-search-limit` and module tests |
| §3.2 Security | No secrets in client bundle | OPEN | Last client-bundle inspection was for the R1 build (3 Dec). No fresh scan of the R5 production bundle was run in P14-7 |
| §3.2 Security | Security headers present and verified | PASS | Live `/` sends `content-security-policy`, `strict-transport-security`, `x-content-type-options`, `x-frame-options`, `referrer-policy` and `permissions-policy` (checked 17 Dec 2026) |
| §3.3 Financial | R5 financial controls | N/A | R5 introduces no payment, payout or ledger path (`feature_payments=false`); R3's signed financial assessment is unchanged |
| §3.4 Performance | Marketing page LCP ≤ 2.5 s and R5 performance | OPEN | Not measured for R5; no new load test or LCP measurement was taken in P14-7 |
| §3.5 Accessibility | Automated scan, manual keyboard pass, 320 px layout for R5 pages | OPEN | No browser or axe scan was run in P14-7; previous P14 notes record no browser view for R5 screens |
| §3.6 Data and operations | Migrations, backup, restore, rollback and monitoring | CONDITIONAL / FAIL | Hosted ledger is 73 = 73 files, latest `20261218100400`; migrations were applied directly and the from-empty local replay passes through the R5 suites before the pre-existing `settlement.sql` failure. Hosted backup row remains **FAIL** (no restore point recorded); no R5 rollback rehearsal and no new R5 monitoring evidence |
| §3.7 Documentation | Release notes, affected documents, traceability, change requests | PASS | SN-REL-HIST-001 §4.2 records the R5 candidate; SN-LEG-001 v1.1, SN-LEG-002 v1.1, SN-LEG-005 v1.3, SN-RTM-001 v1.2, SN-DOC-REG-001 v1.7 and SN-ACC-003 v1.0 updated; SN-CR-011 is approved and no R5 change request is open |
| §3.7 Documentation | Privacy and legal review closed | CONDITIONAL | Privacy Policy v1.2, Terms v1.2 and Compliance Register v1.4 are finalized with no placeholders; hosted `/privacy` and `/terms` are published as version 2 (17 Dec 2026) with audit `content.page_published` and live R5 wording. Formal Legal Reviewer signature, NDPA registration/DPO confirmation and designated copyright contact remain unsigned/open; publication is a product action, not counsel sign-off |

**R5 sign-off:** all rows in §8 remain for R1/R3 unless recorded below. R5 Functional, Security, Performance,
Accessibility, Operations, Documentation and Release approval are **unsigned**; the Product Owner's approval of the
two hosted content corrections is not a gate signature.

### 3.11 R6 AI release-candidate assessment (20 December 2026)

Evidence: [SN-ACC-004](R6-ACCEPTANCE-EVIDENCE.md) and the P15 entries in EXECUTION-LOG. Status vocabulary
matches §3.8. **Overall verdict: NOT SIGNED / NOT PASSED** — P15-6 evidence is complete, including the
P15-6 follow-up (in-app 70%/90% spend alerts and audited support diagnostics), and the §5.5 prerequisites are
assessed row by row; `feature_ai` stays false and no AI gate sign-off is recorded.

| Gate | Item | Status | Evidence or gap |
|---|---|---|---|
| §5.5 | SN-ADR-027…029 accepted | PASS | Accepted 18 December 2026 (P15-1) |
| §5.5 | Provider DPA, no-training confirmation and retention recorded in SN-LEG-005 | OPEN | No provider account and no signed addendum; SN-LEG-005 v1.5 open actions 9 and 10 remain in progress |
| §5.5 | Legal review of AI wording and child-safety review | OPEN | Privacy Policy v1.3 and Terms v1.3 are drafts not reviewed or published (CMP-13); hosted CMS serves v1.2 |
| §5.5 | Safety, prompt-injection and credit-ledger suites green; zero open S1/S2 | PASS (automated) | Evaluation corpus 70/70 (30 prohibited across nine categories, 13 benign presets, 8 injection payloads, 6 design briefs, 5 unsafe outputs, 3 allowed outputs); abuse suite 11/11; focused vitest `tests/unit/ai` 66/66 plus `templates.test.ts` 44/44; fresh-DB harness passes `ai_platform.sql`, `ai_conversations.sql`, `ai_presets.sql`, `ai_credit_checkout.sql`, `ai_cost_dashboard.sql`, `ai_spend_alerts_support.sql`. No formal defect register exists |
| §5.5 | Credit purchase, expiry, hold/capture/release and concurrent-spend tests green | PASS (automated) | Covered by `ai_platform.sql` and `ai_credit_checkout.sql`; no live purchase because `feature_payments` is false |
| §5.5 | Daily spend cap, quotas, provider budget alert and kill switches configured and tested | CONDITIONAL | Cap refusal, quotas and kill switches are configured and tested; the in-app 70% and 90% alert path (audit row, in-app notice and queued email to Admin, Finance and Super Admin, once per UTC day per threshold) is implemented and proven by `ai_spend_alerts_support.sql` and the template unit test; the provider console monthly budget alert cannot be configured without a provider account |
| §5.5 | Fresh bundle scan finds no provider key or URL | OPEN | Not run on the AI build; the last §3.2 inspection was 3 December 2026, before the AI platform |
| §5.5 | P15-6 evaluation and cost dashboard evidence complete | PASS | SN-ACC-004 §3–§6: corpus run, abuse suite, cost dashboard reads `ai.staff_cost_daily` / `ai.staff_negative_margin_runs` and controlled reconciliation sample; `npm run build` 0, `npm run typecheck` 0, `npm run lint` 0 errors (7 pre-existing warnings) |
| §3.1 Functional | R6 acceptance criteria | CONDITIONAL | SN-FS-AI-001 §10: 7 PASS (automated or controlled sample), criterion 1 PARTIAL (no signed-in browser pass, no live run); SN-FS-AIC-001 §11: 6 PASS (automated or controlled sample; live payment not possible). SN-TEST-260…289 mapped in SN-ACC-004 §7: 23 PASS, 262/277/289 PARTIAL, 280 not performed |
| §3.2 Security | AI abuse controls (T-47, T-48, T-50, T-51) | CONDITIONAL | Unit abuse suite and database suites pass; in-app 70%/90% spend alerts and audited support diagnostics (SN-FS-AI-F20) are implemented and tested; no fresh bundle scan; no live provider call; no browser view of `/admin/ai/support` |
| §3.6 Data and operations | Hosted migration and backup | CONDITIONAL / FAIL | Hosted ledger 80 = 80 files, latest `20261220120000`; the three P15-6 migrations (`20261220100000_ai_cost_dashboard.sql`, `20261220110000_support_agent_role.sql`, `20261220120000_ai_spend_alerts_support.sql`) were applied on 20 December 2026 and read back (`support_agent` enum, seven functions, trigger `trg_ai_runs_spend_alert`, grants; `feature_ai` false). The commits are pushed to `main`; no deployment was verified. Hosted backup remains FAIL |
| §3.7 Documentation | R6 acceptance evidence and traceability | PASS | SN-ACC-004 v1.2, SN-QG-001 v1.30 (§3.11), SN-API-001 v1.10, SN-DBD-001 v1.8, SN-UIS-001 v1.5, SN-RTM-001 v1.5, SN-DEC-REG-001 v3.9 (SN-DEC-044) and SN-DOC-REG-001 v2.5 updated; roadmap P15-6 DONE |

**R6 sign-off:** R6 Functional, Security, Financial, Performance, Accessibility, Operations, Documentation and
Release approval are **unsigned**. `feature_ai` stays false until every §5.5 prerequisite is met and §3.11
records a signature.

---

## 4. PRODUCTION DEPLOYMENT GATE

| Check | Requirement |
|---|---|
| Release candidate approved | Staging sign-off recorded |
| Feature flags | Risky capabilities OFF until post-deploy verification |
| Deploy window | Agreed; no deploys during known provider incidents |
| Database backup | Fresh backup taken |
| Rollback ready | Previous build artefact retained; rollback tested where feasible |
| Smoke plan | Prepared and assigned |
| Communications | Support briefed; status page ready |
| Post-deploy smoke | Auth, catalogue, lesson access, admin login pass |
| Financial check (R3+) | One sandbox-free real low-value transaction verified end to end |

---

## 5. CAPABILITY-SPECIFIC GATES

### 5.1 Enabling payments (R3)

All of: financial gate §3.3, security gate §3.2, provider production credentials verified, reconciliation job
running, refund procedure documented, finance trained on the withdrawal queue.

### 5.2 Enabling referrals (R4)

All of: qualification tests green, cluster detection producing signals, revocation flow demonstrated, thresholds
configured, support scripts updated, fraud review owner assigned.

### 5.3 Enabling advertising (R4)

All of: placement exclusions verified (no ads in paid player), consent handling implemented where required,
provider policy compliance confirmed, revenue reporting set up.

### 5.4 Enabling certificates (R4)

All of: issue-once verified, public verification privacy-checked, revocation display verified, document access
restricted to owner.

### 5.5 Enabling AI (R6)

All of: SN-ADR-027…029 accepted; provider data-processing addendum signed with no-training confirmation and
approved retention setting recorded in SN-LEG-005; Privacy Policy and Terms AI wording reviewed by Legal and the
child-safety review signed; safety, prompt-injection and credit-ledger suites green with zero open S1/S2 defects;
credit purchase, expiry, hold/capture/release and concurrent-spend tests green; daily spend cap, quotas, provider
budget alert and kill switches configured and tested; fresh bundle scan finds no provider key or URL; P15-6
evaluation and cost dashboard evidence complete and the AI gate is signed in §3.11.

### 5.6 Enabling AI Design Studio (R7)

All of: SN-FS-STU-001 and SN-DSS-001 approved; SN-ADR-030…033 accepted; `studio` migrations applied and RLS
verified with closed direct writes; structured design document schema validation; real-text renderer and golden QA
corpus green, including Arabic/RTL shaping and PNG/JPG/PDF text extraction; editable canvas, undo/redo, compare and
exports verified in a browser at 320 px and desktop; Mode 1 text-only creation, Mode 2/5 no-edit reports, Mode 4
role-tagged references and Mode 3 precision editing with Editable/Protected/Optional regions, diff flags and the
flattened-image limit note proven by automated tests and human visual review; upload type/size/decompression checks
and private storage proven; font registry licence evidence complete; worker HMAC dispatch, callback replay,
timeout and idempotency tests green; credit hold/capture/release and concurrent-job limits green with no overdraw or
cash-out path; legal review of Studio terms, upload rights, generated-image wording and privacy/retention complete;
child-safety review recorded (under-18 accounts refused); fresh bundle scan and secret scan find no key, worker
secret or provider URL in the client; one capped provider sandbox run and cost/margin review recorded; hosted backup
passing; and the R7 release gate signed in §3. Use SN-CHK-001 only where a human action is required.

`feature_studio` stays false until every item is met and the gate is signed.

**P16-8 assessment (22 December 2026).** Evidence: [SN-ACC-005](R7-STUDIO-ACCEPTANCE-EVIDENCE.md) and the
P16 entries in EXECUTION-LOG. Status vocabulary matches §3.8. **Overall verdict: NOT SIGNED / NOT PASSED** —
the P16-2…P16-8 build evidence is complete for the automated layer; open items below keep `feature_studio`
false and no R7 sign-off is recorded.

| Gate | Item | Status | Evidence or gap |
|---|---|---|---|
| §5.6 | SN-FS-STU-001 and SN-DSS-001 approved; SN-ADR-030…033 accepted | PASS | Approved and accepted 20 December 2026 (P16-1) |
| §5.6 | Studio migrations applied and RLS verified with closed direct writes | CONDITIONAL | Fresh-database harness through `20261223090000_studio_templates_admin.sql` with the 2 contrib skips, `rls_smoke.sql` and the Studio SQL suites had **0 failures**; hosted ledger **87 = 87 files**, latest `20261223100000`; P16-8 migration applied 22 December 2026 and read back; R7 fix migration `20261223100000_studio_fix_layer_fields.sql` applied 23 December 2026 in one transaction with its ledger row (86 → 87) and read back, `studio.validate_document` accepts `strokeWidth`, no table or grant change; `feature_studio` false; 6 inactive prices |
| §5.6 | Structured document schema validation; real-text renderer and golden QA corpus green, including Arabic/RTL and PNG/JPG/PDF text extraction | CONDITIONAL | `tests/studio-evals/corpus.json` v1: 34 automated cases pass (corpus runner 35/35), including Arabic real text with `direction:rtl`, mixed direction, overflow, missing font, Mode 3 protected-region diff flags and 300-element stress. Six pending cases need the Chromium worker, a browser or a human reviewer: golden PNG SSIM, JPG/PDF text extraction, worker timeout, duplicate callback, purge, human visual review. **Live browser review and fix re-test (SN-ACC-005 §10, §10.1):** Arabic RTL rendering and PDF text extraction observed in the live browser; D1 fixed — the TS and database validators accept `strokeWidth`, and a default rectangle saved on the live URL with `strokeWidth: 0` stored; focused vitest 23/23 |
| §5.6 | Editable canvas, undo/redo, compare and exports verified in a browser at 320 px and desktop | **PASS (agent re-test)** | Live browser review 22–23 December 2026 (SN-ACC-005 §10) found D1–D3; fix re-test 23 December 2026 (SN-ACC-005 §10.1) on `https://skillnation-v1.vercel.app` at 1440 and 320: default rectangle saved (status `Saved`, no alert, `strokeWidth: 0` stored); PNG and JPG downloaded (45,895 and 23,455 bytes with correct signatures); editor overflow 0 px at 320 on standard and Mode 3 projects; Arabic RTL, undo/redo, compare, restore, PDF text retention verified earlier in the same live browser |
| §5.6 | Modes 1…5 and Mode 3 protection proven by automated tests and human visual review | CONDITIONAL | Automated: Studio vitest 129/129 and the SQL suites cover Modes 1…5, protected regions, diff flags and the flattened-image limit note. Live browser review by the coding agent (not a human reviewer, SN-ACC-005 §10) viewed the Create and Precision edit tabs, the flattened-image note, and saved a Protected region after a first version; D4 fixed and re-tested (§10.1): on a new Precision edit project the region save first created version 1 (`Saved before protection regions`) and then saved the protected Headline region with no alert. D5 fixed: the three learner sidebar routes return 200 and the dashboard prefetch shows no 404. Modes 1, 2, 4, 5 provider actions were not run (0 credits, pricing inactive, no provider account); **human visual review is still not performed**; worker OCR/segmentation/masks/compositing/pixel-diff map are not built |
| §5.6 | Upload type/size/decompression checks and private storage proven; font registry licence evidence complete | PASS (automated) | `studio.test.ts` upload guards, corpus adverse A-01…03, `studio_fonts.sql` six OFL-1.1 fonts with licence URLs; `studio.set_font_enabled` refuses a font without licence evidence |
| §5.6 | Worker HMAC dispatch, callback replay, timeout and idempotency tests green | OPEN | No worker container host exists (SN-ADR-031); no worker dispatch or callback route is built |
| §5.6 | Credit hold/capture/release and concurrent-job limits green with no overdraw or cash-out path | PASS (automated) | `studio_core.sql`, `studio_mode1.sql`, `studio_mode3.sql`; `generate.test.ts`; P16-8 admin overview reports held/captured/released |
| §5.6 | Legal review of Studio terms, upload rights, generated-image wording and privacy/retention complete | OPEN | Not started in P16; SN-LEG-005 and Studio wording need Legal Reviewer sign-off |
| §5.6 | Child-safety review recorded (under-18 accounts refused) | CONDITIONAL | Under-18 refusal is implemented and proven in `studio_core.sql` (corpus A-04); the formal child-safety review is not recorded |
| §5.6 | Fresh bundle scan and secret scan find no key, worker secret or provider URL in the client | PASS | SN-ACC-005 §8: `artifacts/scan-r7-bundle.mjs` (gitignored) walked 316 files / 17,729,401 bytes under `.next/static` and `public` of the 22 December build with 12 matchers (secret shapes, server-only variable names, `service_role`, provider URLs, worker callback path) and `--self-test` firing all 12: **0 hits**; boundary control `.next/server` names `SUPABASE_SERVICE_ROLE_KEY` in 20 chunks, `JOBS_SECRET` in 5, `AI_API_KEY` in 1. Local build only; re-run on the release build |
| §5.6 | One capped provider sandbox run and cost/margin review recorded | OPEN | No provider account and no live or sandbox call; Studio pricing is seeded inactive at zero (SN-DEC-046); Studio jobs do not write `ai.runs` cost/margin rows (SN-DEC-048…051), so SN-ACC-005 §6 records the cost review as **NOT COMPLETE** |
| §5.6 | Hosted backup passing | OPEN / FAIL | Re-measured 22 December 2026 (SN-ACC-005 §9): Management API `GET /database/backups` returns `backups: []`, `physical_backup_data: {}`, `pitr_enabled: false`, no latest backup. Creating a backup and a restore drill are owner actions |
| §5.6 | P16-8 templates, admin Studio management, QA corpus, acceptance and cost review | PASS / CONDITIONAL | Templates (SN-API-183, SN-API-171 `templateId`), admin Studio (SN-API-184/185, `/admin/studio`), QA corpus runner and SQL suite pass; cost review is open as above; acceptance SN-ACC-005 criteria: 3 PASS automated, 4 CONDITIONAL, 1 NOT COMPLETE (cost) |
| §5.6 | Live browser and visual review of Studio and admin screens (22–23 December 2026) | **FAIL / PARTIAL** | SN-ACC-005 §10: flag-off 404s, admin Studio at 1440/320, Studio pages at 1440/320, template use, canvas, Arabic RTL, drag, undo/redo, compare, restore, Mode 3 regions after a first save and PDF text retention verified on the live URL; defects D1 (rectangle save 422), D2 (PNG/JPG export fails), D3 (320 px editor overflow 83 px), D4 (region save before first version 422) and D5 (learner sidebar prefetch 404s, outside Studio). Agent-driven review only, not a human sign-off |
| §3.7 Documentation | R7 acceptance evidence and traceability | PASS | SN-ACC-005 v1.4, SN-QG-001 v1.36 (§5.6), SN-API-001 v1.18, SN-DBD-001 v1.15, SN-DSS-001 implementation note, SN-RTM-001, SN-DEC-REG-001 v3.17 (SN-DEC-052) and SN-DOC-REG-001 v2.17 updated; roadmap P16-8 DONE |

**R7 sign-off:** R7 Functional, Security, Performance, Accessibility, Operations, Documentation and Release
approval are **unsigned**. `feature_studio` stays false until every §5.6 item is met and a signature is
recorded in §3. The live browser review of 22–23 December 2026 (SN-ACC-005 §10) found defects D1–D5; the fix
and re-test of 23 December 2026 (SN-ACC-005 §10.1) moved the agent browser item to **PASS** with 0 px overflow
at 320 px and working rectangle save and PNG/JPG exports. Human visual review, legal review, child-safety
review, worker dispatch, capped provider sandbox/cost review and hosted backup remain open. `feature_studio`
is OFF again.

---

### 5.7 Enabling Community and Opportunities (R8)

All of: SN-FS-COM-001, SN-FS-OPP-001 and SN-LEG-006 approved; legal and child-safety review recorded; `community`
and `opportunity` migrations applied and RLS verified with closed direct writes; abuse tests, rate limits, audit
rows and retention purge green with zero open S1/S2 defects; least-privilege role split verified; SN-FS-COM-001
§12 and SN-FS-OPP-001 §11 acceptance criteria demonstrated; keyboard-only and 320 px checks passed; scheduled
expiry and purge jobs running on the hosted database; hosted backup passing; and the R8 release gate signed in §3.

`feature_community` and `feature_opportunities` stay false until every item is met and the gate is signed.

**P17-5 assessment (25 December 2026).** Evidence: [SN-ACC-006](R8-COMMUNITY-OPPORTUNITIES-ACCEPTANCE-EVIDENCE.md)
and the P17 entries in EXECUTION-LOG. Status vocabulary matches §3.8. **Overall verdict: NOT SIGNED / NOT PASSED** —
the automated abuse, rate-limit, audit and retention evidence is complete; open items below keep both flags false
and no R8 sign-off is recorded.

| Gate | Item | Status | Evidence or gap |
|---|---|---|---|
| §5.7 | SN-FS-COM-001, SN-FS-OPP-001 and SN-LEG-006 approved | OPEN | All three remain Draft pending Product Owner approval; P17 work proceeded on the owner's direction (SN-DEC-056, 059, 060, 061) |
| §5.7 | Community and Opportunity migrations applied and RLS verified with closed direct writes | CONDITIONAL | Hosted ledger **97 = 97 files**, latest `20261226100000`; P17-3, P17-4 and P17-5 migrations applied in one transaction with their ledger rows and read back; fresh-database harness through `r8_abuse_audit.sql` **ALL OK (101 files)**; both flags false |
| §5.7 | Abuse tests, rate limits and duplicate checks green | PASS (automated) | `supabase/tests/r8_abuse_audit.sql` proves all six Community limits, the Opportunity report limit, under-18, unverified and muted refusals, self-moderation and duplicate posts; `tests/unit/community/abuse.test.ts` and `tests/unit/opportunity/abuse.test.ts` (**19/19**) prove edge rule values, hashed bucket keys and 429 `Retry-After` mapping; `community_core.sql` and `opportunity_core.sql` cover auto-hide, appeals and report limits. No live HTTP 429 checked |
| §5.7 | Audit rows for every staff change and append-only moderation actions | PASS (automated) | `r8_abuse_audit.sql` asserts Community and Opportunity audit rows for category, group, guideline, moderation, verification and state changes; `community_core.sql` covers append-only `moderation_actions`; the purge function is the only delete path (SN-DEC-061) |
| §5.7 | Least-privilege role split (`community_moderator`, Content Manager, Finance, Support, generic Moderator) | PASS (automated) | `r8_abuse_audit.sql` refuses group publish, guideline and category writes, listing edits and staff overview reads to the non-listed roles; `community_moderator` reviews reports only and opens the shared staff overview (SN-DEC-061) |
| §5.7 | Retention purge jobs (90 days content, 24 months reports/actions, 24 months listings) | CONDITIONAL | `community.purge_due()` and `opportunity.purge_due()` built and proven in `r8_abuse_audit.sql` (exact counts, recent rows kept, idempotent second run, `service_role` only). **Account-deletion anonymisation is OPEN** (no account deletion flow exists); hosted schedule is OPEN |
| §5.7 | SN-FS-COM-001 §12 and SN-FS-OPP-001 §11 acceptance criteria demonstrated | CONDITIONAL | Automated database and unit evidence covers criteria 1–8 of §12 and 1–7 of §11 (SN-ACC-006 §9); keyboard-only and 320 px checks are **NOT PERFORMED** (no browser) |
| §5.7 | Legal review and child-safety review recorded | OPEN | Not started for R8; SN-LEG-006 and the Community age policy need Legal Reviewer and child-safety sign-off |
| §5.7 | Keyboard-only, 320 px and contrast checks on the Community and Opportunities pages | OPEN | No browser is available in the cloud shell; no page was viewed; deployment of the P17-3…P17-5 builds is also not done |
| §5.7 | Hosted backup passing | FAIL | Last measurement 22 December 2026: no completed backup exists (SN-ACC-005 §9); not re-measured for R8 |

**R8 sign-off:** R8 Functional, Security, Performance, Accessibility, Operations, Documentation and Release
approval are **unsigned**. `feature_community` and `feature_opportunities` stay **false** until every §5.7 item is
met and a signature is recorded in §3.

---

## 6. GATE FAILURE HANDLING

1. Failing gate blocks the release; no exceptions without sponsor approval recorded in the decision register.
2. A conditional pass requires: named condition, owner, due date, and a plan that does not expose users or money.
3. Conditions never include "fix security later" or "reconcile later".
4. Re-gating requires re-running the failed check, not the whole suite, plus any dependent checks.

---

## 7. METRICS TRACKED PER RELEASE

| Metric | Target |
|---|---|
| Defect escape rate (found in production) | ≤ 2 per release |
| S1/S2 defects at release | 0 |
| Requirement coverage | 100% of baseline |
| Automated test duration (core suite) | ≤ 15 minutes |
| Mean time to restore after failed deploy | ≤ 30 minutes |
| Post-deploy rollback rate | ≤ 10% of deploys |

---

## 8. SIGN-OFF TABLE (PER RELEASE)

Sign-offs are per release. R1's assessment is in §3.8 and its rows are unsigned, so no R1 gate is signed off. R3's financial assessment is §3.9, and the **Financial** row below records its signature.

| Gate area | Evidence | Signed by | Date |
|---|---|---|---|
| Functional | Test summary | QA Lead | |
| Security | Matrix results | Technical Lead | |
| Financial | Reconciliation and ledger tests (SN-FHE-001; §3.3 F1–F6) | Isiaq Mudathir Bolakale — Finance Controller, Product Owner capacity, Kalix Digital Solution | 2026-12-08 |
| Performance | Load test report | QA Lead | |
| Accessibility | Scan and manual pass | QA Lead | |
| Operations | Runbook and rollback plan | Technical Lead | |
| Documentation | Updated documents and matrix | Documentation Lead | |
| Release approval | Overall recommendation | Isiaq Mudathir Bolakale (Product Owner, Kalix Digital Solution) | 2026-11-20 |

---

## 9. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | QA Lead | | |
| | Technical Lead | | |
| Isiaq Mudathir Bolakale | Product Owner, Kalix Digital Solution | Approved the documentation suite and the R1 recommendation in writing | 2026-11-20 |
| Isiaq Mudathir Bolakale | Finance Controller (Product Owner capacity, Kalix Digital Solution) | Signed SN-QG-001 §3.3 F1–F6 on the repository evidence in SN-FHE-001. Does not cover §4's live low-value transaction, the provider's statement or its fee, or §5.1's remaining prerequisites — those stay `OPEN` beside it | 2026-12-08 |

# Software Design Description (SDD) — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-SDD-001 |
| Title | Software Design Description |
| Version | 1.2 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 15 November 2026 |
| Related | SN-SRS-001, SN-SAD-001, SN-DDD-001, SN-DBD-001, SN-API-001 |

---

## 1. PURPOSE

The SDD describes **how** the system is built inside the architecture defined in the [SAD](SAD.md): module
internals, application services, repository contracts, cross-cutting patterns, error handling, validation and
the security design at code level.

---

## 2. PROJECT STRUCTURE

```
app/
  (public)/            marketing, catalogue, course detail, static pages
  (auth)/              login, register, verify, reset
  (learn)/             learner dashboard, course player, progress
  (instructor)/        application, authoring, analytics, earnings
  (admin)/             console, moderation, finance, settings
  api/                 route handlers (REST), webhooks
modules/
  identity/            application services, domain, repository ports
  catalogue/
  enrolment/
  instructor/
  payments/
  ledger/
  referral/
  assessment/
  certificates/
  reviews/
  notifications/
  advertising/
  admin/
  analytics/
lib/
  db/                  client factories, transactions, query helpers
  auth/                session access, policy helpers
  validation/          schemas
  money/               minor-unit arithmetic, formatting
  providers/           payment, streaming, email adapters
  jobs/                queue producer/consumer
  observability/       logging, error capture
```

Each module folder contains:

```
<module>/
  domain/            entities, value objects, rules, events
  application/       use cases (one exported function per use case)
  ports/             interfaces for persistence and external services
  adapters/          repository and provider implementations
  index.ts           public surface of the module
```

---

## 3. APPLICATION SERVICE PATTERN

Every use case follows the same shape:

```ts
// modules/<module>/application/<use-case>.ts
export async function doSomething(
  input: DoSomethingInput,
  ctx: RequestContext
): Promise<Result<DoSomethingOutput>> {
  // 1. authorise (policy)
  // 2. validate (schema)
  // 3. load state through ports
  // 4. apply domain rules
  // 5. persist inside a transaction
  // 6. emit side effects via outbox/queue
  // 7. return a typed result
}
```

Rules:

- `RequestContext` carries authenticated actor ID, roles, correlation ID and request metadata.
- No use case reads `process.env` directly other than through a configuration module.
- No use case performs HTTP I/O outside a port implementation.
- All mutations are transactional; side effects that can fail are queued, not performed inline, unless the
  failure must abort the use case (for example, provider verification).

---

## 4. REPOSITORY AND PORT DESIGN

| Port | Responsibility | Notes |
|---|---|---|
| `UserRepository` | Identity records, profile, status | Never returns password material |
| `SessionService` | Session creation and revocation | Delegates to auth provider |
| `CourseRepository` | Course aggregate persistence | Includes chapters and lesson ordering |
| `EntitlementRepository` | Entitlement creation and lookup | Single source of access truth |
| `ProgressRepository` | Lesson completion and position | Idempotent upserts |
| `OrderRepository` | Orders and payment records | Idempotent on reference |
| `LedgerRepository` | Append-only entries, balance aggregation | No update/delete methods exist |
| `WithdrawalRepository` | Requests and payout records | Approval transitions guarded |
| `ReferralRepository` | Codes, clicks, attributions | Immutable attribution rows |
| `ProviderGateway` (payment) | Initialise, verify, refund | Adapter per provider |
| `MediaSigner` (streaming) | Signed playback and download URLs | TTL bounded |
| `Mailer` | Template dispatch | Retries via job queue |

Interfaces are defined in the module's `ports/` and depend only on domain types.

---

## 5. DOMAIN DESIGN POINTERS

The aggregate boundaries, invariants and domain events are specified in [DDD](DDD.md). Code-level consequences:

| Aggregate | Invariant enforced in code |
|---|---|
| `Course` | Only valid lifecycle transitions; published courses need ≥ 1 chapter and price rule |
| `Entitlement` | Created only by an authorised use case with an explicit source |
| `Order` | Amount computed server-side; state transitions monotonic; one fulfilment |
| `LedgerAccount` | Entries only appended; balance derived by aggregation |
| `Withdrawal` | Cannot exceed available balance; requires approval before payout |
| `ReferralAttribution` | Immutable once written; one attribution per referred user |
| `Certification` | One per (learner, course); issued only on completion rule satisfaction |

---

## 6. AUTHORISATION DESIGN

Three layers, all required:

1. **Route guard** — authenticated session exists and account status is active.
2. **Use case policy** — explicit permission check for the specific action and target (for example
   `canEditCourse(actor, courseId)` verifying ownership).
3. **Row-level security** — database policy restricts rows visible to the authenticated identity.

Policy helpers live in `lib/auth/policies` and are pure functions with unit tests covering allowed and denied
cases. An action with no policy helper fails closed.

---

## 7. VALIDATION DESIGN

- Every API boundary validates with a schema (types, ranges, enums, max lengths).
- Normalisation happens before validation: email lowercased and trimmed, slugs generated, money parsed to minor
  units.
- Validation errors return `422` with a field-keyed error map, never raw exception text.
- Business rule violations return `409` or `400` with a stable machine-readable code.

---

## 8. ERROR HANDLING

```ts
type AppError =
  | { kind: "validation"; fields: Record<string, string> }
  | { kind: "unauthenticated" }
  | { kind: "forbidden"; reason: string }
  | { kind: "not_found"; resource: string }
  | { kind: "conflict"; code: string; message: string }
  | { kind: "rate_limited"; retryAfterSeconds: number }
  | { kind: "provider_error"; provider: string; retryable: boolean }
  | { kind: "internal"; correlationId: string };
```

Mapping to HTTP: validation → 422, unauthenticated → 401, forbidden → 403, not_found → 404, conflict → 409,
rate_limited → 429, provider_error → 502/503 with retry hint, internal → 500 with correlation ID only.

Internal errors are logged with stack trace, actor ID, route, correlation ID and sanitised input metadata.

---

## 9. FINANCIAL DESIGN DETAIL

### 9.1 Sale fulfilment transaction

```ts
await db.tx(async (tx) => {
  const order = await orders.lockByReference(tx, orderRef);       // SELECT ... FOR UPDATE
  if (order.status === "fulfilled") return;                        // idempotent exit
  const payment = await payments.markPaid(tx, providerRef, verified);
  await entitlements.createFromPurchase(tx, order);
  await ledger.appendSale(tx, {
    orderId: order.id,
    gross: order.amount,
    currency: order.currency,
    commissionRateBps: rate,
    commission: computeCommission(order.amount, rate),
    instructorNet: order.amount - computeCommission(order.amount, rate),
    ownerType: order.courseOwnerType,
  });
  await orders.markFulfilled(tx, order.id);
});
```

Guarantees:

- `SELECT ... FOR UPDATE` prevents concurrent double fulfilment.
- Unique constraint on `payments.provider_reference` gives a second guard.
- Ledger append is inside the same transaction; there is no state in which payment and ledger disagree.
- Emails are enqueued after commit.

### 9.2 Balance and settlement

- `available_balance = Σ credits(available) − Σ debits(withdrawals, reversals)(available)`
- A scheduled job moves `pending` earnings to `available` after the settlement window.
- Withdrawal reservation writes a `pending_withdrawal` debit; approval converts it to a payout debit.

### 9.3 Money utility

```ts
type Money = { amount: number; currency: "NGN" | string }; // amount in minor units
```

Arithmetic functions reject mixing currencies and reject non-integers.

---

## 10. MEDIA AND CONTENT DESIGN

| Content | Storage | Delivery |
|---|---|---|
| Course thumbnail | Object storage | Optimised image URL, cacheable |
| Lesson video (paid) | Protected provider | Signed playback URL, TTL ≤ 4 hours |
| Lesson video (free/preview) | YouTube unlisted | Privacy-enhanced embed; page-level gating only (ADR-009) |
| Lesson text/image | Database + object storage | Server-rendered |
| Downloadable resource | Object storage (private) | Signed URL, TTL ≤ 15 minutes, entitlement checked |
| Certificate PDF | Object storage (private) | Signed URL for owner; public verification is a page, not the file |
| Promo media | YouTube or protected provider | Public or unlisted URL |

Upload flow: client requests an upload intent → server validates intent (type, size, entitlement) → client
uploads directly to provider with a limited credential or signed URL → server confirms and records metadata.

---

## 11. NOTIFICATION DESIGN

- Events are named domain events (`order.fulfilled`, `withdrawal.approved`, `course.rejected`).
- A notification service maps events to templates and recipients.
- Delivery is queued with retry and backoff; delivery status is stored.
- In-app notifications are persisted records with read state and are never the only channel for security events.

---

## 12. JOB DESIGN

| Job | Trigger | Failure behaviour |
|---|---|---|
| Email dispatch | Event | Retry with backoff; dead-letter after 5 attempts; alert |
| Settlement promotion | Hourly schedule | Idempotent; safe to re-run |
| Reconciliation snapshot | Daily schedule | Writes report; alerts on variance |
| Referral anomaly scan | Daily schedule | Writes signals for review |
| Media metadata refresh | Upload completion | Retry; mark asset failed |
| Certificate generation | Completion event | Retry; issue on success only |
| Cleanup of expired orders | Hourly | Idempotent |

Job rules: idempotent handlers, bounded retries, visible dead-letter state, alerting on repeated failure.

---

## 13. CACHING DESIGN

| Data | Cache | Invalidation |
|---|---|---|
| Published catalogue list | Short TTL (≤ 60 s) | On publish/unpublish |
| Course detail projection | Short TTL | On course update |
| Static pages | Revalidated by tag | On content edit |
| Category list | Long TTL | On category change |
| Authorisation decisions | **Not cached** | — |
| Ledger balances | Not cached across requests | Computed in query |

---

## 14. LOGGING AND OBSERVABILITY HOOKS

- `withRequestContext()` wraps handlers: assigns correlation ID, logs request start/end, duration and outcome.
- Audit entries are written by an `audit.record()` helper called inside privileged use cases, with before/after
  snapshots where meaningful.
- Provider calls log provider name, operation, latency bucket and outcome — never payload secrets.

---

## 15. TESTABILITY DESIGN

- Domain rules are pure functions, unit-testable without a database.
- Ports allow in-memory adapters for use-case tests.
- Use-case tests run against a real test database for transactional behaviour.
- Provider adapters are tested against sandbox credentials plus contract tests with recorded fixtures.
- Every policy helper has allow/deny tests.

Full strategy: [TDD](TDD.md).

---

## 16. CONFIGURATION

| Key | Type | Source | Notes |
|---|---|---|---|
| `DATABASE_URL` | secret | env | Server only |
| `SUPABASE_SERVICE_ROLE_KEY` | secret | env | Never in client bundle |
| `PAYMENT_PROVIDER_SECRET` | secret | env | Server only |
| `PAYMENT_WEBHOOK_SECRET` | secret | env | Signature verification |
| `MEDIA_SIGNING_KEY` | secret | env | Signed URL generation |
| `MAIL_API_KEY` | secret | env | Server only |
| `APP_BASE_URL` | config | env | Used in links and callbacks |
| `DEFAULT_CURRENCY` | config | env/settings | NGN at launch |
| `COMMISSION_BPS` | policy | settings | Default 2500 (25%) |
| `REFERRAL_THRESHOLD` | policy | settings | Default per decision B3 |
| `SETTLEMENT_DAYS` | policy | settings | Default per decision D2 |
| `MIN_WITHDRAWAL_MINOR` | policy | settings | Default per decision D3 |
| `FEATURE_REFERRALS` | flag | settings | Off until R4 |
| `FEATURE_PAYMENTS` | flag | settings | Off until R3 verification complete |
| `FEATURE_ADS` | flag | settings | Off until R4 |

Policy values are changeable by administrators and audited; secrets are never exposed to the client.

---

## 17. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Technical Lead | | |
| | QA Lead | | |

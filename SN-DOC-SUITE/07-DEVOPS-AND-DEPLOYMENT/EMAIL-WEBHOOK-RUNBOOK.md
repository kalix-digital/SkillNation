# Email Webhook Runbook — Resend → SkillNation

| Field | Value |
|---|---|
| Document ID | SN-WHK-001 |
| Title | Email Webhook Runbook (bounce and complaint intake) |
| Version | 0.4 |
| Status | Working — suppression verified against a real account (2026-11-19); a genuine provider delivery is still outstanding |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 19 November 2026 |
| Related | SN-MOD-015, SN-NFR-015, SN-API-001 §5, SN-SEC-API-05, SN-ENV-001 |

---

## 1. PURPOSE

Roadmap step **P7-6 live**: the intake endpoint, its signature verification and the suppression rules are implemented
and tested, but no provider has ever delivered to them. This runbook is the owner's procedure to close that gap — add
the webhook in Resend, put the signing secret in the deployment, prove a real delivery is accepted, prove a forgery is
rejected, and prove that repeated hard bounces suppress an address.

**What "done" means:** one real `email.bounced` delivery recorded in `notify.email_provider_events`, its signature
verified rather than bypassed, one unsigned request refused with `401`, and one account showing `suppressed_at` set
after two hard bounces. Until then P7-6 live stays open and the roadmap says so.

Values are never written into this document. The secret lives in Vercel's environment settings only.

---

## 2. WHAT IS ALREADY IN PLACE

| Piece | Where | Behaviour |
|---|---|---|
| Endpoint | `POST /api/internal/webhooks/email` (`app/api/internal/webhooks/email/route.ts`) | Reads the **raw** body, authenticates, then parses |
| Signature check | `lib/webhooks/svix.ts` | Svix HMAC-SHA256 over `${id}.${timestamp}.${rawBody}`, key from the base64 part of a `whsec_…` secret, `v1` entry list (rotated pairs accepted), `svix-` or `webhook-` header prefix, five-minute replay window |
| Bearer fallback | same route | `Authorization: Bearer $EMAIL_WEBHOOK_SECRET` — for manual tests and providers that can set a header |
| Event classification | `classify()` in the route | `email.bounced` with `data.bounce.type = Permanent` (or `hard`) → **hard_bounce**; `Transient` (or `soft`, `undetermined`) → soft_bounce; `email.complained` → complaint; `email.delivered` → delivered; anything else → `other` |
| Idempotency | `notify.email_provider_events.provider_event_id` (unique) | The Svix `webhook-id` (or `svix-id`) is the event id, so a provider replay returns `duplicate: true` instead of double-counting |
| Suppression | `notify.email_suppressions` | Complaint suppresses immediately; hard bounces suppress at **2** (`HARD_BOUNCE_SUPPRESSION_THRESHOLD`); soft bounces and deliveries never suppress |
| Send-time skip | `modules/notifications/adapters/postgres-notification-repository.ts` | A suppressed account's mail is skipped, not retried |
| Table | `supabase/migrations/20261117140000_email_bounce_handling.sql` | `notify.email_suppressions`, `notify.email_provider_events`; RLS on, no grants to `anon`/`authenticated` |

**Account resolution matters for suppression.** An event is attributed to an account by `provider_message_id` (found in
`notify.email_deliveries`) or, failing that, by looking the recipient up in `identity.accounts` (unverified accounts
count, deleted ones do not). A bounce to `bounced@resend.dev` therefore records an event but suppresses nobody — that
address has no account. Section 5.4 uses a real account for exactly this reason.

---

## 3. STEP 1 — REGISTER THE WEBHOOK IN RESEND

1. Sign in to Resend → **Webhooks** → **Add Webhook**.
2. **Endpoint URL:**
   `https://skillnation-v1.vercel.app/api/internal/webhooks/email`
   It must be the exact production origin; a Vercel preview URL changes and is not covered by the Site URL work.
3. **Events:** select at least
   - `email.bounced`
   - `email.complained`

   Optionally add `email.delivered` and `email.delivery_delayed` — the endpoint records them (as `delivered` and
   `soft_bounce`) and neither suppresses. Do **not** add click/open events; they are recorded as `other` and waste rows.
4. Save, then open the webhook's detail page and copy the **signing secret**, which starts `whsec_`. It is scoped to
   this endpoint; a secret from another webhook will not verify.

> If the dashboard offers to send a sample event, ignore it until step 2 is done — without the secret the endpoint
> answers `503` by design and the attempt looks like a failure.

---

## 4. STEP 2 — PUT THE SECRET IN THE DEPLOYMENT

1. Vercel → the SkillNation project → **Settings → Environment Variables** → add:

   | Name | Value | Environments |
   |---|---|---|
   | `EMAIL_WEBHOOK_SECRET` | the `whsec_…` signing secret from step 1 | Production (add Preview only if preview deployments should accept provider mail) |

   Do not use an arbitrary string here. The bearer fallback would still work for manual tests, but every real delivery
   would fail verification.
2. **Redeploy** — Vercel → **Deployments** → newest → **⋯ → Redeploy**. Environment changes only reach a new build;
   the running deployment keeps the old environment and will answer `503` until it is replaced.
3. Confirm the variable exists in the new deployment's environment (Settings → Environment Variables, and the
   deployment's own Environment section). Never paste the value into chat, a commit or a ticket.

Protection check: if the project has Vercel Authentication or Password Protection enabled for this environment,
Resend's delivery receives a login page and the event never reaches the route. The endpoint is a machine callback, so
that protection must not cover `/api/internal/webhooks/*`.

---

## 5. STEP 3 — PROVE IT, IN THIS ORDER

Run 5.1 first: it separates "the secret is right" from "Resend is reaching us".

### 5.0 Where the tables live — and why the dashboard hides them

Both tables this step proves are in the **`notify`** schema, not `public`
(`supabase/migrations/20261117140000_email_bounce_handling.sql`). `notify` is deliberately not exposed through the
API — that migration revokes all on both tables from `anon` and `authenticated` — and the dashboard's Table Editor
only lists schemas exposed to the API, so `notify.email_provider_events` does **not** appear there even when it
exists.

Do not add `notify` to Settings → API → Exposed schemas to make it visible; that exposure is exactly what keeps
delivery and suppression state off learner-facing endpoints. Run every query in this section in the SQL Editor (or
with `psql`), where the `notify.` prefix already qualifies the table.

Confirm what the database actually holds before anything else:

```sql
select table_schema, table_name
from information_schema.tables
where table_name in ('email_provider_events', 'email_suppressions');
```

- Two rows, both in `notify` → the migration is applied and only the table browser was hiding them.
- No rows → the migration is not on this database. Apply `supabase/migrations/20261117140000_email_bounce_handling.sql`
  (it needs the `notify` schema from `20261116180000_notifications.sql` and `identity.accounts`, so apply in filename
  order). A `500 {"error":"record_failed"}` from the endpoint means the same thing.

### 5.1 The secret is loaded

```bash
curl -i -s -X POST https://skillnation-v1.vercel.app/api/internal/webhooks/email \
  -H 'Content-Type: application/json' \
  -d '{"type":"email.bounced","data":{"email_id":"runbook-smoke-1","to":["nobody@example.test"]}}'
```

- `503 {"error":"webhook secret not configured"}` → the variable is missing from **this** deployment; redeploy.
- `401 {"error":"unauthorised"}` → the variable is set. Good; continue.

**Checked against production from the cloud shell, 2026-11-18:** this exact request returned
`401 {"error":"unauthorised"}`, so `EMAIL_WEBHOOK_SECRET` is present in the running deployment. Do not repeat this
probe as evidence of anything further — it proves only that a secret exists, not that it is *this* webhook's signing
secret. §5.4a is what proves the value is right.

### 5.2 The bearer path records an event

Export the secret into the shell without echoing it, then send one event:

```bash
read -r -s EMAIL_WEBHOOK_SECRET          # paste the whsec_… value; it is not echoed or stored in history
curl -i -s -X POST https://skillnation-v1.vercel.app/api/internal/webhooks/email \
  -H "Authorization: Bearer $EMAIL_WEBHOOK_SECRET" \
  -H 'Content-Type: application/json' \
  -d '{"type":"email.bounced","data":{"email_id":"runbook-smoke-2","to":["nobody@example.test"],"bounce":{"type":"Permanent"}}}'
unset EMAIL_WEBHOOK_SECRET
```

Expected `200`:

```json
{"ok":true,"recorded":true,"duplicate":false,"accountId":null,"suppressed":false,"kind":"hard_bounce"}
```

`accountId: null` and `suppressed: false` are correct here: `nobody@example.test` is not an account.

**Run by the owner, 2026-11-18 (screenshot, 09:05:31 UTC):** the bearer path answered `200` with
`{"ok":true,"recorded":true,"duplicate":false,"accountId":null,"suppressed":false,"kind":"soft_bounce"}` for a
posted `email.bounced` that carried no `data.bounce.type` — the classifier treats that as a soft bounce. The bearer
path therefore records an event and returns the documented shape; the `Permanent` variant of this step has not been
sent, so the `kind: "hard_bounce"` expectation in the checklist below is still unmet.

### 5.3 Rejections still hold

| Case | Command | Expected |
|---|---|---|
| No credentials | 5.1 | `401` |
| Wrong bearer | same as 5.2 with `-H 'Authorization: Bearer wrong'` | `401` |
| Authenticated but malformed JSON | 5.2 with `-d '{"type":'` | `400 {"error":"invalid_json"}` — proving the body is parsed only **after** authentication |
| Valid HMAC, stale timestamp | send a hand-made `svix-timestamp` ten minutes old | `401` (replay window) |

**Checked against production from the cloud shell, 2026-11-18:** no credentials `401` and
`Authorization: Bearer wrong` `401`. A truncated body sent with that same wrong bearer answered `401` rather than
`400`, which is the evidence that authentication runs before parsing.

**Owner run, 2026-11-18 (screenshots):** three further unsigned or wrongly-bearered posts answered
`401 {"error":"unauthorised"}` (09:08:27, 09:08:53 and 09:23:42 UTC), and an **authenticated** request with a cut-off
body answered `400 {"error":"invalid_json"}` at 09:09:46 UTC — the `400` the table above asks for, now observed rather
than inferred. The stale-timestamp row is still **not** isolated: a
signature the endpoint would otherwise accept needs the signing secret, so a stale `svix-timestamp` carrying a bogus
`v1` value only repeats the unsigned rejection. Run that row where the secret is at hand, and treat it as the one case
still unproven.

A `401` on a *real* Resend delivery means the secret in Vercel is not the signing secret of that webhook — not that
the endpoint is broken. Fix the value, redeploy, then **Replay** the delivery from the webhook's message list; do not
create a second webhook to work around it.

### 5.4 A real delivery, and suppression

Resend's test addresses simulate the events safely (`bounced@resend.dev`, `complained@resend.dev`,
`delivered@resend.dev`; each accepts a `+label` suffix). They fire real webhooks, which is what 5.4a proves.

**(a) Intake works on a genuine signature.** From Resend (dashboard test send or the API), send an email from the
verified `EMAIL_FROM` domain to `bounced+runbook@resend.dev`. Within seconds:

```sql
select provider_event_id, event_type, provider_message_id, account_id, created_at
from notify.email_provider_events
order by created_at desc
limit 5;
```

Expect a row with `event_type = 'hard_bounce'`, a non-null `provider_event_id` (the Svix id) and a non-null
`provider_message_id`. In the Resend webhook detail page the delivery should show a `2xx`.

**(b) Suppression.** Intake and suppression are different claims, and only an account can be suppressed:

1. Register an account whose address genuinely hard-bounces — for example an address at a domain you own that has no
   mailbox or no MX record. It does not need to be verified; an unverified account still resolves.
2. Send two messages to that address from the verified domain (Resend dashboard or API).
3. Check the counters:

```sql
select account_id, hard_bounce_count, complaint_count, suppressed_at, suppression_reason
from notify.email_suppressions
order by updated_at desc
limit 5;
```

   After the first hard bounce: `hard_bounce_count = 1`, `suppressed_at` null. After the second:
   `hard_bounce_count = 2` and `suppressed_at` set with `suppression_reason = 'hard_bounce'`.
4. Optionally repeat for a complaint: one `complained@…`-style complaint against an account suppresses immediately.

If the counters stay at zero while events are recorded, the event was not attributed — check that
`notify.email_provider_events.account_id` is non-null for that row. A null account on a real account's address means
the recipient lookup missed (address casing, or the account was deleted).

**Run by the owner, 2026-11-19 (screenshot, production SQL Editor):** the query above returned one row — account
`91006482-9e8e-4a7e-914b-649425260977` with `hard_bounce_count = 2`, `suppressed_at = 2026-11-19 14:18:32.688964+00`
and `suppression_reason = hard_bounce`. That settles **5.4b**, and because the query ran against the hosted database it
also confirms both `notify` tables exist there. It does not show the two events that raised the counter, so it proves
the counting and the suppression, not that Resend reached the endpoint — **5.4a** still needs one genuine signed
delivery.

---

## 6. WHAT SUCCESS LOOKS LIKE

- [ ] Webhook listed in Resend with the production endpoint and `email.bounced` + `email.complained` selected
- [ ] `EMAIL_WEBHOOK_SECRET` set from that webhook's `whsec_…` secret, and a **new** deployment is serving
- [x] 5.1 returns `401` (not `503`) without credentials — confirmed from the cloud shell 2026-11-18
- [x] 5.2's bearer path returns `200` with `recorded: true` — observed 2026-11-18, but with `kind: "soft_bounce"`
      (the posted payload carried no `bounce.type`)
- [ ] 5.2's `Permanent` variant records `kind: "hard_bounce"` — not yet sent
- [ ] 5.3's four rejection cases behave as listed — no credentials, wrong bearer and an authenticated malformed body
      are confirmed (`401`, `401`, `400 invalid_json`); the stale-timestamp case needs the secret
- [ ] 5.4a: a genuine Resend delivery appears in `notify.email_provider_events` and the webhook page shows `2xx`
- [x] 5.4b: two hard bounces against a real account set `suppressed_at` (`suppression_reason = 'hard_bounce'`) —
      account `91006482-…`, `hard_bounce_count = 2`, `suppressed_at 2026-11-19 14:18:32 UTC`
- [ ] Roadmap P7-6 live moves to `DONE` with the date and the evidence, and the resume state's trap 11 loses its
      "not verified against a live provider" clause — held by 5.4a alone and by the `Permanent` variant of 5.2

---

## 7. TROUBLESHOOTING

| Symptom | Likely cause | Action |
|---|---|---|
| `503 webhook secret not configured` | Variable missing, or the deployment predates it | Add it, redeploy, retest 5.1 |
| `401` on every real delivery, manual bearer works | Vercel holds a non-`whsec_` string, or another webhook's secret | Copy the signing secret from **this** webhook's page, redeploy, Replay the delivery |
| `401` only on older deliveries | Delivery older than the five-minute window (a Replay of an old event) | Send a fresh test event; replay is bounded by design |
| `400 invalid_json` from Resend | Something between Resend and the route rewrote the body (a proxy or WAF) | Confirm no transformation is configured for `/api/**` |
| `500 record_failed` | Database unreachable, or the bounce migration is not applied | Check `notify.email_suppressions` exists (P9-2); check function logs for the logged cause |
| Events recorded, `accountId` always null | Recipients are test addresses, not accounts | Expected in 5.4a; use 5.4b for suppression |
| `duplicate: true` | Provider replayed the same `svix-id` | Expected; no action |
| Suppressed address still receives mail | Send path reads the suppression row at send time; a queued delivery may already be in flight | Re-check after the next worker run; if it persists, treat as a defect (SN-MOD-015) |

---

## 8. ROLLBACK

- **Stop intake:** delete or disable the webhook in Resend. The endpoint stays deployed and harmless.
- **Rotate:** create the secret anew (Resend regenerates it per webhook), update `EMAIL_WEBHOOK_SECRET`, redeploy.
  Deliveries signed with the old secret return `401` and are visible in Resend's delivery log — an alerting signal, not
  silent loss.
- **Do not** remove the endpoint or the migration to "undo" a bad configuration: the tables are append-only records and
  the route answers `503` without a secret, which is a visible misconfiguration rather than a silent one.

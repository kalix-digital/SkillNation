# Security Architecture — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-SEC-001 |
| Title | Security Architecture |
| Version | 1.4 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 20 December 2026 |
| Related | SN-SRS-001, SN-SEC-002, SN-SEC-003, SN-RSK-REG-001, SN-LEG-002, SN-FS-COM-001, SN-FS-OPP-001, SN-LEG-006 |

---

## 1. SECURITY OBJECTIVES

| Objective | Why it matters |
|---|---|
| Protect learner and instructor personal data | Legal obligation and trust |
| Protect paid content from unauthorised access and redistribution | Commercial viability |
| Protect money: no unauthorised entitlement, refund or payout | Financial survival |
| Prevent privilege escalation to staff capabilities | Platform integrity |
| Preserve evidence of privileged actions | Accountability and dispute resolution |
| Resist abuse: fraud, spam, enumeration, scraping | Operating cost and fairness |

---

## 2. SECURITY REQUIREMENTS

| ID | Requirement | Verify |
|---|---|---|
| SN-SEC-001 | Every privileged action requires an authenticated session with an explicit permission check | T |
| SN-SEC-002 | Service-role and provider secrets exist only in server runtime configuration | I |
| SN-SEC-003 | Payment webhooks verify signature, timestamp tolerance and idempotency | T |
| SN-SEC-004 | Gated media and resources are served only via signed, expiring URLs | T |
| SN-SEC-005 | Authentication attempts are rate-limited per account and per IP; sessions rotate on privilege change | T |
| SN-SEC-006 | Privileged actions are audited with actor, action, target, before/after and correlation ID | T |
| SN-SEC-007 | Data is encrypted in transit (TLS 1.2+) and at rest (provider-managed) | I |
| SN-SEC-008 | All input is validated server-side against an explicit schema | T |
| SN-SEC-009 | Client-facing errors never disclose internals, SQL or stack traces | T |
| SN-SEC-010 | Dependencies are scanned for known vulnerabilities in CI; builds fail on critical findings | T |
| SN-SEC-011 | RLS is enabled and forced on every table containing user data | T |
| SN-SEC-012 | Entitlement decisions are derived from server state only | T |
| SN-SEC-013 | Money operations are idempotent and cannot be replayed to duplicate value | T |
| SN-SEC-014 | Administrative sessions have shorter idle timeout than learner sessions | I |
| SN-SEC-015 | Personal data is minimised; sensitive identifiers are hashed where full values are unnecessary | I |
| SN-SEC-016 | Bank account numbers are encrypted at the application layer and displayed masked | I |
| SN-SEC-017 | Security events are logged and monitored with alerting | D |
| SN-SEC-018 | Backups are encrypted and restore access is restricted | I |
| SN-SEC-019 | Third-party providers are reviewed for security posture before integration | A |
| SN-SEC-020 | Incident response procedure exists, is documented and rehearsed | D |

---

## 3. TRUST BOUNDARIES

```
Browser (untrusted)
   │ HTTPS, session cookie
   ▼
Edge / platform (TLS termination, WAF-equivalent controls)
   │
   ▼
Next.js application (trusted server zone)
   ├──► PostgreSQL (private network, RLS enforced)
   ├──► Auth provider (token verification)
   ├──► Object storage (signed access only)
   ├──► Payment provider (server-to-server + signed webhooks)
   ├──► Streaming provider (signed URLs)
   └──► Email provider (API key)
```

Rules:

1. Nothing from the browser is trusted for authorisation, price, entitlement or role.
2. The service-role database key never leaves the server runtime.
3. Provider callbacks are treated as untrusted until verified.
4. Signed media URLs are bearer credentials with short TTL and no personal data in the path.

---

## 4. IDENTITY AND SESSION SECURITY

| Control | Implementation |
|---|---|
| Password storage | Provider-managed hashing; no plaintext or reversible storage |
| Password policy | ≥ 8 chars with letter and number; breached-password check where available |
| Email verification | Required before protected actions; single-use token, 24 h expiry |
| Session cookie | HttpOnly, Secure, SameSite=Lax, path `/` |
| Session lifetime | 30 days absolute for learners; 8 hours idle for staff |
| Session rotation | On login, password change and role change |
| Logout | Revokes server-side session, not just cookie deletion |
| Brute force | Rate limit + progressive delay; lockout signal after repeated failures |
| Account enumeration | Neutral responses on registration and reset |
| Multi-device | Allowed for learners; staff sessions listed and revocable |

---

## 5. AUTHORISATION ARCHITECTURE

Three mandatory layers:

1. **Route guard** — session valid, account active, capability present.
2. **Policy function** — explicit target-aware check (ownership, entitlement, role, status).
3. **Row Level Security** — database-level restriction by authenticated identity.

Failure modes are closed by default: an action without a policy function is denied.

Sensitive actions additionally require:

- Typed confirmation (destructive/financial).
- Reason field (moderation, suspension, refund, revocation).
- Second role where configured (payout approval).

Detail: [ACCESS-CONTROL-MODEL](ACCESS-CONTROL-MODEL.md).

---

## 6. DATA PROTECTION

| Data class | Examples | Protection |
|---|---|---|
| Secret | Provider keys, signing keys, DB service role | Server env only; never logged; rotatable |
| Sensitive personal | Bank account number, identity reference | Application-layer encryption; masked display; restricted read |
| Personal | Email, name, progress, orders | RLS; access logging for staff reads; export/deletion support |
| Financial | Ledger entries, payouts | Append-only; restricted roles; 7-year retention |
| Content | Course media, resources | Signed URLs; no public gated paths |
| Operational | Logs, metrics | No secrets or full personal identifiers; hashed where needed |
| AI conversation content | Prompts, responses, attachments | Owner-only RLS; no prompt/response body in logs; provider receives active context only; 12-month retention or deletion |

Data minimisation rules:

- Logs carry actor IDs, not emails.
- IP addresses are hashed for retention beyond rate-limiting needs.
- Referral clicks store hashed IP and user agent.
- Analytics receives aggregate counts and event names, not personal identifiers.
- AI provider calls send only the active request context; account email, payment data and bank details are never sent. Prompt and response bodies are excluded from logs and error trackers.

---

## 7. PAYMENT SECURITY

| Control | Requirement |
|---|---|
| Server-side amount | Client cannot set or influence price |
| Verified fulfilment | Signature plus authoritative lookup before fulfilling |
| Idempotency | Unique provider reference; duplicate events harmless |
| Replay resistance | Timestamp tolerance ±5 minutes; payload hash uniqueness |
| Amount integrity | Provider amount and currency must equal the order exactly |
| Refund control | Finance role only; policy validation; reversal entries |
| Payout control | Finance approval; verified bank account; audit record |
| Secret handling | Provider secret only in server env; webhook secret separate |
| Monitoring | Alerts on signature failures, amount mismatch, fulfilment anomalies |

---

## 8. CONTENT PROTECTION

| Control | Implementation |
|---|---|
| Signed playback | Short-lived URLs (≤ 4 h) bound to the learner session context |
| No direct URLs | Object storage paths for gated media are never public |
| Download control | Gated resources via ≤ 15-minute signed URLs, entitlement checked per request |
| Watermarking | Optional provider feature; recommended for premium video |
| Scraping resistance | Rate limits on lesson payload and media endpoints |
| Contractual | Instructor agreement assigns platform distribution rights and permits takedown |
| Detection | Monitor for anomalous watch patterns and credential sharing signals |
| Free-content caveat | YouTube-hosted free/preview lessons are gated at the page level only and are inherently shareable; paid lessons must never use that path (ADR-009). Privacy-enhanced embedding (`youtube-nocookie`) is required. |

---

## 9. APPLICATION SECURITY CONTROLS

| Threat | Control |
|---|---|
| SQL injection | Parameterised queries only; no string-built SQL |
| XSS | React escaping by default; sanitised CMS HTML; CSP |
| CSRF | SameSite cookies plus origin validation on mutations |
| SSRF | No user-supplied URLs fetched server-side except validated provider callbacks |
| Mass assignment | Explicit input schemas; no object spread into persistence |
| IDOR | Every record access filtered by owner or role policy |
| Open redirect | Callback URLs validated against an allow-list |
| File upload abuse | Type/size validation, server-side scanning hook, no execution from upload paths |
| Enumeration | Rate limits and neutral responses on lookup endpoints |
| Clickjacking | Frame-ancestors directive restricting embedding |
| Security headers | HSTS, CSP, X-Content-Type-Options, Referrer-Policy, Permissions-Policy |

---

## 10. INFRASTRUCTURE SECURITY

| Area | Control |
|---|---|
| Environments | Separate credentials and data per environment; no production data in staging |
| Access to systems | Least privilege; individual accounts; MFA on provider dashboards |
| Deployments | Only through CI with required checks; no manual production database edits |
| Secrets | Managed in platform settings; rotation procedure documented |
| Database | Private networking; connection pooling; restricted grants per role |
| Backups | Encrypted; restore tested; access limited to technical lead |
| Logging | Centralised; retention ≥ 90 days; access restricted |
| Dependencies | Pinned versions; automated vulnerability scanning; scheduled updates |

---

## 11. AUDIT AND MONITORING

Audited events include: login success/failure for staff, role changes, status changes, moderation decisions,
publication changes, settings changes, refunds, payout approvals, entitlement grants/revocations, referral
revocations, data exports, secret rotations.

Alerts:

| Condition | Severity |
|---|---|
| Webhook signature failures > 5/hour | High |
| Payment amount mismatch | Critical |
| Reconciliation variance ≠ 0 | Critical |
| Spike in 403s on lesson endpoints from one account | High |
| Multiple failed staff logins | High |
| Referral cluster detection | Medium |
| Error rate > 2% for 5 minutes | High |
| Backup failure | High |

---

## 12. INCIDENT RESPONSE

| Phase | Actions |
|---|---|
| Detect | Alert or report; assign severity; open incident record |
| Contain | Disable feature flag, revoke sessions, rotate secret, block account or IP |
| Assess | Determine scope: data, money, access, content |
| Eradicate | Fix root cause; deploy; verify |
| Recover | Restore data if needed; re-enable capability; monitor |
| Notify | Internal stakeholders; regulator and affected users where legally required |
| Learn | Post-incident review, action items, register updates |

Severity definitions: **S1** data breach or financial loss in progress; **S2** capability broken with security
implication; **S3** isolated security defect; **S4** hardening opportunity.

---

## 13. THIRD-PARTY SECURITY REVIEW

Before integrating any provider, confirm: data processed, hosting region, encryption, authentication model,
webhook verification method, sub-processor list, breach notification terms, data deletion terms and pricing
implications for retention. Record the outcome in
[COMPLIANCE-REGISTER](../08-LEGAL-AND-COMPLIANCE/COMPLIANCE-REGISTER.md).

---

## 14. SECURITY TESTING REQUIREMENTS

1. Authorisation matrix tested per role and per resource.
2. RLS tested per table with anonymous, owner and other-user identities.
3. Entitlement bypass attempts: direct API calls, modified IDs, expired URLs, replayed requests.
4. Webhook replay, tampering and amount mismatch.
5. Rate-limit verification on authentication and lookup endpoints.
6. Dependency and secret scanning in CI.
7. Manual review of payment and payout flows before enabling the payment feature flag.

Detail: [TEST-PLAN](TEST-PLAN.md).

---

## 15. AI SECURITY CONTROLS (R6)

| Control | Requirement |
|---|---|
| Provider key custody | `AI_API_KEY` server environment only; never in client bundle, response, log or repository; rotatable on incident |
| Server-side gateway | Every provider call passes through `AiProvider` in the `ai` module; no route or component calls the provider directly |
| Pre-call gates | Feature flag, account status, email verification, age rule, input validation, rate limit, input safety and credit hold, in that order |
| Prompt integrity | System prompts are staff-only versioned records; client input cannot replace or append to the system prompt; attachments are delimited as untrusted data |
| Output safety | Output moderation before completion; blocked output marked refused or limited; every response labelled AI-generated |
| Conversation isolation | RLS by `account_id`; other-account and anonymous reads return 404/403; staff content view only through a report or audited support access |
| Credit integrity | Separate append-only ledger; holds before calls; capture and release in one transaction; no client-supplied amount; no cash-out or transfer route |
| Cost control | Per-user quotas, global daily spend cap, per-model switches and `feature_ai` kill switch take effect on the next request |
| Data minimisation | No prompt/response bodies in logs; usage metadata only; safety events minimal; provider DPA signed and no-training term confirmed before enable |
| Age protections | Server-side under-18 restriction to text presets and lower daily ceiling; legal and child-safety review gate before enable |
| Audit | Model, preset, prompt, limit, package, rate-card and credit-adjustment changes, kill-switch changes, safety report reviews and support content views write audit entries |
| Monitoring | Alerts on provider error rate, safety-block spike, daily spend at 70%/90%, negative margin runs and repeated 429s from one account |

AI threat detail is in SN-SEC-002 §9.2 (T-47…T-56).

---

## 16. AI DESIGN STUDIO SECURITY CONTROLS (R7)

| Control | Requirement |
|---|---|
| Feature and age gate | `feature_studio` off by default; every Studio API returns 404 while off; only active, email-verified accounts aged 18+ may use the Studio; under-18 accounts are refused server-side |
| Design document integrity | The structured design document is validated against schema v1; no HTML, scripts, external URLs or CSS expressions; SVG paths limited to a safe subset; fixed renderer CSP |
| Upload safety | PNG, JPEG and WebP only; magic-byte and decode checks; 20 MB and 6000 px limits; metadata stripped; private buckets; 5-minute signed URLs; no inline display of untrusted files |
| Worker isolation | Separate stateless container with no database login, no provider key and no long-lived storage key; HMAC-signed dispatch and callback with a 5-minute window; replay protection by job id; idempotent callbacks |
| Prompt-injection resistance | Text found in uploaded images (OCR) and references is untrusted data; it cannot alter system rules, protection classes or tool permissions; the AI cannot approve its own protected-region edits |
| Protected regions | Server-enforced Editable/Protected/Optional classes; Protected wins on overlap; Optional needs explicit confirmation; before/after diff flags shown before acceptance; honest limit note for flattened images |
| Ownership and staff access | Forced RLS by owner on `studio.*`; moderators only through a report; support reads audited; admin template, font, price, limit and flag changes audited |
| Credit and cost control | Hold before billable Studio jobs; capture on success; full release on failure, refusal or cancellation; audited prices; Studio provider calls pass the R6 AI gates and daily spend cap; both flags stop new work on the next request |
| Fonts and rights | Self-hosted fonts only with recorded OFL/Apache licence evidence; no user font upload in R7; rights attestation for references; private references |
| Retention | Project content 12 months after inactivity or on deletion; deletion purge within 30 days; exports 90 days; worker temp files 24 hours; worker logs hold no image, OCR or brief content |
| Monitoring | Alerts on Studio job failure rate, queue depth, stuck job or hold, diff-flag rate, render/OCR duration and cost per design |

Studio threat detail is in SN-SEC-002 §9.3 (T-57…T-64) and the technical design in SN-DSS-001 §12.

---

## 17. COMMUNITY AND OPPORTUNITIES SECURITY CONTROLS (R8)

| Control | Requirement |
|---|---|
| Feature and age gate | `feature_community` and `feature_opportunities` off by default; all routes and APIs 404 while off; Community writes require active, email-verified accounts aged 18+ from `ai.account_age`; under-18 accounts are read-only and refused server-side |
| Text-only content | Posts and comments are plain text with a Markdown-lite subset; no HTML, scripts, embeds, link previews or uploads in R8; output escaped; strict length limits; fixed CSP |
| No global feed | Every Community read is scoped to one published group; no cross-group or all-site post query; no trending or algorithmic ranking |
| Moderation and auto-hide | Any signed-in account can report; one open report per account per item; three distinct reporters auto-hide the item pending review; reason category and note required for every action |
| Staff least privilege and audit | `community_moderator` has Community moderation only; group publish/archive and guidelines need Administrator; no self-moderation or self-appeal; every action writes append-only `community.moderation_actions` and `admin.audit_log` |
| Reporter and author privacy | Reporter identity and moderation notes are staff-only; authors see the reason and an appeal path only; support access to reports is audited |
| RLS and closed writes | Forced RLS with closed direct writes on every `community.*` and `opportunity.*` table; owner and staff functions are security-definer with fixed search_path and explicit caller checks |
| Opportunity integrity | Admin-first publishing only; stored verification record (verifier, method, evidence note, date) required before publish; material edits return to review; expired listings leave the public list and lose the apply link |
| External links and scams | Apply links must be `https`, no shorteners or non-HTTP schemes; external-apply trust notice shown before leaving; no paid placement; no application, CV or payment collection |
| Expiry job | Idempotent scheduled expiry job at least every 15 minutes plus read-time expiry check; audit entry with actor "system" |
| Rate limits and abuse | Per-account limits in SN-FS-COM-001 §9 and SN-FS-OPP-001 §8 enforced in database functions and at the API edge; 429 with `Retry-After`; duplicate posts and link-only spam refused |
| Retention and privacy | Removed Community content purged 90 days after removal; reports/actions/listing records 24 months; click counters aggregate only; account deletion anonymises posts |
| Monitoring | Alerts on report queue age (urgent > 24 h), auto-hide rate, moderator action spikes, opportunity report rate, expiry job failures and report 5xx rate |

Community and Opportunity threat detail is in SN-SEC-002 §9.4 (T-65…T-70); role rules are in SN-SEC-003 §4.4.

---

## 18. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Technical Lead | | |
| | Project Sponsor | | |

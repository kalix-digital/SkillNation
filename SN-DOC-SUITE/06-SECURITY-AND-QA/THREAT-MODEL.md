# Threat Model — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-SEC-002 |
| Title | Threat Model |
| Version | 1.1 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 18 December 2026 |
| Related | SN-SEC-001, SN-SEC-003, SN-RSK-REG-001, SN-TP-001, SN-FS-ACA-001, SN-FS-TOOLS-001, SN-FS-LIB-001, SN-FS-CH-001 |

---

## 1. METHOD

Threats are enumerated per trust boundary using STRIDE categories, then scored with the risk register method
(likelihood × impact). Each threat maps to at least one control and one test.

STRIDE: Spoofing, Tampering, Repudiation, Information disclosure, Denial of service, Elevation of privilege.

---

## 2. ASSETS

| ID | Asset | Sensitivity |
|---|---|---|
| A1 | Learner personal data (name, email, progress, orders) | High |
| A2 | Instructor payout data (bank account, balance) | Critical |
| A3 | Paid course content (video, resources) | High (commercial) |
| A4 | Financial records (ledger, orders, refunds) | Critical |
| A5 | Administrative capabilities | Critical |
| A6 | Provider secrets (payment, storage, email, DB service role) | Critical |
| A7 | Referral integrity (codes, attributions, unlocks) | Medium |
| A8 | Certificates and their credibility | Medium |
| A9 | Platform availability | High |

---

## 3. ACTORS AND CAPABILITIES

| Actor | Motivation | Starting capability |
|---|---|---|
| Anonymous visitor | Free content, scraping | Public pages only |
| Malicious learner | Free access to paid content, refund abuse | Authenticated account, own data |
| Malicious instructor | Manipulate earnings, poach learners, inflate reviews | Authoring on own courses |
| Fraudulent referrer | Unlock content with fake accounts | Referral code |
| Compromised insider | Data theft, unauthorised payout | Staff role |
| External attacker | Data, money, disruption | Network access |
| Automated bot | Spam accounts, scraping, enumeration | Public endpoints |

---

## 4. THREATS — IDENTITY AND SESSIONS

| ID | Threat | STRIDE | L | I | Score | Controls |
|---|---|---|---|---|---|---|
| T-01 | Credential stuffing on login | Spoofing | 4 | 3 | 12 | Rate limits, progressive delay, breached-password checks, alerting |
| T-02 | Session hijacking via stolen cookie | Spoofing | 2 | 4 | 8 | HttpOnly/Secure/SameSite, rotation, short staff idle timeout |
| T-03 | Account enumeration via registration or reset | Info disclosure | 4 | 2 | 8 | Neutral responses, rate limits |
| T-04 | Email verification bypass | Spoofing | 3 | 3 | 9 | Server-side verification flag, protection on protected routes |
| T-05 | Privilege escalation by editing role claims | Elevation | 2 | 5 | 10 | Server-side role lookup, no client-trusted roles, RLS |
| T-06 | Staff account takeover | Spoofing | 2 | 5 | 10 | MFA on provider dashboards, short sessions, audit alerting |

---

## 5. THREATS — CONTENT AND ENTITLEMENT

| ID | Threat | STRIDE | L | I | Score | Controls |
|---|---|---|---|---|---|---|
| T-07 | Direct lesson URL access without entitlement | Info disclosure | 4 | 4 | 16 | Server entitlement check on every request, RLS, test matrix |
| T-08 | Guessing or altering IDs to reach other learners' data | Info disclosure | 4 | 4 | 16 | Owner-scoped queries, UUIDs, policy checks |
| T-09 | Sharing signed media URLs beyond expiry window | Info disclosure | 4 | 3 | 12 | Short TTL, session binding, rate limits, watermarking |
| T-10 | Scraping catalogue and course content | Info disclosure | 4 | 2 | 8 | Rate limits, no gated content in HTML, monitoring |
| T-11 | Re-uploading purchased video elsewhere | Info disclosure | 4 | 4 | 16 | Watermarking, contractual terms, takedown, detection |
| T-12 | Downloading resources without entitlement | Info disclosure | 3 | 3 | 9 | Per-request entitlement check, short-lived signed URLs |
| T-13 | Preview chapters used to extract full content | Info disclosure | 3 | 2 | 6 | Preview limited to configured chapters, no resources |

---

## 6. THREATS — PAYMENTS AND LEDGER

| ID | Threat | STRIDE | L | I | Score | Controls |
|---|---|---|---|---|---|---|
| T-14 | Forged webhook grants entitlement | Tampering | 3 | 5 | 15 | Signature verification, provider lookup, amount match |
| T-15 | Replayed webhook duplicates entitlement or ledger entries | Tampering | 4 | 4 | 16 | Idempotency keys, unique constraints, transaction locking |
| T-16 | Client-supplied price or commission | Tampering | 2 | 5 | 10 | Server-side computation, schema rejection |
| T-17 | Double-spend withdrawal | Tampering | 2 | 5 | 10 | Reservation on request, balance check at decision, audit |
| T-18 | Payout to attacker-controlled bank account | Spoofing | 2 | 5 | 10 | Name verification, re-verification on change, finance approval |
| T-19 | Refund abuse (learn, then refund repeatedly) | Repudiation | 3 | 3 | 9 | Policy window, progress limit, repeat-abuse review |
| T-20 | Chargeback fraud | Repudiation | 3 | 3 | 9 | Evidence retention, dispute handling, account review |
| T-21 | Ledger entry modification by an insider | Tampering | 1 | 5 | 5 | Revoked update/delete grants, trigger, audit |
| T-22 | Unauthorised refund by non-finance staff | Elevation | 2 | 4 | 8 | Role check, audit, confirmation |

---

## 7. THREATS — REFERRAL AND CERTIFICATES

| ID | Threat | STRIDE | L | I | Score | Controls |
|---|---|---|---|---|---|---|
| T-23 | Self-referral to unlock content | Spoofing | 4 | 3 | 12 | Account comparison, attribution uniqueness |
| T-24 | Bulk fake accounts to unlock content | Spoofing | 4 | 4 | 16 | Email verification, rate limits, cluster detection, thresholds, review |
| T-25 | Attribution theft (using someone else's link claim) | Tampering | 2 | 2 | 4 | First-attribution-wins, immutable records |
| T-26 | Threshold manipulation by instructors | Elevation | 2 | 3 | 6 | Admin-only configuration |
| T-27 | Certificate forgery outside the platform | Spoofing | 3 | 2 | 6 | Opaque references, public verification page |
| T-28 | Re-issuing certificates for unfinished courses | Tampering | 1 | 3 | 3 | Server-side completion policy, one per learner/course |

---

## 8. THREATS — INFRASTRUCTURE AND AVAILABILITY

| ID | Threat | STRIDE | L | I | Score | Controls |
|---|---|---|---|---|---|---|
| T-29 | DDoS on public pages | DoS | 3 | 3 | 9 | Platform protections, caching, rate limits |
| T-30 | Provider outage blocks payments or video | DoS | 3 | 4 | 12 | Graceful degradation, status monitoring, fallback provider ADR |
| T-31 | Storage exhaustion via uploads | DoS | 3 | 3 | 9 | Upload quotas per instructor, size limits, monitoring |
| T-32 | Database exhaustion via expensive queries | DoS | 3 | 3 | 9 | Query budgets, indexes, pagination, timeouts |
| T-33 | Data loss from failed backup | Info loss | 2 | 5 | 10 | Automated backups, restore drills, PITR |
| T-34 | Secret leakage via logs or bundle | Info disclosure | 2 | 5 | 10 | Server-only env, secret scanning, bundle checks |

---

## 9. THREATS — ADMINISTRATION

| ID | Threat | STRIDE | L | I | Score | Controls |
|---|---|---|---|---|---|---|
| T-35 | Mass entitlement grant by a rogue admin | Elevation | 2 | 4 | 8 | Audit, reason requirement, review of grants |
| T-36 | Moderation bias or bribery to publish low-quality content | Tampering | 3 | 2 | 6 | Reasoned decisions, audit trail, second review for reports |
| T-37 | Personal data browsing without cause | Info disclosure | 3 | 3 | 9 | Access logging, purpose requirement, role minimisation |
| T-38 | Impersonation misuse | Elevation | 2 | 4 | 8 | Impersonation not available at launch |

### 9.1 R5 productivity threats (SN-MOD-021, 022, 026, 018, 001)

| ID | Threat | STRIDE | L | I | Score | Controls |
|---|---|---|---|---|---|---|
| T-39 | Unauthorised user changes academies, tools, Library resources or blog posts | Elevation | 2 | 4 | 8 | Staff RBAC (`academy.manage`, `tool.manage`, `library.manage`, `blog.manage`), closed tables behind guarded functions, RLS tests, audit entries |
| T-40 | Copyrighted or unlicensed file published in the Library | Tampering / Repudiation | 3 | 4 | 12 | Required author, source, licence and rights basis; staff attestation before publish; takedown and report link; audit of takedown reason |
| T-41 | Malicious file or script in a Library upload or blog body | Tampering / Elevation | 2 | 4 | 8 | File type and size allow-list; no inline preview; private storage; structured text only for blog (no HTML/script); server-generated file names; signed URL opens in new tab |
| T-42 | Direct public access to Library storage bucket | Info disclosure | 2 | 3 | 6 | Private bucket; no public object grants; short-lived signed URLs; RLS test proves direct path refusal |
| T-43 | Download scraping or bandwidth abuse | Denial of service | 3 | 2 | 6 | Per-IP and per-resource rate limits; 5-minute URL expiry; upload rate limits; monitoring of access errors |
| T-44 | Tool inputs or results leak to server logs or analytics | Info disclosure | 2 | 4 | 8 | Calculation and file generation run on the device; no network submit for inputs; no personal data columns; network-inspection test (SN-TEST-221) |
| T-45 | Open redirect or script URL through a Library external link | Tampering | 2 | 3 | 6 | HTTPS-only validation on save and on access; `rel="noopener noreferrer"`; no `javascript:` or `data:` URLs |
| T-46 | Draft, scheduled or archived content leaks through search or sitemap | Info disclosure | 2 | 2 | 4 | Public reads filter published/active rows only; search calls owning module services; empty-section and search tests |

---

## 10. HIGHEST-PRIORITY THREATS AND REQUIRED PROOF

| Threat | Required evidence before release |
|---|---|
| T-07 / T-08 unauthorised access | Access matrix test results across all roles and course types |
| T-14 / T-15 payment forgery and replay | Webhook tamper/replay tests plus reconciliation |
| T-24 referral fraud | Qualification tests, cluster detection demonstration, threshold configuration |
| T-22 / T-17 financial privilege abuse | Role tests proving non-finance staff cannot refund or approve payouts |
| T-34 secret leakage | Bundle inspection and CI secret scan |
| T-33 data loss | Restore drill record |

---

## 11. ACCEPTED RESIDUAL RISKS

| Risk | Rationale | Review point |
|---|---|---|
| Content redistribution by determined users | Perfect protection is not achievable at this budget; mitigation is contractual plus watermarking plus detection | After R4 with piracy data |
| Referral fraud in sophisticated cases | Controls reduce economics of abuse; manual review handles the remainder | Quarterly |
| Provider dependency | Accepted with fallback planning | At each provider review |

---

## 12. THREAT MODEL MAINTENANCE

- Reviewed at every gate and after any security incident.
- Updated whenever a new module, provider or payment method is added.
- Each new threat receives the next T-nnn identifier and links to a control and a test.

---

## 13. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Technical Lead | | |
| | QA Lead | | |

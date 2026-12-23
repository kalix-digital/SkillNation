# Risk Register — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-RSK-REG-001 |
| Title | Risk Register |
| Version | 1.4 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Product Owner (Kalix Digital Solutions) |
| Classification | Internal — Confidential |
| Date | 23 December 2026 |
| Review cadence | Every gate, and monthly during delivery |
| Related | SN-PDPR-001, SN-PLC-001, SN-SEC-002, SN-TP-001 |

---

## 1. HOW RISK IS SCORED

**Likelihood:** 1 = Rare, 2 = Unlikely, 3 = Possible, 4 = Likely, 5 = Almost certain.
**Impact:** 1 = Negligible, 2 = Minor, 3 = Moderate, 4 = Major, 5 = Severe.
**Score** = Likelihood × Impact.

| Score | Band | Required response |
|---|---|---|
| 15–25 | Critical | Mitigation must be designed before build; sponsor informed |
| 9–14 | High | Mitigation planned and scheduled in the current or next release |
| 4–8 | Medium | Mitigation planned; monitored |
| 1–3 | Low | Accepted; monitored |

**Status values:** Open, Mitigating, Accepted, Closed.

---

## 2. RISK REGISTER

| ID | Risk | Category | L | I | Score | Band | Owner | Mitigation | Status |
|---|---|---|---|---|---|---|---|---|---|
| SN-RSK-001 | Referral fraud — fake accounts unlock free courses at scale | Business / Integrity | 4 | 4 | 16 | Critical | Product Owner | Server-side qualification rules; email verification required; device/IP heuristics; one qualifying account per identity; thresholds configurable; anomaly reporting; suspension and unlock revocation procedure | Open |
| SN-RSK-002 | Payment verification failures — learner pays but no entitlement, or entitlement without payment | Financial | 3 | 5 | 15 | Critical | Technical Lead | Provider webhook with signature verification **and** server-side transaction lookup; idempotent fulfilment keyed on provider reference; reconciliation job; manual resolution procedure; no client-side trust | Open |
| SN-RSK-003 | Incorrect instructor balances | Financial | 3 | 5 | 15 | Critical | Finance Controller | Append-only ledger; every balance derived from entries, never edited; commission captured at sale time; reversals only via new entries; monthly reconciliation against provider settlement | Open |
| SN-RSK-004 | Unauthorised course access (paid or locked content) | Security | 3 | 4 | 12 | High | Technical Lead | Entitlement checks on every server action; RLS as defence in depth; signed short-lived media URLs; access tests in CI | Open |
| SN-RSK-005 | Instructor content theft / course re-upload elsewhere | Commercial | 4 | 4 | 16 | Critical | Product Owner | Paid video only via signed streaming URLs (never YouTube); watermarking where the provider supports it; instructor agreement with IP and takedown terms; abuse reporting. **Residual risk accepted:** free/preview lessons hosted on YouTube are not protected by design (ADR-009), so only genuinely free content may use that path. | Open |
| SN-RSK-006 | Poor video performance on Nigerian networks | Product quality | 4 | 3 | 12 | High | Technical Lead | Streaming provider with adaptive bitrate and CDN; responsive player; bandwidth-aware defaults; performance testing on throttled connections | Open |
| SN-RSK-007 | Database security failure — privileged key leaked or RLS missing | Security | 3 | 5 | 15 | Critical | Technical Lead | Service-role key server-only; RLS enabled on all user tables; policy tests per table; least-privilege DB roles; secret scanning in CI; incident plan | Open |
| SN-RSK-008 | Inconsistent course quality damages brand | Product | 3 | 3 | 9 | High | Product Owner | Moderation checklist; content standards; sample review; ratings signal; unpublish authority | Open |
| SN-RSK-009 | Infrastructure scaling problems at launch traffic | Operational | 3 | 4 | 12 | High | Technical Lead | Load testing before launch; caching strategy; database indexes; query budgets; provider quota review; monitoring and alerts | Open |
| SN-RSK-010 | Legal and privacy non-compliance (NDPA, consumer protection) | Legal | 3 | 4 | 12 | High | Legal Reviewer | Legal review of all policies; lawful basis for processing; data subject request process; instructor contract; tax treatment reviewed | Open |
| SN-RSK-011 | Transactional email delivery failures | Operational | 3 | 2 | 6 | Medium | Technical Lead | Verified sending domain (SPF/DKIM/DMARC); delivery monitoring; retry with backoff; in-app fallback for critical notices | Open |
| SN-RSK-012 | Scope expansion delays launch | Delivery | 4 | 4 | 16 | Critical | Product Owner | Change control; release boundaries; scope freeze during a release; sponsor approval for additions | Open |
| SN-RSK-013 | Instructor payout disputes (expected vs actual earnings) | Financial | 3 | 3 | 9 | High | Finance Controller | Earnings visible per transaction with commission shown; settlement status; statement export; documented dispute process | Open |
| SN-RSK-014 | Chargebacks and refund abuse | Financial | 3 | 4 | 12 | High | Finance Controller | Refund policy with eligibility window; ledger reversal entries; instructor balance adjustment rules; repeat-abuse suspension | Open |
| SN-RSK-015 | Provider outage (payment / video / hosting) blocks the platform | Operational | 3 | 4 | 12 | High | Technical Lead | Status monitoring; graceful degradation (course text remains readable); provider incident runbook; documented fallback provider per ADR-009 | Open |
| SN-RSK-016 | Single small team creates knowledge concentration | Delivery | 4 | 3 | 12 | High | Sponsor | Documentation-first practice; runbooks; code review; no undocumented operational knowledge | Open |
| SN-RSK-017 | Regulatory change to payment or data rules mid-build | Legal | 2 | 4 | 8 | Medium | Legal Reviewer | Compliance register reviewed quarterly; abstractions allow provider or jurisdiction change | Open |
| SN-RSK-018 | Instructor identity fraud (impersonation, payout to wrong account) | Financial | 3 | 4 | 12 | High | Finance Controller | KYC-lite: bank account name match; identity document on first payout; change-of-bank details requires re-verification | Open |
| SN-RSK-019 | Low paid conversion undermines revenue model | Commercial | 3 | 4 | 12 | High | Product Owner | Free-to-paid funnel instrumentation; pricing validation; flagship course quality; bundle experiments post-R3 | Open |
| SN-RSK-020 | Accessibility and low-end device failures exclude users | Product quality | 3 | 3 | 9 | High | Product Owner | Responsive design; performance budgets; keyboard navigation; contrast targets; testing on mid-range Android | Open |
| SN-RSK-021 | Data loss (database or media) without recoverable backup | Operational | 2 | 5 | 10 | High | Technical Lead | Automated daily backups with restore testing; media redundancy; documented RTO/RPO in BCP | Open |
| SN-RSK-022 | Unauthorised administrative action without trace | Security | 3 | 4 | 12 | High | Technical Lead | Audit log of all admin actions; no anonymous privileged access; approval workflow for payouts; log retention | Open |
| SN-RSK-023 | AI cost runs ahead of credit revenue | Financial | 3 | 5 | 15 | Critical | Finance Controller | Prepaid credits only; hold before call; global daily spend cap; per-user quotas; provider budget alert; margin report and rate card review (SN-ADR-028) | Open |
| SN-RSK-024 | Harmful, inaccurate or abusive AI output damages users or brand | Product quality / Safety | 3 | 4 | 12 | High | Product Owner | Input and output safety; prohibited-category rules; labels and disclaimers; feedback/report queue; model and feature kill switches; evaluation corpus in P15-6 | Open |
| SN-RSK-025 | User prompts leak personal data to an AI provider or provider trains on them | Legal / Privacy | 3 | 4 | 12 | High | Legal Reviewer | Paid API data terms with no training; signed DPA; retention lowest approved option; data minimisation; no prompt bodies in logs; Privacy Policy update and legal review before enable | Open |
| SN-RSK-026 | Minors access unsuitable AI features or spend beyond limits | Legal / Safety | 2 | 4 | 8 | Medium | Product Owner | 13+ accounts; guardian consent under 18; text-only presets and lower daily ceiling; legal and child-safety review gate before enable | Open |
| SN-RSK-027 | AI provider outage, model retirement or price change breaks the service | Operational | 3 | 3 | 9 | Medium | Technical Lead | Provider adapter port; model roles in database; second adapter evaluated; timeout and graceful error; AI outage never blocks courses | Open |
| SN-RSK-028 | AI credit ledger error, double spend or dispute | Financial | 2 | 5 | 10 | High | Finance Controller | Separate append-only credit ledger; derived balance; hold-before-call; idempotency; concurrency test; clear non-cash 12-month expiry terms; no cash-out path | Open |
| SN-RSK-029 | Studio designs have inaccurate text, poor Arabic shaping or unprotected elements change | Product quality | 3 | 4 | 12 | High | Product Owner | Structured design document with real text and shared renderer; self-hosted Arabic fonts; golden QA corpus; deterministic diff flags; honest flattened-image limit note; human visual review in P16-8 | Open |
| SN-RSK-030 | Studio jobs, uploads or exports exhaust credits, provider budget or worker capacity | Financial / Operational | 3 | 4 | 12 | High | Finance Controller | Hold before job with full release on failure; audited Studio prices; rate and concurrency limits; job timeouts; queue and stuck-job alerts; daily spend cap and kill switches | Open |
| SN-RSK-031 | Unlicensed font, reference image or generated asset creates rights exposure; uploaded file carries script | Legal / Security | 2 | 5 | 10 | High | Legal Reviewer | Font registry with licence evidence; OFL/Apache fonts only; rights attestation; PNG/JPEG/WebP only with magic-byte checks and private storage; Terms and legal review before launch | Open |
| SN-RSK-032 | Worker compromise or outage exposes secrets or stops Studio work | Security / Operational | 2 | 4 | 8 | Medium | Technical Lead | Stateless worker with no DB login or provider key; HMAC-signed dispatch and callback; replay protection; signed short-lived storage URLs; queue retry and health alerts | Open |
| SN-RSK-033 | Community abuse: harassment, hate, spam, scam or doxxing posts harm members or the brand | Safety / Reputation | 3 | 4 | 12 | High | Community Moderator lead | Moderated groups only with no global feed; 18+ verified writers; text-only posts with limits; report flow with auto-hide at three reporters; trained moderators with reasons and audit; rate limits; clear guidelines | Open |
| SN-RSK-034 | Moderation load exceeds staff capacity, queue ages or decisions are inconsistent | Operational / Legal | 3 | 3 | 9 | Medium | Product Owner | Report categories, urgent-first queue, response targets, auto-hide, appeal to a different Administrator, moderator code and 6-month practice review; template reasons; measure queue age and action rates | Open |
| SN-RSK-035 | Minors reach unsafe content or post in Community; child-safety duty breached | Safety / Legal | 2 | 5 | 10 | High | Legal Reviewer | Under-18 accounts read-only in Community, refused server-side; age from existing audited record; report tool open to under-18 accounts; auto-hide; legal and child-safety review before enabling `feature_community` | Open |
| SN-RSK-036 | Fake, scam or expired opportunity misleads a learner and causes financial loss or harm | Safety / Legal / Reputation | 3 | 5 | 15 | High | Product Owner | Admin-first publishing only; verification record with independent source before publish; https-only apply links; expiry job plus read-time expiry; trust notice; three-report auto-hide; block repeat-reported organisations; legal review before launch | Open |

---

## 3. RISK RESPONSE OWNERSHIP

| Owner | Risks owned |
|---|---|
| Product Owner | SN-RSK-001, 005, 008, 012, 019, 020, 024, 026, 029 |
| Technical Lead | SN-RSK-002, 004, 006, 007, 009, 011, 015, 016, 021, 022, 027, 032 |
| Finance Controller | SN-RSK-003, 013, 014, 018, 023, 028, 030 |
| Legal Reviewer | SN-RSK-010, 017, 025, 031 |

---

## 4. RISK PROCESS

1. **Identify** — at discovery, at each gate, and whenever a change request is raised.
2. **Assess** — score likelihood and impact using Section 1.
3. **Plan** — record mitigation, owner and target release.
4. **Track** — status updated at each gate review.
5. **Escalate** — any Critical risk without a designed mitigation blocks its gate.
6. **Close** — only when the mitigation is implemented and verified (evidence recorded).

New risks receive the next available SN-RSK-nnn identifier and are recorded here, never in a chat or a ticket
alone.

---

## 5. TOP RISKS REQUIRING SPONSOR ATTENTION

| Rank | Risk | Why it needs the sponsor |
|---|---|---|
| 1 | SN-RSK-005 Instructor content theft | Directly affects instructor trust and platform reputation; may require paid DRM/watermarking |
| 2 | SN-RSK-012 Scope expansion | The most likely cause of a missed launch |
| 3 | SN-RSK-003 Incorrect instructor balances | A financial error of this type is not recoverable reputationally |
| 4 | SN-RSK-001 Referral fraud | The referral model is a core differentiator and its economics depend on qualification quality |
| 5 | SN-RSK-019 Low paid conversion | Determines whether the business model holds |

---

## 6. CHANGE LOG

| Version | Date | Change | Author |
|---|---|---|---|
| 1.0 | 15 Nov 2026 | Initial register: SN-RSK-001…022 | Documentation Lead |
| 1.2 | 18 Dec 2026 | Added AI cost, safety, privacy, minors, provider outage and credit risks SN-RSK-023…028 (P15-1) | Documentation Lead |
| 1.3 | 20 Dec 2026 | Added Design Studio quality, cost/queue, rights/upload and worker risks SN-RSK-029…032 (P16-1) | Documentation Lead |
| 1.4 | 23 Dec 2026 | Added Community abuse, moderation load, minors/safety and opportunity scam risks SN-RSK-033…036 (P17-1) | Documentation Lead |

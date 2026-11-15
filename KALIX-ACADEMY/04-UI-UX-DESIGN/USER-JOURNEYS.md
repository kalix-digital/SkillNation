# User Journeys — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-UJ-001 |
| Title | User Journeys |
| Version | 1.0 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Product Owner |
| Classification | Internal — Confidential |
| Date | 15 November 2026 |
| Related | SN-UXDD-001, SN-UIS-001, SN-WF-001, SN-PRD-001 |

---

## 1. PURPOSE

This document maps end-to-end journeys across personas, naming each stage, decision, emotion and system touch
point. It is used to find gaps between modules and to derive test scenarios.

Journey IDs (SN-UJ-nnn) are referenced by the test catalogue.

---

## 2. JOURNEY INDEX

| ID | Journey | Persona | Release |
|---|---|---|---|
| SN-UJ-001 | Discover and start a free course | Amara (learner) | R1 |
| SN-UJ-002 | Buy a premium course | Amara | R3 |
| SN-UJ-003 | Unlock a restricted free course by referral | Amara | R4 |
| SN-UJ-004 | Complete a course and earn a certificate | Amara | R4 |
| SN-UJ-005 | Apply to become an instructor | Tunde | R2 |
| SN-UJ-006 | Author and publish a course | Tunde | R2 |
| SN-UJ-007 | Earn and withdraw income | Tunde | R3 |
| SN-UJ-008 | Moderate a course submission | Ngozi (admin) | R2 |
| SN-UJ-009 | Handle a failed payment | Ngozi + learner | R3 |
| SN-UJ-010 | Reconcile payouts at month end | Ifeanyi (finance) | R3 |
| SN-UJ-011 | Investigate suspected referral fraud | Ngozi | R4 |
| SN-UJ-012 | Refund a purchase | Ifeanyi + learner | R3 |

---

## 3. JOURNEY DETAIL

### SN-UJ-001 — Discover and start a free course

| Stage | Action | System | Emotion / risk |
|---|---|---|---|
| Awareness | Lands on home from social link | Renders hero, categories, featured courses | Curiosity; must load fast on mobile |
| Explore | Taps a category block | Catalogue filtered by category | Momentum; must not dead-end if few courses |
| Evaluate | Opens a course page | Shows curriculum outline, lesson count, instructor, "Free" | Trust; needs proof of substance |
| Commit | Taps "Enrol free" | If anonymous → register; if unverified → verify prompt | Friction point; keep fields minimal |
| Register | Enters name, email, password | Creates account, sends verification email | Email delay risk |
| Verify | Clicks email link | Verifies account, returns to course | Drop-off risk; offer in-app resend |
| Start | Lands on player, lesson 1 | Issues signed media URL, creates enrolment + entitlement | First win; video must start quickly |
| Progress | Watches and marks complete | Saves completion and position | Confidence that progress is safe |

**Success:** first lesson completed within the same session.
**Failure modes:** slow video, unclear verification, paywall confusion. Mitigations in Section 5.

### SN-UJ-002 — Buy a premium course

| Stage | Action | System |
|---|---|---|
| Intent | Opens paid course page | Shows price prominently, includes list |
| Decision | Reviews curriculum and instructor | Shows preview lessons where configured |
| Auth | Taps "Buy" | If not signed in → login preserving intent |
| Order | Confirms order | Creates order with server-computed amount and 30-min expiry |
| Pay | Redirected to provider | Provider checkout (card, transfer, USSD) |
| Return | Returns to platform | Shows "confirming payment" state and polls |
| Fulfil | Payment verified | Grants entitlement, appends ledger, sends receipt |
| Learn | Taps "Start learning" | Player opens with full access |

**Success:** entitlement granted and receipt visible within 30 seconds of provider confirmation.
**Failure modes:** abandoned checkout, provider timeout, duplicate webhook, price changed mid-flow.

### SN-UJ-003 — Unlock a restricted free course

| Stage | Action | System |
|---|---|---|
| Enrol | Taps "Enrol free" on a referral-restricted course | Creates enrolment; entitlement for preview chapters only |
| Understand | Reads the requirement card | Shows "Invite 5 people who verify their email" with progress bar |
| Share | Copies referral link or shares via device | Link includes code and course context |
| Track | Returns later | Shows clicks, registrations, qualified referrals |
| Qualify | A referred user verifies email | Qualification evaluated server-side; progress increments |
| Unlock | Threshold reached | Creates permanent entitlement, notifies, hides requirement |
| Learn | Continues course | All lessons accessible permanently |

**Success:** learner understands the requirement before enrolling and can see exact progress toward it.
**Failure modes:** referrals not qualifying (unclear rules), self-referral confusion, fraud.

### SN-UJ-004 — Complete a course and earn a certificate

| Stage | Action | System |
|---|---|---|
| Progress | Completes final lesson | Recomputes course progress to 100% |
| Conditions | Meets completion rule (all lessons, required quizzes) | Evaluates completion policy |
| Issue | Completion detected | Issues certificate with unique reference, generates document |
| Notify | Receives in-app and email notice | Links to certificate |
| Share | Opens certificate page | Shows verify link; public page exposes name, course, date only |

**Failure modes:** quiz not passed (must show what is needed), certificate generation failure (retry, not silent).

### SN-UJ-005 — Apply to become an instructor

| Stage | Action | System |
|---|---|---|
| Consider | Visits "Teach on SkillNation" | Explains commission, settlement, content expectations |
| Apply | Completes application | Validates required fields, stores revision |
| Wait | Sees status page with expected response time | Sends acknowledgement email |
| Outcome | Receives decision | Approved → instructor dashboard; changes requested → reason + edit; rejected → reason + reapply policy |

**Success:** applicant knows exactly what is expected and what happens next at every stage.

### SN-UJ-006 — Author and publish a course

| Stage | Action | System |
|---|---|---|
| Create | Creates course draft | Requires title and category to start |
| Structure | Adds chapters and lessons | Drag reorder, autosave, position maintenance |
| Content | Uploads video and resources | Validates type/size/duration; shows processing state |
| Price | Chooses free, referral-free or paid | Validates against admin price bounds |
| Review | Opens checklist | Lists blocking issues with links to fields |
| Submit | Submits for moderation | Locks curriculum editing, notifies moderators |
| Moderation | Receives decision | Approved → publish; changes requested → editable with notes |
| Publish | Publishes | Appears in catalogue, indexed for search |

**Failure modes:** lost work (autosave), upload failures (resumable or clear retry), rejection confusion (specific
reasons required).

### SN-UJ-007 — Earn and withdraw income

| Stage | Action | System |
|---|---|---|
| Sale | A learner buys the course | Ledger records sale, commission and earning (pending) |
| Visibility | Instructor opens earnings | Sees gross, commission, net, settlement date |
| Settlement | Holding period elapses | Earning becomes available |
| Request | Requests withdrawal above minimum | Validates balance and verified bank account, reserves funds |
| Review | Finance approves | Records decision and actor |
| Payout | Transfer executed | Records payout reference, marks paid, notifies |
| Statement | Reviews history | Shows every transaction with state |

**Success:** instructor can explain their balance from the transaction list alone.

### SN-UJ-008 — Moderate a course submission

| Stage | Action | System |
|---|---|---|
| Queue | Opens moderation queue | Sorted by age; shows submission metadata and history |
| Review | Opens preview | Inspects curriculum, sample lessons, pricing, thumbnail |
| Decide | Approves, rejects or requests changes | Reason mandatory for non-approval; decision recorded |
| Communicate | Instructor notified | Email plus in-app with reason |
| Publish | Approved course published per policy | Catalogue updated, search index refreshed |

### SN-UJ-009 — Handle a failed payment

| Stage | Actor | System |
|---|---|---|
| Report | Learner says payment failed | Support views order by reference/email |
| Diagnose | Admin inspects provider events | Timeline shows webhook receipt, verification lookup, outcome |
| Reconcile | Admin triggers verification | Server re-checks provider; fulfils if actually paid |
| Resolve | Entitlement granted or retry advised | Learner notified with clear next step |
| Record | Admin notes resolution | Audit entry recorded |

### SN-UJ-010 — Reconcile payouts at month end

| Stage | System |
|---|---|
| Export | Finance selects period |
| Compare | Report shows provider settlement total, ledger revenue, commission, payouts |
| Variance | Any mismatch is listed with affected orders |
| Investigate | Drill-down to order and provider event |
| Sign-off | Controller records reconciliation outcome and any adjustments |

### SN-UJ-011 — Investigate suspected referral fraud

| Stage | System |
|---|---|
| Signal | Daily scan flags a cluster (same network, burst signups, disposable domains) |
| Review | Admin opens attribution list with signals |
| Decide | Disqualify attributions, revoke unlocks, suspend accounts |
| Record | Every action audited with reason |
| Prevent | Thresholds or rules adjusted |

### SN-UJ-012 — Refund a purchase

| Stage | Actor | System |
|---|---|---|
| Request | Learner requests refund within policy | Validates window and consumption rule |
| Decide | Finance approves or rejects with reason | Records decision |
| Reverse | Refund processed | Provider refund, reversal ledger entries, instructor earning reversed |
| Access | Entitlement revoked per policy | Learner informed; progress retained |
| Notify | Both parties notified | Statements reflect reversal |

---

## 4. CROSS-JOURNEY SYSTEM TOUCHPOINTS

| Touchpoint | Journeys |
|---|---|
| Email verification | UJ-001, 003, 005 |
| Entitlement creation | UJ-001, 002, 003, 004 |
| Ledger entries | UJ-002, 006, 007, 010, 012 |
| Moderation | UJ-005, 006, 008 |
| Notifications | All |
| Audit log | UJ-008, 009, 010, 011, 012 |

---

## 5. FRICTION REGISTER AND MITIGATIONS

| Friction | Journeys | Mitigation |
|---|---|---|
| Email verification delay | 001, 003, 005 | In-app resend, clear status, allow browsing while unverified |
| Video start latency | 001, 002 | Adaptive streaming, preconnect to first frame, poster image |
| Unclear referral rules | 003 | State the rule before enrolment and show exact progress |
| Lost authoring work | 006 | Autosave every 5 s, explicit save indicator, draft restore |
| Payment uncertainty | 002, 009 | Polling with honest status, email confirmation, support path |
| Commission confusion | 007 | Per-transaction breakdown and plain-language summary |
| Rejection without clarity | 005, 006 | Mandatory reasons and specific fix guidance |
| Refund ambiguity | 012 | Policy shown at purchase and in the refund flow |

---

## 6. EMOTIONAL ARC TARGETS

| Journey | Start | Peak | End |
|---|---|---|---|
| UJ-001 | Curious | First lesson plays | "I can do this" |
| UJ-002 | Hesitant | Payment succeeds, receipt shown | "That was easy" |
| UJ-003 | Motivated | Threshold reached, unlock | "Inviting was worth it" |
| UJ-005 | Hopeful | Approval | "Now I can build something" |
| UJ-007 | Anxious about money | Payout received | "The platform pays" |

Design must remove uncertainty at the peak moments: show status, show amounts, show next step.

---

## 7. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Product Owner | | |
| | Design Lead | | |

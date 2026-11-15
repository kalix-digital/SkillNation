# Domain-Driven Design Model (DDD) — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-DDD-001 |
| Title | Domain-Driven Design Model |
| Version | 1.0 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 15 November 2026 |
| Related | SN-SAD-001, SN-SDD-001, SN-DBD-001, SN-SRS-001 |

---

## 1. PURPOSE

This document defines SkillNation's domain model: bounded contexts, aggregates, entities, value objects, domain
events and the ubiquitous language used across code, tests and documentation.

It exists so the same word means the same thing everywhere and so business invariants live in one place.

---

## 2. UBIQUITOUS LANGUAGE

| Term | Definition | Not to be confused with |
|---|---|---|
| **Account** | The person's identity in the platform (email, credentials, profile) | Enrolment |
| **Capability** | What an account may do (learn, teach) — expressed by roles and instructor status | Permission |
| **Student / Learner** | An account holding an enrolment or entitlement | Account |
| **Instructor** | An account with an approved instructor profile | Course creator role |
| **Course** | A publishable educational product with metadata, pricing and a curriculum | Chapter |
| **Curriculum** | The ordered chapters and lessons belonging to a course | Course content media |
| **Chapter** | A grouping of lessons within a course | Category |
| **Lesson** | The smallest learning unit; video, text, image or resource | Chapter |
| **Category** | Taxonomy value used for discovery | Chapter |
| **Enrolment** | A learner's registration in a course (relationship record) | Entitlement |
| **Entitlement** | The right to access a course's gated content, with a source and validity | Enrolment |
| **Preview** | Lesson access granted without an entitlement for a restricted free course | Free course |
| **Order** | A purchase intent for a paid course with an amount and state | Payment |
| **Payment** | The provider transaction that settles an order | Order |
| **Fulfilment** | Granting entitlement and recording ledger effects after verified payment | Payment |
| **Ledger entry** | An immutable financial record of a movement | Balance |
| **Earning** | An instructor's share of a sale, with a state (pending/available/withdrawn/reversed) | Payout |
| **Settlement** | The transition of earnings from pending to available after the holding period | Payout |
| **Withdrawal** | An instructor's request to move available earnings to a bank account | Payout |
| **Payout** | The executed transfer satisfying a withdrawal | Withdrawal |
| **Commission** | The platform's share of an instructor sale, captured per sale | Fee |
| **Referral click** | A recorded visit via a referral link | Qualified referral |
| **Attribution** | The binding of a new account to the referrer who introduced them | Click |
| **Qualified referral** | An attributed account meeting all qualification rules | Click |
| **Unlock** | The entitlement granted when a referral threshold is met | Preview |
| **Review** | A rating and comment by an entitled learner | Moderation note |
| **Moderation** | The staff decision approving, rejecting or requesting changes | Review |
| **Certificate** | A verifiable record of course completion | Completion |
| **Completion** | Meeting the course's completion conditions | Certificate |
| **Audit entry** | An immutable record of a privileged action | Log line |
| **Moderator** | Staff role that reviews content | Administrator |
| **Course Manager** | Staff role responsible for catalogue and content operations | Moderator |

---

## 3. BOUNDED CONTEXTS

```mermaid
flowchart LR
  ID[Identity & Access] --> CAT[Catalogue & Curriculum]
  CAT --> ENR[Enrolment & Entitlement]
  INS[Instructor Management] --> CAT
  ENR --> PAY[Payments]
  PAY --> LED[Ledger & Settlement]
  REF[Referral] --> ENR
  ENR --> ASM[Assessment]
  ENR --> CERT[Certification]
  ENR --> REV[Reviews]
  NOT[Notification] -.subscribes.-> PAY
  NOT -.subscribes.-> ENR
  ADM[Administration] -.operates.-> CAT
  ADM -.operates.-> PAY
  ANL[Analytics] -.reads.-> CAT
  ANL -.reads.-> PAY
```

| Context | Purpose | Core model | Key invariants |
|---|---|---|---|
| Identity & Access | Who the actor is and what they may do | Account, Profile, Role, Session | One account per email; suspended accounts cannot act |
| Instructor Management | Who may teach | InstructorApplication, InstructorProfile | Teaching requires approval; revocation archives courses |
| Catalogue & Curriculum | What is taught and sold | Course, Chapter, Lesson, Category, Pricing | Published courses are moderated and complete |
| Enrolment & Entitlement | Who may access what | Enrolment, Entitlement, Progress | Access requires entitlement; one enrolment per learner/course |
| Payments | How money is collected | Order, Payment, ProviderEvent, Refund | Amount computed server-side; fulfil once |
| Ledger & Settlement | How money is accounted and paid out | LedgerEntry, Earning, Withdrawal, Payout | Append-only; balances derived; approval before payout |
| Referral | How new accounts arrive | ReferralCode, Click, Attribution, QualifyingRule | Attribution immutable; one per account; self-referral refused |
| Assessment | How learning is tested | Quiz, Question, Attempt | Attempt limits and pass rules enforced per attempt |
| Certification | How completion is proven | Certificate, CompletionRule | One certificate per learner per course |
| Reviews | How quality is signalled | Review, Rating | Only entitled learners may review |
| Notification | How actors are informed | NotificationEvent, Delivery | Security events always delivered; retries bounded |
| Advertising | Where paid placements appear | Placement, Slot | Never inside paid lessons |
| Administration | How the platform is operated | StaffRole, Setting, AuditEntry | Privileged actions audited |
| Analytics | How performance is understood | Read-model projections | Read-only; no writes to operational tables |

---

## 4. AGGREGATES

### 4.1 Account (Identity context)

| Aspect | Detail |
|---|---|
| Root | `Account` |
| Entities | `Profile`, `RoleAssignment` |
| Value objects | `Email`, `PersonName`, `AccountStatus`, `AvatarRef` |
| Invariants | Email unique and normalised; status governs authentication; a user may hold several roles |
| Commands | Register, VerifyEmail, ChangePassword, UpdateProfile, Suspend, Reactivate |
| Events | `AccountRegistered`, `EmailVerified`, `PasswordChanged`, `AccountSuspended` |

### 4.2 InstructorProfile (Instructor context)

| Aspect | Detail |
|---|---|
| Root | `InstructorProfile` |
| Entities | `ApplicationRevision` |
| Value objects | `ExpertiseArea`, `ApprovalState`, `IdentityReference` |
| Invariants | One active application at a time; approval required before course creation; revocation requires reason |
| Commands | SubmitApplication, Approve, Reject, RequestChanges, Revoke |
| Events | `InstructorApplied`, `InstructorApproved`, `InstructorRejected`, `InstructorRevoked` |

### 4.3 Course (Catalogue context)

| Aspect | Detail |
|---|---|
| Root | `Course` |
| Entities | `Chapter`, `Lesson` |
| Value objects | `CourseTitle`, `CourseSlug`, `Price`, `LifecycleState`, `ModerationState`, `CurriculumOrder`, `MediaAssetRef`, `LessonType` |
| Invariants | Only valid transitions; submission requires completeness; published content cannot be hard-deleted; price within bounds; ownership fixed at creation (`platform` or `instructor`) |
| Commands | CreateCourse, UpdateMetadata, AddChapter, ReorderChapters, AddLesson, UpdateLesson, SetPrice, SubmitForReview, Approve, Reject, RequestChanges, Publish, Unpublish, Archive |
| Events | `CourseCreated`, `CourseSubmitted`, `CourseApproved`, `CourseRejected`, `CoursePublished`, `CourseUnpublished`, `CourseArchived` |

### 4.4 Enrolment (Enrolment context)

| Aspect | Detail |
|---|---|
| Root | `Enrolment` |
| Entities | `LessonProgress` |
| Value objects | `ProgressPercent`, `PlaybackPosition` |
| Invariants | One active enrolment per (learner, course); completion recorded once per lesson; progress derived from published lessons |
| Commands | Enrol, RecordCompletion, SavePosition, RecalculateProgress |
| Events | `LearnerEnrolled`, `LessonCompleted`, `CourseProgressUpdated`, `CourseCompleted` |

### 4.5 Entitlement (Enrolment context — separate aggregate)

| Aspect | Detail |
|---|---|
| Root | `Entitlement` |
| Value objects | `EntitlementSource`, `ValidityWindow`, `UnlockReason` |
| Invariants | Only created by an authorised use case; source always explicit; permanence for unlocks and purchases; revocation only for refund, admin action or fraud |
| Commands | Grant(source), Revoke(reason) |
| Events | `EntitlementGranted`, `EntitlementRevoked` |

> **Design note:** enrolment and entitlement are separate aggregates deliberately (SN-ADR-006). Enrolment
> expresses participation; entitlement expresses access. Referral previews create enrolment without entitlement.

### 4.6 Order (Payments context)

| Aspect | Detail |
|---|---|
| Root | `Order` |
| Entities | `PaymentAttempt`, `RefundRecord` |
| Value objects | `OrderReference`, `Money`, `OrderState`, `ProviderReference` |
| Invariants | Amount computed server-side from current price; state transitions monotonic; one fulfilment; refunds cannot exceed paid amount |
| Commands | CreateOrder, InitialisePayment, MarkPaid, Fulfil, Expire, Refund |
| Events | `OrderCreated`, `PaymentInitialised`, `PaymentVerified`, `OrderFulfilled`, `OrderRefunded`, `OrderExpired` |

### 4.7 LedgerAccount (Ledger context)

| Aspect | Detail |
|---|---|
| Root | `LedgerEntry` (append-only stream per account) |
| Value objects | `LedgerEntryType`, `Direction`, `AccountKind`, `Money`, `EntryReference` |
| Invariants | Entries immutable; each sale produces a balanced set; every entry references its source; reversal only references an existing entry |
| Commands | AppendSale, AppendCommission, AppendInstructorEarning, AppendRefundReversal, AppendPayout, AppendAdjustment |
| Events | `LedgerEntryAppended`, `EarningSettled`, `EarningReversed` |

### 4.8 Withdrawal (Ledger context)

| Aspect | Detail |
|---|---|
| Root | `Withdrawal` |
| Value objects | `WithdrawalState`, `BankAccountRef`, `PayoutReference` |
| Invariants | Amount ≤ available balance; minimum enforced; bank account verified; approval required; one payout per withdrawal |
| Commands | Request, Approve, Reject, RecordPayout, MarkFailed |
| Events | `WithdrawalRequested`, `WithdrawalApproved`, `WithdrawalRejected`, `WithdrawalPaid`, `WithdrawalFailed` |

### 4.9 ReferralAttribution (Referral context)

| Aspect | Detail |
|---|---|
| Root | `ReferralAttribution` |
| Entities | `ReferralClick` |
| Value objects | `ReferralCode`, `AttributionContext`, `QualificationState` |
| Invariants | One attribution per referred account; immutable after write; self-referral refused; qualification requires verification plus conditions |
| Commands | RecordClick, Attribute, Qualify, Disqualify, CountAndUnlock |
| Events | `ReferralClicked`, `ReferralAttributed`, `ReferralQualified`, `ReferralUnlocked` |

### 4.10 Certification (Certification context)

| Aspect | Detail |
|---|---|
| Root | `Certificate` |
| Value objects | `CertificateReference`, `CompletionSnapshot` |
| Invariants | One per (learner, course); issued only when completion rule is satisfied; reference unique and opaque |
| Commands | Issue, Verify |
| Events | `CertificateIssued` |

### 4.11 Review (Reviews context)

| Aspect | Detail |
|---|---|
| Root | `Review` |
| Value objects | `Rating` (1–5), `ReviewBody` |
| Invariants | One per learner per course; requires entitlement; moderated removal requires reason |
| Commands | Submit, Update, Remove |
| Events | `ReviewPublished`, `ReviewRemoved` |

---

## 5. DOMAIN EVENTS AND INTEGRATION

| Event | Publisher | Consumers | Effect |
|---|---|---|---|
| `AccountRegistered` | Identity | Notification, Referral, Analytics | Send verification; evaluate attribution |
| `EmailVerified` | Identity | Referral, Notification | Qualification evaluation |
| `InstructorApproved` | Instructor | Notification, Catalogue | Enable authoring, expose profile |
| `CoursePublished` | Catalogue | Notification, Analytics | Index in catalogue |
| `LearnerEnrolled` | Enrolment | Notification, Analytics | Send confirmation |
| `LessonCompleted` | Enrolment | Analytics, Certification | Progress; completion check |
| `CourseCompleted` | Enrolment | Certification, Notification | Issue certificate, notify |
| `PaymentVerified` | Payments | Ledger, Entitlement, Notification | Fulfilment transaction |
| `OrderFulfilled` | Payments | Notification, Analytics | Receipt |
| `OrderRefunded` | Payments | Ledger, Entitlement, Notification | Reversal, revoke if policy requires |
| `ReferralQualified` | Referral | Enrolment, Notification | Count toward unlock |
| `ReferralUnlocked` | Referral | Enrolment, Notification | Grant permanent entitlement |
| `EarningSettled` | Ledger | Notification, Analytics | Earnings become available |
| `WithdrawalRequested` | Ledger | Notification, Admin | Review queue |
| `WithdrawalPaid` | Ledger | Notification, Analytics | Statement update |

Events are delivered in-process through a dispatcher; side effects that must survive failure are written to an
outbox table and processed by the job runner.

---

## 6. CONTEXT MAPPING

| Upstream | Downstream | Pattern | Rule |
|---|---|---|---|
| Identity | All contexts | Shared kernel on `AccountId` | Reference only, no data duplication |
| Catalogue | Enrolment | Published language (course projection) | Enrolment reads a read-only course projection |
| Instructor | Catalogue | Customer/supplier | Instructor approval enables authoring |
| Payments | Ledger | Customer/supplier with transactional contract | Ledger append occurs inside the same transaction |
| Payments | Enrolment | Customer/supplier | Entitlement creation only inside fulfilment transaction |
| Referral | Enrolment | Customer/supplier | Unlock creates entitlement with source `referral` |
| Enrolment | Certification | Event-driven | Completion event triggers issue attempt |
| Notification | All | Conformist consumer | Consumes events, never mutates operational state |
| Analytics | All | Read-only projections | No write access |

---

## 7. AGGREGATE DESIGN RULES

1. One transaction modifies one aggregate, except where an explicit transactional contract exists (payment
   fulfilment modifies Order, Entitlement and Ledger together because they must not diverge).
2. Cross-aggregate references use identifiers only, never object graphs.
3. Invariants that span aggregates are enforced by a domain service (for example `AccessPolicy`,
   `CommissionCalculator`, `QualificationPolicy`).
4. Every state change emits exactly one domain event describing the business fact.
5. Value objects are immutable and validated at construction.

---

## 8. DOMAIN SERVICES

| Service | Responsibility |
|---|---|
| `AccessPolicy` | Decides whether an actor may access a lesson given entitlement, preview and course state |
| `CommissionCalculator` | Computes platform commission and instructor share from price and configured rate |
| `SettlementPolicy` | Determines when an earning becomes available |
| `QualificationPolicy` | Determines whether an attributed referral qualifies |
| `CompletionPolicy` | Determines whether a learner has completed a course |
| `PricingPolicy` | Validates price against bounds and currency |
| `ModerationPolicy` | Validates lifecycle transitions and submission completeness |

Each is pure and unit tested with boundary cases.

---

## 9. ANTI-CORRUPTION LAYERS

| External system | ACL responsibility |
|---|---|
| Payment provider | Translate provider statuses, event payloads and reference formats into internal `Payment`, `PaymentVerified` concepts |
| Streaming provider | Translate asset ids into internal `MediaAssetRef` and produce signed URLs |
| Auth provider | Translate provider user and session into internal `Account` and `Session` |
| Email provider | Translate template + data into provider payloads; map delivery statuses |

No provider-specific field name appears outside its adapter.

---

## 10. MODEL EVOLUTION RULES

- New context → new module folder and schema; never extend an unrelated context's tables.
- New aggregate → must have an identified invariant; otherwise it is a value object or projection.
- New event → named in the past tense, describing a business fact, and recorded here before implementation.
- Language changes → update this document first; code follows documentation, never the reverse.

---

## 11. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Technical Lead | | |
| | Product Owner | | |

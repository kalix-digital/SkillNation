# Market Requirements Document (MRD) — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-MRD-001 |
| Title | Market Requirements Document |
| Version | 1.0 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Product Owner (Kalix Digital Solutions) |
| Classification | Internal — Confidential |
| Date | 15 November 2026 |
| Related | SN-BRD-001, SN-BM-001, SN-PRD-001, SN-RDM-001 |

---

## 1. PURPOSE

The MRD describes the market SkillNation enters, the segments it serves, the competitive alternatives available
to those segments, and the requirements the product must satisfy to win share. It is the commercial counterpart
to the [BRD](BRD.md) and constrains the [PRD](PRD.md).

> **Status note:** market sizing figures below are planning estimates pending validation. They are labelled as
> estimates and must not be presented externally as researched facts until the validation tasks in Section 8
> are complete.

---

## 2. MARKET DEFINITION

| Dimension | Definition |
|---|---|
| Category | Online education / digital skills training |
| Geography | Nigeria (launch); West Africa and diaspora later |
| Buyer types | Individual learners (B2C), independent instructors (supply side), employers (later) |
| Formats in scope | Self-paced structured video and text courses with assessment |
| Formats out of scope | Live cohort classes, degree programmes, corporate LMS deployments (later) |

### 2.1 Demand drivers

- Growth in remote and digital work increasing demand for demonstrable skills.
- High youth unemployment and underemployment pushing self-directed skill acquisition.
- Smartphone penetration and cheaper data making mobile learning viable.
- Employers increasingly accepting portfolio and certificate evidence.
- Creators monetising expertise through online teaching.

### 2.2 Supply drivers

- Large population of practitioners in design, development, marketing and business skills willing to teach.
- Existing social-media audiences that can be converted into course customers.
- Low barrier to publishing when infrastructure is provided.

### 2.3 Market frictions SkillNation must solve

| Friction | Consequence | Product requirement |
|---|---|---|
| Price sensitivity | Few can pay upfront for large programmes | Free entry courses, low-price premiums |
| Payment habits | Card failure rates are high; transfers and USSD favoured | Multiple local payment methods |
| Connectivity | Video streaming is unreliable on mobile data | Adaptive streaming, text-first lesson support |
| Trust | Many "trainers" lack verifiable credibility | Instructor profiles, moderation, reviews |
| Proof of learning | Certificates are informally issued and unverifiable | Verifiable certificate references |
| Instructor monetisation | No simple payout route | Ledger, settlement, bank transfer payouts |

---

## 3. MARKET SEGMENTS

### 3.1 Learner segments

| Segment | Description | Size (est.) | Willingness to pay | Primary need |
|---|---|---|---|---|
| Career starters | 18–26, students and graduates seeking first digital role | High | Low–medium | Affordable structured entry courses |
| Career switchers | 25–35, employed in other fields | Medium | Medium | Fast, job-relevant practical skills |
| Upskilling professionals | 25–40, already in digital roles | Medium | High | Advanced specialisation |
| Small-business owners | 25–45, running ventures | Medium | Low–medium | Marketing, sales, operations skills |
| Diaspora learners | Nigerians abroad | Low–medium | High | Local-context skills and credentials |

### 3.2 Supply segments

| Segment | Description | Motivation |
|---|---|---|
| Established practitioners | 5+ years experience, some audience | Additional income, personal brand |
| Emerging creators | 1–4 years experience, teaching informally | Structure, payments, credibility |
| Training businesses | Small agencies and bootcamps | Distribution beyond their own audience |
| Institutional trainers | Corporate trainers | Reach; later a corporate channel |

---

## 4. LAUNCH CATEGORY STRATEGY

Launch catalogue concentrates on four categories drawn from the supplied visual reference and observed demand:

| Category | Why it launches first | Typical price band (proposed) |
|---|---|---|
| UI/UX Design | High demand, portfolio-based outcomes | ₦5,000 – ₦25,000 |
| Web Development | Highest volume demand, strong instructor supply | ₦8,000 – ₦40,000 |
| Digital Marketing | Broad business relevance, low equipment barrier | ₦5,000 – ₦20,000 |
| Practical Learning (business, productivity, freelancing) | Captures non-technical learners and entrepreneurs | ₦3,000 – ₦15,000 |

Additional categories (data, finance, languages, design tools) are added after launch based on demand signals.

---

## 5. COMPETITIVE LANDSCAPE

Alternatives available to the target segments:

| Alternative | Strength | Weakness relative to SkillNation |
|---|---|---|
| Global marketplaces (Udemy, Coursera) | Huge catalogue, brand trust | Priced in USD; payment friction; little Nigerian context; weak local instructor economics |
| Local digital-skills academies | Local relevance, cohort support | Single-academy catalogue; not a marketplace; limited instructor earning |
| YouTube and free content | Zero cost, huge volume | No structure, no progress, no credential, no accountability |
| Social-media course sellers (WhatsApp/Telegram) | Cheap to start, direct relationship | No payment protection, no delivery tooling, no verification, high fraud |
| One-to-one tutoring | Personal attention | Expensive; not scalable; inconsistent |
| Employer training programmes | Funded | Narrow access |

### 5.1 SkillNation positioning statement

> For Nigerians who want practical digital skills and for practitioners who want to teach, SkillNation is a
> single learning ecosystem where free and premium courses, credible instructors, verified progress and real
> earnings coexist — unlike global marketplaces that ignore local payment and pricing reality, or social-media
> course selling that offers no protection or structure.

### 5.2 Competitive requirements this creates

| ID | Market requirement | Product response |
|---|---|---|
| MR-01 | Prices in Naira with local payment methods | SN-FR-070…076 |
| MR-02 | Free entry point for price-sensitive learners | SN-FR-041, referral unlocking |
| MR-03 | Instructor credibility signals | Moderation, profiles, reviews |
| MR-04 | Mobile-first, bandwidth-tolerant delivery | SN-NFR-001, SN-NFR-008 |
| MR-05 | Verifiable completion proof | Certificate system |
| MR-06 | Transparent instructor economics | Ledger and earnings views |
| MR-07 | Protection from piracy for paid content | Signed streaming, terms |
| MR-08 | Low-cost acquisition | Referral engine, free courses, ads in free areas |
| MR-09 | Local-language and local-context content | Instructor sourcing, category curation |
| MR-10 | Trust in payments and refunds | Verified payments, published refund policy |

---

## 6. PRICING AND PACKAGING REQUIREMENTS

| Requirement | Detail |
|---|---|
| Currency | NGN only at launch; currency stored per price |
| Price points | Low entry prices on flagship courses; instructor courses within admin-defined bounds |
| Free tier | Free courses permanently available; referral-restricted free courses for acquisition |
| Commission | Configurable platform share on instructor sales (proposed 20%) |
| Discounts | Not in R1–R3 (deferred; Group A business question) |
| Subscriptions | Not at launch (Group A5) |
| Refunds | Published policy, proposed 7-day window with consumption limits |

---

## 7. GO-TO-MARKET REQUIREMENTS

| # | Requirement | Timing |
|---|---|---|
| GTM-1 | Flagship platform-owned courses available at launch in all four categories | R1 |
| GTM-2 | Instructor recruitment pipeline with a small beta cohort | R2 |
| GTM-3 | Referral links usable by learners and instructors for acquisition | R4 |
| GTM-4 | Course pages optimised for sharing (metadata, social preview) | R1 |
| GTM-5 | Email capture from free enrolment for lifecycle marketing | R1 |
| GTM-6 | Reviews visible on course pages to build trust | R4 |
| GTM-7 | Certificate verification page shareable by graduates | R4 |
| GTM-8 | Advertising in free areas as a secondary revenue channel | R4 |

---

## 8. MARKET VALIDATION TASKS

Before pricing and category commitments are locked:

1. Interview 10–15 prospective learners on price sensitivity and payment preference.
2. Interview 5–10 prospective instructors on commission tolerance and content production ability.
3. Validate search demand per category using keyword volume tools.
4. Test two price points on one flagship course landing page before full launch.
5. Confirm payment-method mix expectations with the chosen provider.
6. Review two competitor catalogues for price bands and curriculum depth.

Outputs feed the [Business Model](BUSINESS-MODEL.md) assumptions and the
[Decision Register](../10-PROJECT-CHANGE-AND-RELEASE-LOGS/DECISION-REGISTER.md).

---

## 9. MARKET RISKS

| Risk | Indicator | Response |
|---|---|---|
| Price sensitivity suppresses conversion | Paid conversion below threshold | Lower entry price points, bundles, referral incentives |
| Insufficient instructor supply | Application volume low | Kalix-produced content fills catalogue; recruitment incentives |
| Global marketplace price anchoring | Learners compare USD prices | Emphasise local relevance, payment ease, certificates, support |
| Payment failure rates | Checkout abandonment | Multiple methods, retry UX, provider monitoring |
| Content piracy | Unauthorised re-uploads | Signed URLs, watermarking, takedown process |
| Category saturation | Falling demand in one category | Rotate category investment; add categories per demand data |

---

## 10. SUCCESS MEASURES (12 MONTHS POST-LAUNCH, PROPOSED)

| Measure | Target (proposed) | Note |
|---|---|---|
| Registered learners | Set after validation | Depends on marketing budget |
| Free → premium conversion | 3–7% | Benchmark range for freemium education |
| Instructor applications | ≥ 50 | Supply pipeline health |
| Approved instructors with published course | ≥ 20 | Marketplace credibility |
| Course completion rate | ≥ 25% | Content and UX quality |
| Refund rate | ≤ 5% of paid orders | Quality and payment integrity |
| Repeat purchase rate | ≥ 15% | Catalogue depth |
| Organic/referral share of registrations | ≥ 30% | Acquisition efficiency |

Targets are proposals pending sponsor approval and are tracked in the
[PRD](PRD.md) and [Analytics](../05-FUNCTIONAL-SPECIFICATIONS/OTHER-MODULES.md).

---

## 11. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Product Owner | | |
| | Project Sponsor | | |

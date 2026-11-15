# Wireframe Specifications — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-WF-001 |
| Title | Wireframe Specifications |
| Version | 1.0 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Design Lead |
| Classification | Internal — Confidential |
| Date | 15 November 2026 |
| Related | SN-UIS-001, SN-DS-001, SN-UXDD-001 |

---

## 1. HOW TO READ THIS DOCUMENT

Wireframes are specified as low-fidelity ASCII layouts plus element inventories. They define structure, hierarchy
and responsive behaviour — not final visual styling, which comes from the [Design System](DESIGN-SYSTEM.md).

Grid: 12 columns, 24 px gutter, max content width 1180 px.

---

## 2. HOME (DESKTOP ≥ 1024 px)

```
┌──────────────────────────────────────────────────────────────────────────┐
│ SkillNation.        Home  Categories  Courses  Blog        [ Sign Up ]    │
├──────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  Investing in Knowledge              ┌──────────────────────────────┐    │
│  and                                  │  ┌ 175K  Lessons completed ┐ │    │
│  Your Future                          │  │                         │ │    │
│                                       │  │      (orange circle)    │ │    │
│  Learn practical skills from          │  │        [ photo ]        │ │    │
│  Nigerian instructors, or turn        │  │                         │ │    │
│  your expertise into a course.        │  │  ┌ Learning Chart ────┐ │ │    │
│                                       │  │  │ ▁▃▂▄▆█            │ │ │    │
│  [ Start Learning ]  │  50+   1M+     │  └──┴────────────────────┴─┘ │    │
│                      │  Courses Learners                             │    │
├──────────────────────────────────────────────────────────────────────────┤
│  Browse Top Essential Career Courses                                     │
│  ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐   (◯↑)                     │
│  │  UI/UX │ │  Web   │ │Digital │ │Practical│  Browse All                │
│  │ Design │ │  Dev   │ │Marketing│ │Learning │                           │
│  └────────┘ └────────┘ └────────┘ └────────┘                            │
├──────────────────────────────────────────────────────────────────────────┤
│  Featured courses  (cards ×3–4)                                          │
├──────────────────────────────────────────────────────────────────────────┤
│  SkillNation.   Learn. Create. Teach. Earn.        © 2026 Kalix          │
└──────────────────────────────────────────────────────────────────────────┘
```

**Element inventory**

| Zone | Elements |
|---|---|
| Header | Wordmark (22/800), 4 nav links (15 px), primary pill CTA |
| Hero left | H1 (64/800, "Your Future" in violet), 2-line support paragraph, primary pill, vertical divider, two stat blocks (number 28/800, label 12 muted) |
| Hero right | Rounded 44 px surface card 1:1, concentric hairline rings, orange radial circle, learner photo tile, floating stat card (top-left overlap), floating chart card (bottom-left overlap), two orange dots (top-right) |
| Category section | H2 (30/800, max 2 lines), 4 gradient blocks 3:4 with icon tile, title and hairline divider, circular "Browse All" button with arrow and label |
| Featured | Course cards, 4-up desktop |
| Footer | Wordmark, tagline, policy links, copyright |

**Mobile (< 480 px):** header collapses to wordmark + menu button; hero stacks with H1 42/800; hero visual below
text at full width; stats side by side under CTA; category blocks become a 2×2 grid; "Browse All" centres below.

---

## 3. CATALOGUE (DESKTOP)

```
┌──────────────────────────────────────────────────────────────────────────┐
│ Header                                                                   │
├──────────────────────────────────────────────────────────────────────────┤
│  All courses                                                             │
│  [ Search courses…            ]  [Category ▾] [Price ▾] [Sort ▾]         │
│  Chips: All  UI/UX  Web Dev  Digital Marketing  Practical Learning       │
├──────────────────────────────────────────────────────────────────────────┤
│  ┌──────────────┐ ┌──────────────┐ ┌──────────────┐ ┌──────────────┐    │
│  │  thumbnail   │ │  thumbnail   │ │  thumbnail   │ │  thumbnail   │    │
│  │  [Free]      │ │  ₦12,000     │ │  [Free]      │ │  ₦8,000      │    │
│  │  Title       │ │  Title       │ │  Title       │ │  Title       │    │
│  │  ★4.6 · 24L  │ │  ★4.8 · 31L  │ │  ★4.4 · 18L  │ │  ★4.7 · 42L  │    │
│  │  Instructor  │ │  Instructor  │ │  Instructor  │ │  Instructor  │    │
│  └──────────────┘ └──────────────┘ └──────────────┘ └──────────────┘    │
│                        [ Load more ]                                     │
└──────────────────────────────────────────────────────────────────────────┘
```

| Zone | Behaviour |
|---|---|
| Search | Debounced 300 ms, clears with an ×, preserves other filters |
| Chips | Single-select category; horizontally scrollable on mobile |
| Filters | Sheets on mobile with "Apply" and "Clear all" |
| Grid | 4/3/2/1 columns by breakpoint; skeleton 8 cards on load |
| Empty | Icon, message, "Clear filters" button, suggested categories |

---

## 4. COURSE DETAIL (DESKTOP)

```
┌──────────────────────────────────────────────────────────────────────────┐
│ Header                                                                   │
├───────────────────────────────────────┬──────────────────────────────────┤
│  UI/UX Design  ·  Beginner             │  ┌────────────────────────────┐  │
│  UI/UX Design Foundations              │  │  ₦10,000  or  Free          │  │
│  From research to interface            │  │  [ Enrol / Buy now ]        │  │
│  ★4.6 (128) · 24 lessons · 5h 20m      │  │  ✓ 24 lessons               │  │
│                                        │  │  ✓ Downloadable resources   │  │
│  ┌──────────────┐  [photo]             │  │  ✓ Certificate (R4)         │  │
│  │  promo media │                      │  │  ✓ Lifetime access          │  │
│  └──────────────┘                      │  │  7-day refund policy        │  │
│                                        │  └────────────────────────────┘  │
│  What you will learn (bullets)         │                                  │
│  ┌───────────────────────────────────┐ │                                  │
│  │ Chapter 1 · Foundations      (4)  │ │                                  │
│  │  ▸ Lesson 1  [Preview]   6:12     │ │                                  │
│  │  ▸ Lesson 2  🔒          8:40     │ │                                  │
│  │ Chapter 2 · Research         (5)  │ │                                  │
│  └───────────────────────────────────┘ │                                  │
│  Instructor card · Reviews (R4)        │                                  │
└──────────────────────────────────────────────────────────────────────────┘
```

| Zone | Notes |
|---|---|
| Price panel | Sticky 96 px from top; shows access type before any click; changes CTA by state (Enrol / Buy / Continue / Unlock) |
| Curriculum | Accordion; locked lessons show lock icon; preview badge; durations |
| Trust block | Refund policy line and support link under CTA |

---

## 5. LEARNER DASHBOARD

```
┌──────────┬───────────────────────────────────────────────────────────────┐
│ Sidebar  │  Top bar: [search]                    🔔  (avatar)            │
│          ├───────────────────────────────────────────────────────────────┤
│ Dashboard│  Welcome back, Amara                                          │
│ My Learn.│  ┌─────────────────────────────────────────────────────────┐  │
│ Explore  │  │ Continue: UI/UX Foundations · Chapter 2 · Lesson 4      │  │
│ Referrals│  │ ████████░░░░░░  52%                    [ Resume ]       │  │
│ Profile  │  └─────────────────────────────────────────────────────────┘  │
│          │  My courses                                                   │
│          │  ┌────────┐ ┌────────┐ ┌────────┐                            │
│          │  │ card   │ │ card   │ │ card   │                            │
│          │  └────────┘ └────────┘ └────────┘                            │
│          │  Recommended free courses                                     │
└──────────┴───────────────────────────────────────────────────────────────┘
```

Mobile: bottom tab bar; "Continue learning" card becomes the first full-width block; search moves to a sheet.

---

## 6. COURSE PLAYER (DESKTOP)

```
┌──────────────────────────────────────────────────────────────────────────┐
│ ← Back to course                          Progress: 52%  ███████░░░░     │
├───────────────────────────────────┬──────────────────────────────────────┤
│                                   │  Curriculum                          │
│        VIDEO (16:9)               │  ▾ Chapter 1 · Foundations           │
│                                   │    ✓ Lesson 1                        │
│  ▶  ─────────●────────  12:04/   │    ▶ Lesson 2  (current)             │
│  1×  🔊  ⛶                        │  ▸ Chapter 2 · Research              │
│                                   │                                      │
├───────────────────────────────────┤  ── Notes / Resources / Overview ──  │
│  Lesson 2: Wireframing basics     │  Resources:                          │
│  Description text…                │   ⬇ wireframe-template.fig           │
│  [ Mark complete ] [ Next → ]     │                                      │
└───────────────────────────────────┴──────────────────────────────────────┘
```

| Zone | Notes |
|---|---|
| Player | No video download affordance; signed URL refresh handled silently |
| Curriculum | Completion ticks; current item highlighted |
| Paywall | Overlay on gated lessons with price/requirement and CTA |
| Mobile | Video pinned top, curriculum in a sheet, large next/previous buttons |

---

## 7. INSTRUCTOR — COURSE EDITOR

```
┌──────────┬───────────────────────────────────────────────────────────────┐
│ Sidebar  │  Draft · Untitled course              Saved 2s ago   [Submit] │
│          ├───────────────────────────────────────────────────────────────┤
│ Overview │  Basics | Curriculum | Content | Pricing | Review             │
│ Courses  │                                                               │
│ Students │  Title        [                              ]                │
│ Earnings │  Subtitle     [                              ]                │
│          │  Category     [ UI/UX Design ▾ ]   Level [ Beginner ▾ ]       │
│          │  Description  [                              ]                │
│          │  Outcomes     + Add outcome                                   │
│          │                                                               │
│          │  Checklist: ⚠ thumbnail missing · ⚠ 1 empty chapter             │
└──────────┴───────────────────────────────────────────────────────────────┘
```

| Tab | Contents |
|---|---|
| Basics | Title, subtitle, category, level, language, description, outcomes, thumbnail |
| Curriculum | Chapter/lesson list with drag handles, add buttons, inline rename |
| Content | Lesson editor with type selector, media upload with progress, resource attach |
| Pricing | Access type radio (free / referral-free / paid), price input with bounds, referral threshold |
| Review | Validation checklist, moderation notes, submit button |

Rules: submission disabled while blocking issues exist; every issue links to its field; autosave indicator always
visible.

---

## 8. CHECKOUT

```
┌──────────────────────────────────────────────────────────────────────────┐
│  Order summary                                                           │
│  ┌────────────────────────────────────────────────────────────────────┐  │
│  │ UI/UX Design Foundations                                           │  │
│  │ Subtotal                                ₦10,000                    │  │
│  │ Total                                   ₦10,000                    │  │
│  └────────────────────────────────────────────────────────────────────┘  │
│  [ Pay ₦10,000 ]        Secured by provider · 7-day refund policy        │
└──────────────────────────────────────────────────────────────────────────┘

Confirming payment…
  We are verifying your payment with the provider. This usually takes a few
  seconds. You can safely leave this page — we will email your receipt.
  [ Check again ]
```

---

## 9. ADMIN — MODERATION QUEUE

```
┌──────────┬───────────────────────────────────────────────────────────────┐
│ Sidebar  │  Courses › Moderation        [ All ▾ ] [ Search… ]            │
│          ├───────────────────────────────────────────────────────────────┤
│ Overview │  ┌─────────────────────────────────────────────────────────┐  │
│ Users    │  │ UI/UX Foundations · Tunde A. · submitted 2d ago         │  │
│ Instruct.│  │ 24 lessons · ₦10,000 · [ Preview ] [ Approve ] [ ⋯ ]    │  │
│ Courses  │  └─────────────────────────────────────────────────────────┘  │
│ Orders   │  ┌─────────────────────────────────────────────────────────┐  │
│ Withdraw.│  │ Digital Marketing 101 · Ada O. · submitted 3d ago       │  │
│ Settings │  └─────────────────────────────────────────────────────────┘  │
└──────────┴───────────────────────────────────────────────────────────────┘
```

Decision dialog requires: decision, reason (mandatory unless approved), notify-instructor checkbox.

---

## 10. ADMIN — WITHDRAWAL QUEUE

```
┌──────────────────────────────────────────────────────────────────────────┐
│  Withdrawals › Pending                            [ Period ▾ ] [Export]  │
│  ┌────────────────────────────────────────────────────────────────────┐  │
│  │ Tunde A.  ·  ₦80,000  ·  GTBank ••••4821 (verified)  ·  1d ago     │  │
│  │ Balance ₦120,000 · [ View ledger ] [ Approve ] [ Reject ]          │  │
│  └────────────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────────┘
```

Approval dialog requires confirmation of bank details and records the payout reference.

---

## 11. WIREFRAME COVERAGE CHECKLIST

| Screen | R1 | R2 | R3 | R4 |
|---|---|---|---|---|
| Home | ✔ | | | |
| Catalogue | ✔ | | | |
| Course detail | ✔ | | | |
| Auth screens | ✔ | | | |
| Dashboard | ✔ | | | |
| Player | ✔ | | | |
| Static pages | ✔ | | | |
| Instructor application | | ✔ | | |
| Course editor | | ✔ | | |
| Instructor analytics | | ✔ | | |
| Checkout and receipts | | | ✔ | |
| Earnings and withdrawals | | | ✔ | |
| Admin moderation | | ✔ | | |
| Admin withdrawals and ledger | | | ✔ | |
| Referrals and unlocks | | | | ✔ |
| Certificates | | | | ✔ |
| Reviews | | | | ✔ |

---

## 12. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Design Lead | | |
| | Product Owner | | |

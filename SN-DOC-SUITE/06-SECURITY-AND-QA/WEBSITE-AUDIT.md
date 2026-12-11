# SN-WEB-001 — Website audit: function, links, UI and content

| Field | Value |
|---|---|
| Document | SN-WEB-001 v1.0 |
| Date | 11 December 2026 |
| Scope | Every public route, every learner, instructor and admin surface, the navigation of all three shells, every internal link, page titles, and learner-facing copy |
| Authority | [SN-UIS-001](../04-UI-UX-DESIGN/UI-SPECIFICATION.md) §2–§7, [SN-A11Y-001](ACCESSIBILITY-EVIDENCE.md), [SN-MOD-001](../02-PRODUCT-AND-BUSINESS/PRD.md), [SN-FS-REF-001](../05-FUNCTIONAL-SPECIFICATIONS/REFERRAL-SYSTEM.md) F02/F03/F08, [SN-ORD-001](../09-IMPLEMENTATION-ROADMAP/P11-1-ORDERS-CHECKOUT-PLAN.md) §4.7 D7 |
| Roadmap step | P8-9 |
| Result | 16 defects found and fixed; 8 items left open for the Product Owner |

---

## 1. Method

Two halves, run against the deployed site (`https://skillnation-v1.vercel.app`) before any change, and
against the source tree.

**Browser half.** Headless Chromium visited all 15 public routes — `/`, `/courses`, four course pages,
`/about`, `/contact`, `/help`, `/teach`, `/terms`, `/privacy`, `/refunds`, `/login`, `/register`,
`/forgot-password`, `/reset-password`, `/verify`, `/instructors/[slug]` — and:

1. recorded the HTTP status, the `<title>`, the `h1` and `h2` outline, the visible text and every
   `a[href]` on each page;
2. requested every unique internal link found (30 of them) and recorded its status;
3. repeated seven pages at a 360 px viewport and measured `scrollWidth` against `clientWidth`;
4. opened the mobile menu, read its links, pressed Escape, and checked the body scroll lock is released.

**Source half.** Every route file under `app/` (49 pages) and every component under `components/`
(46 files) was read for: a destination that does not exist, two controls that point at one place, a
page without its own title, copy that contradicts the shipped build, a developer label in
learner-facing text, and a guard that does not match the console's role table.

**Not in scope of the browser half.** No account credentials were supplied, so the signed-in
surfaces (`/dashboard`, `/profile`, `/referrals`, `/unlocks`, `/instructor/*`, `/admin/*`) were read
in source only. The production database was not written to. Nothing was deployed.

---

## 2. What the browser half measured

| Check | Result |
|---|---|
| Public routes reachable | 15 of 15 answer `200` |
| Internal links on public pages | 30 unique; 29 answer `200`, `/instructor/apply` answers `307` to `/login?next=/instructor/apply` as designed |
| Mobile 360 px overflow | none on `/`, `/courses`, a course page, `/contact`, `/teach`, `/terms`, `/login` (`scrollWidth == clientWidth`) |
| Mobile menu | opens with 6 page links plus Sign up and Log in, locks body scroll, closes on Escape and releases the lock |
| Page titles | `/courses` and all three password/verification pages carried the site-wide default title instead of their own |
| Copy that contradicted the build | `/teach` still said earnings and withdrawals "arrive with the marketplace increment"; the admin overview said revenue "arrives with payments in R3"; the earnings footnote cited "(R3)" |

The catalogue at the time held 9 courses, all free, one of them a test record (§5 O1).

---

## 3. Defects found and fixed

| ID | Page / surface | Defect | Fix |
|---|---|---|---|
| F01 | `/courses` | No `metadata` export, so the catalogue shared the site's default title, description and canonical with every filtered view | Added title, description, canonical and Open Graph tags in `app/(public)/courses/page.tsx` |
| F02 | `/forgot-password`, `/reset-password`, `/verify` | Client pages cannot export `metadata`, so all three served the default title | Added a small `layout.tsx` per route with a title and `robots: noindex` |
| F03 | `/login` | The form always pushed `/`, so a visitor sent to `/login?next=/referrals` landed on the home page after signing in | The form reads `next` and follows it only when it is a local path (`/` prefix, not `//`) |
| F04 | Course page, signed out | "Sign in to enrol" linked to `/login` with no `next`, so the visitor lost the course | Link now carries `?next=/courses/{slug}` |
| F05 | Learner sidebar and mobile tabs | "Dashboard" and "My Learning" both pointed at `/dashboard`; the bottom bar's "Home" and "My Learning" did too | "My Learning" now opens `/dashboard#my-courses`, and the dashboard's course section carries that anchor |
| F06 | Home hero | Both buttons opened `/courses`, against SN-UIS-001 §3.1 (primary "Start Learning", secondary "Teach on SkillNation") | Secondary button is now "Teach on SkillNation" → `/teach` |
| F07 | Referral share link | The link was built from `NEXT_PUBLIC_SITE_URL` and could render as `/?ref=CODE`; no public page outside a course page recorded the click or kept the code | Link uses `getSiteUrl()`; a new `ReferralEntry` in the public layout records `?ref=` clicks on every public page except course pages, which keep their own capture (F02/F03) |
| F08 | Course card | A referral-gated course wore the same "Free" pill as a free course, against F08 | Card shows "Referrals" for `free_referral` |
| F09 | Course page, paid course, payments off | With the Buy control suppressed the page fell through to the free "Enrol for free" button (D7 says a paid price stays read-only) | The page shows "Paid enrolment is not open yet. This course is not on sale." |
| F10 | Course page, earnings page | Learner-facing text carried roadmap labels: "Certificate on completion (R4)" and "…the rest of the finance work (R3)" | Labels removed; the includes list now states the course duration in place of the roadmap code |
| F11 | `/teach` | Said earnings, balances and withdrawals had not arrived, while `/instructor/earnings` and `/instructor/withdrawals` are built | Rewritten to describe the instructor area and the finance review of each withdrawal, with no payout date promised |
| F12 | Admin overview | "Revenue and payouts arrive with payments in R3" | Points to Orders and the Ledger, which read their own source rows |
| F13 | Course page, instructor profile | The instructor name was plain text, and `/instructors/[slug]` had no title or canonical | The name links to the profile page; the profile has `generateMetadata` with a description and Open Graph tags, and stays `noindex` for a missing profile |
| F14 | Four auth screens | `/login`, `/register` and the three reset/verify pages had no `main` landmark; the reset and verify pages had no wordmark either | `FormShell` renders `<main>`; the reset-request, new-password and verification pages now use it, so all six auth screens share one shell |
| F15 | `/reset-password` | Opening it without a token showed a form that could only fail on submit | Shows "This reset link is missing its token" with a link to request a new one |
| F16 | `/admin/categories`, `/admin/audit` | The layout admits every staff role, but these two pages did not check their own area, so a moderator could open the taxonomy console | Both now redirect to `/admin?error=forbidden` when the area's roles do not include the caller |

Files touched: `components/auth/login-form.tsx`, `components/auth/form-shell.tsx`,
`components/catalogue/enrol-button.tsx`, `components/catalogue/course-card.tsx`,
`components/shells/learner-nav.tsx`, `components/learner/referral-capture.tsx`,
`components/learner/referral-entry.tsx` (new), `app/(auth)/{forgot-password,reset-password,verify}/page.tsx`
and their three new `layout.tsx`, `app/(public)/layout.tsx`, `app/(public)/page.tsx`,
`app/(public)/courses/page.tsx`, `app/(public)/courses/[slug]/page.tsx`,
`app/(public)/instructors/[slug]/page.tsx`, `app/(public)/teach/page.tsx`,
`app/(learner)/dashboard/page.tsx`, `app/(learner)/referrals/page.tsx`,
`app/(learner)/instructor/courses/new/page.tsx`, `components/instructor/earnings.tsx`,
`app/admin/page.tsx`, `app/admin/categories/page.tsx`, `app/admin/audit/page.tsx`.

---

## 4. Checks run

| Check | Result |
|---|---|
| `npm run typecheck` | exit 0 |
| `npm run build` | exit 0; all routes compile, `/courses` and `/instructors/[slug]` stay dynamic |
| `npx vitest run` | 43 files, 698 tests, all pass |
| Local render, auth screens | `/login`, `/forgot-password`, `/reset-password`, `/verify` answer `200` with their own titles and exactly one `main` |
| Live crawl after the fixes | not run — the fixes are local and were not deployed |

**Not verified.** The learner, instructor and admin shells were not rendered: this shell has no
`DATABASE_URL`, so every data-backed page answers `500` locally (the log names the missing variable),
and no account credentials exist to sign in on the deployment. The five navigation and content
changes in those shells are therefore checked by typecheck, build and source reading only. No
screenshot of a fixed page was taken. ESLint was not run and is not claimed.

---

## 5. Open items — for the Product Owner

| ID | Item | Why it is open |
|---|---|---|
| O1 | A test course is published on the live catalogue: "R2 Walkthrough Test Course - Project Management Basics", 1 lesson, 0 minutes, filed under UI/UX Design | Production data. Unpublishing or deleting it is the owner's decision; the tester did not touch production rows |
| O2 | Seeded course content is thin: "Practical Project Management" lists one outcome ("Become a professional") and its lessons show no duration ("—") | Content authoring, not a code defect |
| O3 | The admin sidebar has no Settings or Reports page, though SN-UIS-001 §2.4 names both; feature flags are changed in the database | A new console area is a feature, not a fix |
| O4 | The marketing navigation carries Help and Teach on SkillNation instead of the spec's Blog, because no blog exists | Already recorded under RWD-11; needs a scope decision |
| O5 | The home hero is a centred one-column block, not the 55/45 split with the stat and chart cards in SN-UIS-001 §3.1 | Design build, not a defect |
| O6 | A lesson page has no link back to its course page; the curriculum sidebar is the only way out | Small usability gap, waits for a decision on the player layout |
| O7 | The signed-in surfaces were not audited in a browser (no credentials, no local database) | Needs the R3 walkthrough's account set |
| O8 | `feature_payments` is off and no course is paid, so the paid branches (F09, the Buy control, checkout copy) are exercised by no live page | Same R3 blocker |

---

## 6. Verdict

The public site's links, headings, titles, mobile layout and menu behaviour are sound after F01–F16.
The defects that mattered were not broken links: they were a login that dropped its return path, two
sidebar items that went to one place, a referral link that could not record a click, a free "Enrol"
button on a paid course, and learner-facing text that quoted the roadmap instead of the product.
The signed-in half of the site still needs the audit that only the R3 account set can give it.

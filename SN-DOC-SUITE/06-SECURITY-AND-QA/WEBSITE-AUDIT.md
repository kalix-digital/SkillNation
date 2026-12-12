# SN-WEB-001 — Website audit: function, links, UI and content

| Field | Value |
|---|---|
| Document | SN-WEB-001 v1.1 |
| Date | 11 December 2026 (public half); 12 December 2026 (signed-in half) |
| Scope | Every public route, every learner, instructor and admin surface, the navigation of all three shells, every internal link, page titles, and learner-facing copy |
| Authority | [SN-UIS-001](../04-UI-UX-DESIGN/UI-SPECIFICATION.md) §2–§7, [SN-A11Y-001](ACCESSIBILITY-EVIDENCE.md), [SN-MOD-001](../02-PRODUCT-AND-BUSINESS/PRD.md), [SN-FS-REF-001](../05-FUNCTIONAL-SPECIFICATIONS/REFERRAL-SYSTEM.md) F02/F03/F08, [SN-ORD-001](../09-IMPLEMENTATION-ROADMAP/P11-1-ORDERS-CHECKOUT-PLAN.md) §4.7 D7, [SN-FS-ADM-001](../05-FUNCTIONAL-SPECIFICATIONS/ADMIN-CONSOLE.md) §2 and the role table in `lib/admin/guard.ts` |
| Roadmap step | P8-9, P8-10 |
| Result | 21 defects found and fixed (F01–F21); O1–O6 and O8–O9 open for the Product Owner, O7 closed by the signed-in pass |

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

**Signed-in half (12 December, v1.1).** The Product Owner supplied three accounts — an Administrator,
an approved instructor who is also a learner, and a learner with a rejected instructor application —
and the same browser walked the pages behind them on the deployment: 22 learner, instructor and
admin routes, every link those pages offer, the page title and `main` landmark count of each, a
360 px viewport pass, and the browser console. The production database was not written to. Nothing
was deployed.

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

### 2.1 What the signed-in half measured (12 December)

| Check | Result |
|---|---|
| Signed-in routes reachable | 22 of 22 answer `200` across the learner, instructor and admin shells |
| Internal links | every destination the pages offer resolves; the one exception is `/admin/ledger`, which answers `200` only because it redirects to `/admin?error=forbidden` for an Administrator without the finance role |
| Browser console | no console error and no uncaught page error on any of the 22 pages |
| Mobile 360 px overflow | no overflow on 21 of 22; `/instructor/students` ran 59 px wide (F20) |
| Page titles | all 22 carried the site-wide default title; not one named its page (F17) |
| `main` landmarks | exactly one everywhere except `/referrals` and `/unlocks`, which had two (F18) |
| Empty and gate states | `/dashboard/purchases` and `/instructor/earnings` give a written empty state; the rejected application on `/instructor` shows the reviewer note; `/instructor/apply` sends an approved instructor to `/instructor`, as designed |
| Deployment age | the live earnings page still prints "…the rest of the finance work (R3).", which local `components/instructor/earnings.tsx` no longer contains, so the running build predates the 11 December commit |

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
| F14 | Four auth screens | `/login`, `/register` and the three reset/verify pages had no `main` landmark; the reset and verify pages had no wordmark either | `FormShell` renders `<main>`; the reset-request, new-password and verification pages now use it, so all six auth screens share one shell. **Corrected 12 December:** the first fix added the shell's `main` without removing the `main` the `(auth)` layout already wrapped every page in, so the six screens shipped with two. The layout is now a `div` and each screen carries exactly one, re-checked on all five routes |
| F15 | `/reset-password` | Opening it without a token showed a form that could only fail on submit | Shows "This reset link is missing its token" with a link to request a new one |
| F16 | `/admin/categories`, `/admin/audit` | The layout admits every staff role, but these two pages did not check their own area, so a moderator could open the taxonomy console | Both now redirect to `/admin?error=forbidden` when the area's roles do not include the caller |
| F17 | 33 signed-in pages | Not one of them exported `metadata`, so the browser tab, the history list and every bookmark read the same site-wide default title | Each page now names itself, e.g. "Dashboard · SkillNation" and "Audit log · Admin · SkillNation" through the root template |
| F18 | `/referrals`, `/unlocks` | Both pages rendered their own `<main>` inside the shell's `<main id="main-content">`, so the page had two content landmarks and a skip link that ends in a nested region | Both render a plain container; the shell supplies the only `main` |
| F19 | Admin sidebar, `/admin/ledger` | The console offered "Ledger" to every staff role, but the area is finance and Super Administrator only, so an Administrator got a silent bounce back to the overview | The link renders only for the roles `canFinanceLedger` admits; the page keeps its own guard |
| F20 | `/instructor/students` | The course filter's select was as wide as its longest course title, which pushed the page 59 px past a 360 px screen | The filter is full width below `sm` and the select may shrink, so 360 px fits |
| F21 | `/admin` | Six area guards redirect here with `?error=forbidden`, but the overview ignored the parameter: a refused staff member landed on a page that looked normal and never said why | The overview shows a `role="alert"` notice that the area is not open to the caller's role |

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

Added by the signed-in pass: `export const metadata` in 33 page files under `app/(learner)/**` and
`app/admin/**`; `app/(learner)/referrals/page.tsx` and `app/(learner)/unlocks/page.tsx` (F18);
`components/admin/admin-nav.tsx`, `components/admin/admin-shell.tsx` and `app/admin/layout.tsx` (F19);
`app/(learner)/instructor/students/page.tsx` (F20); `app/admin/page.tsx` (F21).

---

## 4. Checks run

| Check | Result |
|---|---|
| `npm run typecheck` | exit 0 |
| `npm run build` | exit 0; all routes compile, `/courses` and `/instructors/[slug]` stay dynamic |
| `npx vitest run` | 43 files, 698 tests, all pass |
| Local render, auth screens | `/login`, `/forgot-password`, `/reset-password`, `/verify` answer `200` with their own titles and exactly one `main` |
| `npm run typecheck` and `npm run build` after F17–F21 (12 December) | both exit 0; every route compiles |
| Live crawl after the fixes | not run — the fixes are local and were not deployed |

**Not verified.** No fixed signed-in page was rendered. This shell has no `DATABASE_URL`, so every
data-backed route answers `500` locally, and the changed pages need a session. The titles, the single
`main`, the hidden Ledger link, the 360 px filter and the forbidden notice are therefore checked by
typecheck, build and source reading only. No screenshot of a fixed page was taken. ESLint was not run
and is not claimed. The deployed build predates the 11 December commit (see §2.1), so a browser pass
on the live site cannot confirm these fixes until the branch is pushed and deployed.

---

## 5. Open items — for the Product Owner

| ID | Item | Why it is open |
|---|---|---|
| O1 | A test course is published on the live catalogue: "R2 Walkthrough Test Course - Project Management Basics", 1 lesson, 0 minutes, filed under UI/UX Design | Production data. Unpublishing or deleting it is the owner's decision; the tester did not touch production rows |
| O2 | Seeded course content is thin: "Practical Project Management" lists one outcome ("Become a professional") and its lessons show no duration ("—") | Content authoring, not a code defect |
| O3 | The admin sidebar has no Settings or Reports page, though SN-UIS-001 §2.4 names both; feature flags are changed in the database | A new console area is a feature, not a fix |
| O4 | ~~The marketing navigation carries Help and Teach on SkillNation instead of the spec's Blog, because no blog exists~~ | **Closed 12 December.** The blog was built (P8-12): `/blog` lists the posts, `/blog/<slug>` opens one, the header's Blog entry, the footer and the home insights cards link to it, and `/blog/nope` is a 404. The posts live in `lib/content/posts.ts`; editors, drafts and scheduling still need a blog table and a console area (open, not a defect) |
| O5 | ~~The home hero is a centred one-column block, not the 55/45 split with the stat and chart cards in SN-UIS-001 §3.1~~ | **Closed 12 December.** The Product Owner supplied a full home design, which supersedes §3.1, and the page was rebuilt to it (P8-11). The hero is now a two-column block with the image panel and a three-figure strip |
| O6 | A lesson page has no link back to its course page; the curriculum sidebar is the only way out | Small usability gap, waits for a decision on the player layout |
| O7 | ~~The signed-in surfaces were not audited in a browser~~ | **Closed 12 December.** The Product Owner supplied three accounts and the 22 signed-in routes were walked; F17–F21 came from that pass |
| O8 | `feature_payments` is off and no course is paid, so the paid branches (F09, the Buy control, checkout and receipt pages) are exercised by no live page | No paid order exists to open |
| O9 | The deployed site is older than the local branch: its earnings page still shows the roadmap label that F10 removed | Push and deploy are the owner's call; nothing was pushed |

---

## 6. Verdict

The public site's links, headings, titles, mobile layout and menu behaviour are sound after F01–F16.
The defects that mattered were not broken links: they were a login that dropped its return path, two
sidebar items that went to one place, a referral link that could not record a click, a free "Enrol"
button on a paid course, and learner-facing text that quoted the roadmap instead of the product.
The signed-in half is now audited too: 22 pages answer, no page throws, and the defects it showed were
a shell that never named its page, two pages nested inside their own landmark, a console link to money
the caller may not read, one filter that broke 360 px, and a refusal that arrived without a word. All
five are fixed in source. The deployment is still the old build, so a user on the live site sees none
of them yet.

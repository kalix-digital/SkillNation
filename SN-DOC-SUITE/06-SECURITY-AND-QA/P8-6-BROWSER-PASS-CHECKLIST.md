# P8-6 Browser Pass Checklist — SkillNation

| Field | Value |
|---|---|
| Companion to | [SN-A11Y-001 — Accessibility, Responsive and Performance Evidence](ACCESSIBILITY-EVIDENCE.md) (v0.8) |
| Roadmap step | P8-6 — Accessibility, responsive and performance evidence |
| Purpose | A self-contained run sheet for executing SN-A11Y-001 §6 somewhere a browser is available, and for recording the results so §8 can be judged. |
| Status | Ready to run. The code fixes A11Y-01–A11Y-15 and the reflow fixes RWD-01–RWD-13 are merged and built (RWD-12/RWD-13 take explicit 480 px steps on the catalogue and other card grids; the global `sm` token is unchanged); nothing below has been observed in a browser. |

This checklist does not replace SN-A11Y-001. SN-A11Y-001 is the evidence file and the authority for findings,
measurements and exit criteria; record the outcome of this pass in its §7 (and, for any new or reopened issue, in
§4/§9). Use this document to run the pass without re-deriving the plan.

---

## 1. What is already decided (do not re-litigate)

- **F1–F9 are in scope.** Checkout is **not applicable** in R1 — no payment flow exists; do not record it as
  skipped.
- **A11Y-01–A11Y-15 are fixed in code**, A11Y-08's captions half is **explicitly accepted** (no captions column
  exists; YouTube captions are covered by `cc_load_policy`), and **A11Y-16 is open** because it is a 640 px
  rendered measurement. The browser pass must confirm the fixes, judge A11Y-16, and catch regressions or anything
  the static pass missed — it is not a pass to "see if the old bugs are still there" and ignore new ones.
- **A miss is a miss.** Record a threshold that is not met, or a defect found, as-is with a follow-up; do not
  round it into a pass.
- **Evidence stays out of the repo.** Attach screenshots and exports beside the evidence file locally; record the
  reference in §7, never commit the artefacts.

---

## 2. Preparation

### 2.1 Build under test

- [ ] Record the commit: `git rev-parse --short HEAD` and the date.
- [ ] Install and build from a clean state: `npm ci && npm run build`.
- [ ] Start the app against a database that contains enough data to exercise the flows (published courses with
      chapters/lessons, at least one free course, at least one lesson with a YouTube source and one with an
      uploaded video if available, categories, and seeded admin/learner accounts). Note what data is present.
- [ ] Confirm the server is responding before testing: `curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3000/`.

### 2.2 Accounts and states needed

Prepare (or confirm you can reach) each state below; several checks are impossible without them.

| State | Needed for |
|---|---|
| Signed-out visitor | F1, F2 gate messages, F3, F4, F8 |
| Signed-in learner (verified) with an active enrolment and partial progress | F5, F6 resume CTA and progress bars, lesson curriculum `aria-current` |
| Signed-in learner, not enrolled in the target course | F2 enrol CTA / gate |
| Admin/staff account | F9 tables, filters, drawers |
| A page/URL that does not exist | 404 (A11Y-15) |
| A way to trigger the error boundaries (e.g. stop the database, or a known-bad route) | axe scan states in §6.5 |

### 2.3 Tooling to record (fill in before the run)

| Item | Value |
|---|---|
| Tester | |
| Run date | |
| Commit (short SHA) | |
| Browser + version | |
| Operating system | |
| axe DevTools or `@axe-core/cli` version | |
| Lighthouse version / Chrome version | |
| Screen reader + version (NVDA on Windows, or VoiceOver on macOS) | |
| Machine class (for performance numbers) | |
| Base URL | |

### 2.4 Flows

| ID | Flow | Entry point(s) | Notes |
|---|---|---|---|
| F1 | Marketing home and catalogue search | `/`, `/courses` | Filter chips, card grid, empty-result state |
| F2 | Course detail and enrolment | `/courses/[slug]` | Enrol CTA, curriculum disclosure, gate messages |
| F3 | Registration and verification | `/register`, `/verify` | Empty-submit errors, success/confirmation panels |
| F4 | Sign-in and password reset | `/login`, `/forgot-password`, `/reset-password` | Wrong-password error, reset confirmation |
| F5 | Lesson player | `/learn/[courseId]/[lessonId]` | Video/iframe title, progress, "Mark complete", "Next lesson", curriculum |
| F6 | Dashboard and notifications | `/dashboard` | Progress bars, resume CTA, notification list |
| F7 | Profile and account safety | `/profile` | Forms, destructive-action confirmation |
| F8 | Static pages and contact | `/terms`, `/privacy`, `/refunds`, `/help`, `/contact`, `/about` | `<details>` disclosures, contact form |
| F9 | Staff console | `/admin`, `/admin/users`, `/admin/courses`, `/admin/categories`, `/admin/audit` | Tables at 320 px, filters, drawer/dialog |
| — | Checkout | — | **Not applicable in R1.** No flow exists. |

---

## 3. Viewport and reflow pass (SN-A11Y-001 §6.2)

Test each flow at the widths below. 320 px is the reflow floor (WCAG 1.4.10). Check 200% zoom separately — it
exercises reflow without changing CSS pixels. For each cell, confirm there is **no page-level horizontal scrollbar**
(except inside an intended table scroller or the filter strip) and no clipped, overlapping or unreachable content.

| Width | Represents | Watch for | F1 | F2 | F3 | F4 | F5 | F6 | F7 | F8 | F9 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 320 | Smallest phone | Horizontal scroll anywhere; bottom tabs overlapping content; tables scrollable within their region; the six RWD checks in §3.1 | | | | | | | | | |
| 360 | Common Android | Bottom-tab labels truncating; sticky header | | | | | | | | | |
| 390 | Common iPhone | Bottom-tab labels truncating; sticky header | | | | | | | | | |
| 640 | `sm` boundary | **A11Y-16:** header controls move between hidden and the mobile menu — none missing, none duplicated | | | | | | | | | |
| 768 | `md` (sidebar appears) | Admin: **64 px rail, not the 260 px panel** (RWD-07), offset correct, drawer button gone, badge once; marketing header fits signed in (RWD-11); learner shell stable | | | | | | | | | |
| 1024 | `lg` (full sidebar) | Admin sidebar 260 px and overview tiles 3-up; **lesson page still one column** (RWD-08); curriculum sticky only from 1280 | | | | | | | | | |
| 1280 | Desktop | Line length; card grid columns | | | | | | | | | |
| 1440 | Wide desktop | Line length; card grid columns | | | | | | | | | |
| 200% @ 1280 | WCAG 1.4.4 / 1.4.10 | No content lost, no two-dimensional scrolling | | | | | | | | | |
| 667×375 landscape | Player | Video controls and progress text reachable | | | | | | | | | |

Mark each cell Pass / Fail / n/a and describe any failure in the results log.

### 3.1 Reflow fixes to re-confirm at 320 px (SN-A11Y-001 §10)

The mobile reflow audit found six defects and fixed them from source; none has been rendered. These are the specific
observations that close them — all at 320 px unless stated.

| ID | What to do | Pass looks like |
|---|---|---|
| RWD-01 | Open the admin drawer from `/admin` at 320 px; then the marketing menu from `/` | Overlay covers the whole viewport top to bottom; panel is full height and its content scrolls inside it. Focus lands in the panel, Tab stays inside, Escape closes and returns focus to the trigger |
| RWD-02 | Open the marketing menu at 667×375 **landscape** | The menu scrolls; "Dashboard"/"Sign up" and the second action are reachable |
| RWD-03 | `/admin/users` at 320 px | The search field and the Search button are stacked, both full width |
| RWD-04 | `/courses` at 320 px | Search, Price, Sort and Apply are stacked and all the same width |
| RWD-05 | `/admin/audit` and `/admin/categories` at 320 px | Each field is on its own line, full width, label above control; no ragged two-per-line wrap |
| RWD-06 | Trigger a save on `/profile` (profile, password, export, deactivate) and a send on `/contact` with the response visible | The result message sits below the button, not squeezed beside it |

Any failure is a defect against SN-A11Y-001 §10, not a new finding: record it there and fix before marking P8-6 done.

### 3.2 Tablet and 480–639 px fixes to re-confirm (SN-A11Y-001 §11, §12)

Same rule: these are source-level fixes that have not been seen rendered.

| ID | What to do | Pass looks like |
|---|---|---|
| RWD-07 | `/admin` and `/admin/users` at 768 px | The sidebar is a 64 px icon rail with tooltips, not the 260 px panel; the content offset leaves no horizontal scrollbar; the environment badge appears once; the rail's ← returns to `/dashboard` |
| RWD-07 | The same pages at 1024 px | Full 260 px sidebar with labels, `aria-current` on the active item, badge still once |
| RWD-08 | A lesson at 1024 px, then at 1280 px | One column at 1024 (video ≈716 px, curriculum below); two columns at 1280 (video ≈620 px, curriculum sticky at the side) |
| RWD-09 | Open the admin drawer at 375 px, then widen the window past 768 px | The drawer closes by itself and the page scrolls normally afterwards. Repeat with the marketing menu |
| RWD-11 | A signed-in session on `/` at 768 px | Wordmark, four primary links, bell, Dashboard and avatar all on one line, no horizontal scrollbar |
| RWD-12 | `/courses` at 560 px, then at 700 px, then at 1100 px | Two columns at 560 (cards ≈216 px, titles clamp to two lines), two at 700, three at 1100. One column only below 480 px |
| RWD-13 | `/` at 560 px (categories and featured), `/courses/:slug` (outcome list), `/dashboard` (My courses, recommendations) and `/admin` (metric tiles) at 560 px | Each shows two columns in this band; card and outcome content fits without overflow. At ≥1024 the dashboard recommendations return to three columns and the tiles to three/five at the expected steps |

---

## 4. Keyboard pass (SN-A11Y-001 §6.3)

Run once per flow at a desktop width, and repeat the steps called out for ≤768 px / 320 px. The global focus ring is
ember with offset (`:focus-visible`) and must remain visible on every interactive element.

### 4.1 Steps that apply to every flow

- [ ] **Skip link (F5, F6, F9):** load the page, press `Tab` once. The skip link is the first focusable control and
      becomes visible; `Enter` moves focus to `<main>`.
- [ ] **Full Tab order:** Tab through the whole page. Order follows reading order, every control is reachable, none
      is mouse-only, and focus is never lost to `document.body`.
- [ ] **No trap:** `Shift+Tab` from the first control does not trap focus anywhere on the page.

### 4.2 Flow-specific steps

| Flow | Step | Expected | Result | Notes |
|---|---|---|---|---|
| F2 | Reach the curriculum `<details>` disclosure; press `Enter` / `Space` | Expands and collapses; focus stays on the summary | | |
| F8 | Reach a `<details>` disclosure on `/help` (and similar); press `Enter` / `Space` | Expands and collapses; focus stays on the summary | | |
| F3 | Submit the register form empty | Focus lands on the first invalid field; the field is announced invalid with its reason (A11Y-04 wiring) | | |
| F4 | Submit the login form empty; then submit with a wrong password | Focus lands on the first invalid field on empty submit; wrong-password error is announced once (not repeated per field) as `role="alert"` | | |
| F1 (≤768 px) | Open the mobile menu with `Enter` | Focus enters the panel, `Tab` cycles inside it, `Escape` closes it and returns focus to the trigger (A11Y-06) | | |
| F9 (≤768 px) | Open the admin drawer with `Enter` | Focus enters the panel, `Tab` cycles inside it, `Escape` closes it and returns focus to the trigger (A11Y-06) | | |
| F1 (signed in) | Open the avatar menu with `Enter` | Disclosure opens (no `ArrowDown`/roving menu behaviour expected); `Escape` closes it and returns focus to the trigger (A11Y-07) | | |
| F5 | Tab to the video/player | Native controls reachable; "Mark complete", "Next lesson" and curriculum links follow in a sensible order | | |
| F9 (320 px) | Tab to a table scroll container | Container is a focusable `region` with a visible ring; arrow keys scroll it (A11Y-11) | | |
| F3/F4 | Complete a flow that replaces the form (register success, forgot-password confirmation) | Focus moves to the replacement panel, which is announced (A11Y-05) | | |

Record the actual key sequence and outcome for any failure.

---

## 5. Screen-reader spot checks (SN-A11Y-001 §6.4)

Use NVDA (Windows) or VoiceOver (macOS). Read in browse mode first, then interact with the controls. "Announced"
means the reader speaks it without the tester hunting visually.

| Where | State | Expect to hear | Result | Notes |
|---|---|---|---|---|
| F3 `/register` | Empty submit | Field label, then "invalid" plus the reason; focus on the first invalid field | | Confirms A11Y-04 |
| F3 `/register` | Successful submit (confirmation shown) | Confirmation panel announced (`role="status"`), focus on the panel | | Confirms A11Y-05 |
| F4 `/login` | Wrong password | Error announced once as an alert, not repeated per field | | |
| F4 `/forgot-password` | Confirmation shown | Confirmation announced, focus on the panel | | |
| F5 player | Page load | Video/frame has an accessible name (title/label), page `h1` at level 1, "Course progress" progressbar with value | | Confirms A11Y-08 title; captions presence depends on the source |
| F5 curriculum | Current lesson | The current lesson announced as "current page" (`aria-current="page"`) | | |
| F6 dashboard | Progress areas | Progress bars announce "x of y lessons, z percent" (or equivalent value/text) | | |
| F1 `/courses` | A category filter applied | The applied chip announced as the current page (`aria-current="page"`); non-colour cue present | | Confirms A11Y-10 |
| F9 admin tables | Browse a table | Table name announced from the caption/region label; column headers associated via `scope="col"` | | Confirms A11Y-11/12 |
| Any unknown URL | 404 page | Page is inside the site shell with a level-1 heading and working navigation back to courses/home | | Confirms A11Y-15 |

---

## 6. Automated scan — axe (SN-A11Y-001 §6.5)

Run axe on every page/state below. Record **every** violation by rule id, impact, node and a short description. A
clean run means **no critical and no serious violations**; anything remaining (moderate/minor, or an accepted case)
must be listed with a reason.

The static pass originally predicted these rules would fire; the code fixes mean the scan's job is to confirm they
are **gone** and to surface anything new:

| Rule | Originally tied to | Expected now |
|---|---|---|
| `color-contrast` | A11Y-01, A11Y-02 (text/non-text), A11Y-03 | Cleared — confirm |
| `label` / `aria-input-field-name` | A11Y-04 | Cleared — confirm |
| `heading-order` | A11Y-09 | Cleared — confirm |
| `frame-title` | A11Y-08 (YouTube iframe / video naming) | Cleared for titled media — confirm per source |
| `scrollable-region-focusable` | A11Y-11 | Cleared — confirm |

### 6.1 Pages/states to scan

| # | Flow/state | URL or how to reach | Default | Error/alt state scanned | Result | Violations (id / impact) |
|---|---|---|---|---|---|---|
| 1 | F1 home | `/` | [ ] | n/a | | |
| 2 | F1 catalogue | `/courses` | [ ] | Empty-result state (`/courses?…` yielding none) [ ] | | |
| 3 | F2 course detail | `/courses/[slug]` (signed out) | [ ] | Gate/enrol state as applicable [ ] | | |
| 4 | F3 register | `/register` | [ ] | Empty-submit / field-error state [ ] | | |
| 5 | F3 verify | `/verify` (as reachable) | [ ] | Error state if reproducible [ ] | | |
| 6 | F4 login | `/login` | [ ] | Empty-submit and wrong-password states [ ] | | |
| 7 | F4 forgot/reset | `/forgot-password`, `/reset-password` | [ ] | Confirmation / error states [ ] | | |
| 8 | F5 player | `/learn/[courseId]/[lessonId]` (enrolled) | [ ] | Signed-out redirect/sign-in state [ ] | | |
| 9 | F6 dashboard | `/dashboard` | [ ] | n/a | | |
| 10 | F7 profile | `/profile` | [ ] | Validation/error state [ ] | | |
| 11 | F8 static/contact | `/terms`, `/privacy`, `/refunds`, `/help`, `/contact`, `/about` | [ ] | Contact form error state [ ] | | |
| 12 | F9 admin | `/admin`, `/admin/users`, `/admin/courses`, `/admin/categories`, `/admin/audit` | [ ] | n/a (note any empty tables) | | |
| 13 | 404 | unknown route | [ ] | n/a | | |
| 14 | Error boundaries | `/courses` with the database stopped (or equivalent) | [ ] | Both boundaries as reachable [ ] | | |

Add rows for anything else you hit. For each violation, capture: rule, impact, target, and whether it is a
regression, a known accepted item, or new.

---

## 7. Performance (SN-A11Y-001 §6.6)

| Metric | Threshold (SN-QG-001 §3.4) | How to measure | Result | Pass/Fail | Notes |
|---|---|---|---|---|---|
| Catalogue p95 | ≤ 800 ms | 30 sequential requests to `/courses` against a warm database: `for i in $(seq 30); do curl -s -o /dev/null -w '%{time_total}\n' http://127.0.0.1:3000/courses; done \| sort -n \| awk '{a[NR]=$1} END {print "p95:", a[int(NR*0.95)]}'` | | | |
| Lesson payload p95 | ≤ 300 ms | Same loop against `/api/v1/learn/<courseId>/lessons/<lessonId>` with a signed-in session cookie | | | |
| Lesson first frame (Fast 3G) | ≤ 4 s | DevTools Performance with network throttling "Fast 3G"; navigation start → video's first painted frame | | | |
| Marketing LCP | ≤ 2.5 s | Lighthouse mobile preset on `/` | | | |

`500 concurrent lesson sessions` is **deferred** to the load-test step, not part of P8-6. Record the raw number,
date and machine class for every measurement.

---

## 8. A11Y-16 decision (the only finding still open on code grounds)

A11Y-16: header controls are `hidden` below `sm` and re-exposed inside the mobile menu. At exactly **640 px**,
confirm no control disappears and no control duplicates.

- [ ] Checked at 640 px on `/` and `/courses` (and any other header variant in use): result = **fixed / still
      defective / accepted with reason**.
- [ ] Evidence recorded (screenshot ref or precise description).

Do not mark A11Y-16 fixed without this observation. If it misbehaves, record it as a defect with the element and
the viewport state.

---

## 9. Results summary (feed this back into SN-A11Y-001 §7)

| Date | Flow | Viewport / tool | Check | Result | Evidence ref | Defect / follow-up |
|---|---|---|---|---|---|---|
| | | | | | | |

Copy completed rows into SN-A11Y-001 §7, or attach this file's filled copy alongside it and reference it from §7.

---

## 10. Exit criteria (SN-A11Y-001 §8)

P8-6 is `DONE` only when all of the following are true and recorded:

- [ ] **1.** axe reports no critical or serious violation on every F1–F9 page in its default and error states
      (§6.1 above).
- [ ] **2.** The keyboard script (§4) passes for F1, F2, F3, F4, F5, F7 and F9.
- [ ] **3.** The screen-reader spot checks (§5) pass for the same flows.
- [ ] **4.** All viewports in §3 show no horizontal scrollbar except inside intended table/filter-strip containers.
- [ ] **5.** §7 records catalogue p95, lesson payload p95, lesson first frame and marketing LCP against thresholds.
- [ ] **6.** Every A11Y finding in SN-A11Y-001 §4 is either fixed with a re-run recorded, or explicitly accepted
      with a reason and a follow-up step id. (A11Y-01–A11Y-15 are code-fixed or accepted in §9.1–§9.4; this pass
      confirms them and resolves A11Y-16.)
- [ ] **7.** The §3.1 reflow checks (RWD-01…06) pass at 320 px, so the six responsive fixes are confirmed rendered
      rather than only written.
- [ ] **8.** The §3.2 checks pass: RWD-07…RWD-11 at 768 and 1024 px, and RWD-12/RWD-13 (the card grids, including the
      catalogue) at 480–639 px.

When these are satisfied, update SN-A11Y-001 (status, §7, §8, §9 as needed), mark P8-6 `DONE` in the roadmap with
evidence, add an `EXECUTION-LOG.md` entry, and refresh `RESUME-STATE.md`. If anything fails or is deferred, keep
P8-6 `IN PROGRESS` and record the exact state and next action.

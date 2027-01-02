# React Native Mobile App — Monorepo Implementation Plan

| Field | Value |
|---|---|
| Document ID | SN-MOB-001 |
| Title | React Native Mobile App — Monorepo Implementation Plan |
| Version | 1.3 |
| Status | **IN PROGRESS.** Recorded 27 December 2026 at the Product Owner's direction; started 30 December 2026 on the Product Owner's explicit direction ("start the mobile app"). Phase 1 (token auth, config route, shared package, root workspaces), the `apps/mobile` Expo app (login, register, dashboard, course list, course detail, profile; token login, tokens in `expo-secure-store`), the lesson view (lesson content, mark complete, course progress) and lesson video playback (YouTube and protected media, with position saving every 15 seconds and auto-complete at 95% watched) are built. CI now runs the shared and mobile typechecks (`.github/workflows/ci.yml` job `mobile`). Course reviews are built on mobile: the course detail lists published reviews and a signed-in learner writes or edits a review through the existing review API routes (SN-API-014, SN-API-080, SN-API-081). The course quiz is built on mobile (entry card on the course page, start screen and attempt runner with result review, SN-DEC-087), and the owner's UI mockups (DEV-SAMPLE/UI/Mobile-UI) are applied to the splash, onboarding, auth, student dashboard, course and lesson screens, and to the quiz entry, quiz link and quiz attempt/result screens (SN-DEC-092). Next: remaining native extras (§9). |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 2 January 2027 |
| Authority | [SN-API-001](../03-SOFTWARE-ENGINEERING/API-SPECIFICATION.md) (the API is designed so a mobile app in Release 10 can use it without redesign), [SN-SAD-001](../03-SOFTWARE-ENGINEERING/SAD.md) (`Mobile apps` row: expose a stable public API contract), [SN-PLC-001](../01-PROJECT-FOUNDATION/PROJECT-LIFECYCLE.md), SN-DEC-057 (one account = one device), SN-PRD-001 |
| Related | [SN-DEC-062](../10-PROJECT-CHANGE-AND-RELEASE-LOGS/DECISION-REGISTER.md), [RESUME-STATE](RESUME-STATE.md), [AI-EXECUTION-ROADMAP](AI-EXECUTION-ROADMAP.md) P19 (native mobile apps are `DEFERRED-R10`), SN-TD-005 (no native mobile app) |

---

## 1. Purpose and entry condition

The Product Owner wants a React Native mobile app for ednori in a monorepo. This document records the plan
only. It is not started.

**Entry condition (met later, not now):** the website is stable and the Product Owner is satisfied with it. Work on
the mobile app starts only after that, on the Product Owner's explicit direction.

This plan is a proposal. Every step below needs the normal spec and decision updates before it is built. Native
mobile apps are `DEFERRED-R10` in the roadmap (P19) and listed as out of scope before R10 in the PRD and product
scope. Starting this work therefore needs a product decision first.

## 2. What already helps

- The repo has about 168 HTTP routes under `/api/v1`. Most reads and many writes can serve mobile.
- Auth uses a session pair: `sn_session` (refresh token) and `sn_at` (access token) in HttpOnly cookies.
- `lib/auth/actor.ts` resolves the caller in one place.
- Device binding (SN-DEC-057) already exists: the browser sends `x-sn-device` and the server stores only a SHA-256
  hash.

## 3. First mobile scope (proposed)

- Login, register, email verification.
- Dashboard.
- Courses list, course detail.
- Lessons and progress.
- Profile.

Later: AI Assistant, Community, Opportunities, Studio, instructor tools, admin tools.

## 4. Monorepo layout

Use npm workspaces. The web app already uses npm.

Recommended low-risk layout:

```
/                    current Next.js web app + root scripts
/apps/mobile/        Expo React Native app
/packages/shared/    pure TypeScript shared by web and mobile
```

Add `"workspaces": ["apps/mobile", "packages/shared"]` to the root `package.json`.

Do not move the web app into `apps/web` unless needed. Moving it touches every import, alias and config path.
The root-stays-web layout gives the same monorepo benefits with less risk.

## 5. Shared package

Put only pure TypeScript in `packages/shared`:

- API response types and error codes.
- Enums and shared constants.
- Validation and formatting rules that do not use the database or React.

Do not put database code, Next.js code or React components in the shared package.

## 6. Token auth for mobile

Cookies are not a suitable session store for React Native. The plan:

1. `POST /api/v1/auth/login`: when the request sends `x-sn-client: mobile`, return `accessToken` and `refreshToken`
   in the JSON body instead of setting cookies. Keep the cookie path unchanged for web.
2. Add `POST /api/v1/auth/refresh` and `POST /api/v1/auth/logout` for token mode.
3. Change `getActor(request)` to read `Authorization: Bearer <token>` when there is no cookie. Keep the cookie
   path first so web behaviour does not change.
4. Keep the one-device rule. Mobile sends a stable ID in `x-sn-device`, stored in `expo-secure-store`.
   The server stores only its SHA-256 hash, as today.
5. Store tokens in `expo-secure-store`, never in plain AsyncStorage.
6. Add a mobile API client that refreshes an expired token on `401`.

Open question to decide before build: whether releasing tokens to the device changes the current rule that tokens
never reach client JavaScript. This needs a security review and a decision record.

## 7. API route changes

Server actions do not work from React Native. The current server-action files are:

- `app/admin/opportunities/actions.ts`
- `app/admin/ai/actions.ts`
- `app/admin/community/actions.ts`
- `app/admin/actions.ts`
- `app/admin/studio/actions.ts`
- `app/admin/referrals/actions.ts`
- `app/(public)/courses/[slug]/actions.ts`
- `app/(learner)/instructor/courses/actions.ts`
- `app/(learner)/instructor/withdrawals/actions.ts`
- `app/(learner)/checkout/[reference]/actions.ts`
- `app/(learner)/dashboard/purchases/[reference]/actions.ts`
- `app/(learner)/my-reviews/actions.ts`

For the first mobile scope, add API routes for the needed learner actions: reviews and profile changes. If
checkout and purchases are in scope, convert those too. Admin and instructor actions wait.

Also add `GET /api/v1/config` that returns the feature flags (`feature_ai`, `feature_community`,
`feature_opportunities`, `feature_studio`) so mobile hides disabled sections.

Every new route follows the existing route rules: auth, rate limit, RLS and the same response shape.

## 8. Mobile app

- Expo with expo-router.
- Screens in order: login, register, dashboard, course list, course detail, lesson view, profile.
- API client using the shared types.
- Base URL from `EXPO_PUBLIC_API_URL`.

## 9. Native extras (later)

- Offline downloads.
- Push notifications.
- Deep links.
- Payments, if checkout uses a provider SDK.

Lesson video playback, including position saving and auto-complete, moved into the lesson view on 30 December 2026 (SN-DEC-077, SN-DEC-078, §14). Each remaining item needs its own decision and spec.

## 10. Checks and CI

- Add scripts: mobile typecheck, shared typecheck, web typecheck and build.
- Extend `.github/workflows/ci.yml` to run them. Done 30 December 2026: the `mobile` job runs `npm run typecheck:shared` and `npm run typecheck:mobile` on every pull request and push to `main` (SN-DEC-079).
- Keep the current web tests and SQL suites unchanged.

## 11. Order of steps

1. Product decision, scope and decision records (token auth, token storage, one-device rule on mobile).
2. Monorepo setup with the shared package; web still builds.
3. Token auth routes and `getActor` change; verify with curl.
4. First API routes moved from server actions.
5. Expo app with login and dashboard.
6. Courses, lessons and profile.
7. CI, docs and internal build.

Start with token auth because it is the main blocker.

## 12. Open questions

1. Does the Product Owner approve token auth for mobile, given the current web rule?
2. Is the mobile app a new release step (for example P19-2), or a separate project?
3. Which payment provider flow does mobile checkout need?
4. Which native features are required for the first store release?

## 13. Out of scope of this record

- No move of the web app.
- No database migration.
- No deployment.

## 14. Implementation status

### 30 December 2026 — Phase 1 (token auth base and shared package), SN-DEC-076

Product Owner direction received ("okay now let start the mobile app"); open questions 1–4 in §12 are
decided in SN-DEC-076: token auth is approved for mobile, the first scope is the §3 list, payments and
native extras wait, and the work runs as the mobile project, not a numbered release step.

Built:

- Root npm workspaces with `packages/shared` (`@ednori/shared`, pure TypeScript: API envelope types,
error codes, header names, feature flags and token types). The root Next.js app stays in place and
`next.config.mjs` transpiles the shared package.
- `lib/auth/mobile.ts` detects `x-sn-client: mobile`; `lib/auth/session.ts` reads
`Authorization: Bearer <token>`; `resolveSession` uses the Bearer token when no refresh cookie is
present and makes no provider call, so web cookie behaviour is unchanged.
- `POST /api/v1/auth/login` returns `accessToken`, `refreshToken` and `expiresIn` in the JSON body
for a mobile client instead of setting cookies. Device binding (`x-sn-device`) is unchanged.
- New `POST /api/v1/auth/refresh` returns a new token pair and refuses suspended accounts.
- `POST /api/v1/auth/logout` answers `{ signedOut: true }` for a mobile client and still clears
cookies (204) for a browser.
- New `GET /api/v1/config` returns `features: { ai, studio, community, opportunities }`.

Next: `apps/mobile` Expo app (login, register, dashboard, courses, course detail, lessons, profile),
then the learner API routes moved from server actions and CI scripts.

### 30 December 2026 — Phase 2 (`apps/mobile` Expo app), SN-DEC-076

Built the Expo app under `apps/mobile` with expo-router and the root workspace entry:

- Screens: login, register (with the email-verification message), dashboard (enrolments with progress and
  stats), course list (search and cursor paging), course detail (description, outcomes, curriculum,
  free enrolment) and profile (display name and bio form, sign out). No lesson view yet.
- Token login through `@ednori/shared`: the API client sends `x-sn-client: mobile` and `x-sn-device`,
  stores the token pair and device ID in `expo-secure-store`, and refreshes once on `401`.
- Base URL from `EXPO_PUBLIC_API_URL` (fallback `http://localhost:3000`).
- Paid courses show a note that purchase happens on the ednori website; no payment flow on mobile.
- Root `tsconfig.json` and ESLint ignore `apps/mobile`; root scripts add `typecheck:shared` and
  `typecheck:mobile`.

Verified: `npm run typecheck:mobile` **0**; `npm run typecheck:shared` **0**; `npm run typecheck` **0**;
`npm run build` **0**; `npx expo config --type public` **0**. No device or emulator run and no visual check;
no migration, no deployment.

### 30 December 2026 — Phase 3 (lesson view, mark complete and progress), SN-DEC-076

Built the lesson view screen on top of the Phase 2 app:

- New route `apps/mobile/app/(app)/learn/[courseId]/[lessonId].tsx`. It loads
  `GET /api/v1/learn/{courseId}/lessons/{lessonId}` with the Bearer token and shows the lesson
  title, type, duration, lesson image and the written body, rendered from the stored Markdown
  subset as native text (headings, paragraphs, lists, quotes, bold, code and https links) — the
  same subset the web `LessonArticle` renders.
- Mark complete calls `POST /api/v1/learn/{courseId}/lessons/{lessonId}/complete` and shows the
  returned course progress (`completedLessons`, `totalLessons`, `percent`). Course progress is also
  read from the learner's enrolment list when the screen opens. A learner without an enrolment sees
  a preview lesson and a note to enrol before progress is saved.
- Previous and next lesson buttons follow the lesson navigation ids.
- Course detail curriculum rows open the lesson when it is not locked.
- Video playback and offline downloads stay in §9 (native extras, later). A lesson with media shows
  a note that video plays on the ednori website; the written body and mark complete work in the app.

Verified: `npm run typecheck:mobile` **0**; `npm run typecheck:shared` **0**. No device or emulator
run and no visual check; no migration, no deployment.

### 30 December 2026 — Phase 4 (lesson video playback), SN-DEC-077

Lesson video playback added to the lesson view, on the Product Owner's direction:

- New `apps/mobile/components/lesson-media.tsx`. A YouTube lesson (free and preview, SN-ADR-009)
  plays in a `react-native-webview` WebView that embeds the privacy-enhanced
  `https://www.youtube-nocookie.com/embed/{id}` player. The video id is read from the lesson
  payload's `playbackUrl` and the host is fixed in the component; the embed keeps captions on,
  inline playback and fullscreen.
- A protected lesson plays in the native `expo-video` player (`useVideoPlayer` + `VideoView`, native
  controls) from the short-lived signed URL returned by the gated lesson read. The app never
  builds a media URL itself.
- The lesson screen shows the player in place of the lesson image when the payload has media; the
  written body, course progress and the Mark complete button stay below it. Mark complete stays
  manual on mobile: position saving and auto-complete from video are not built in this pass.
- Dependencies added to `apps/mobile`: `expo-video ~58.0.14` (with its config plugin in
  `app.json`) and `react-native-webview 14.0.1`, both SDK 58 bundled versions. No backend, API or
  database change.

Verified: `npm run typecheck:mobile` **0**; `npm run typecheck:shared` **0**. No device or emulator
run and no visual check; no migration, no deployment.

### 30 December 2026 — Phase 5 (position saving and auto-complete), SN-DEC-078

Lesson video playback now saves progress like the web player (SN-UIS-001 s5.2):

- Every 15 seconds the player sends the current playback time through
  `POST /api/v1/learn/{courseId}/lessons/{lessonId}/position` (SN-API-025) when the learner holds
  an enrolment. Position saves are skipped for preview-only viewers and a failed save does not stop
  playback.
- At 95% watched the player calls the existing complete route once and shows the returned course
  progress; the Mark complete button remains for manual completion. A failed auto-complete retries
  on a later tick.
- YouTube time comes from the YouTube IFrame API inside the WebView (privacy-enhanced
  `youtube-nocookie.com` host); protected time comes from the native `expo-video` player. Both
  players resume from the saved `progress.positionSeconds` returned by the lesson read.

Verified: `npm run typecheck:mobile` **0**; `npm run typecheck:shared` **0**. No device or emulator
run and no visual check; no migration, no deployment.

### 30 December 2026 — Phase 6 (CI), SN-DEC-079

- Extended `.github/workflows/ci.yml` with the `mobile` job (Validate — mobile and shared
  typecheck). It installs from the lockfile and runs `npm run typecheck:shared` and
  `npm run typecheck:mobile` on every pull request and push to `main`.
- Root scripts `typecheck:shared`, `typecheck:mobile`, `typecheck` and `build` were already in
  place. Web tests and SQL suites are unchanged.

Verified: both commands **0** locally; workflow YAML parses. No CI run was started from here and no deployment.

### 31 December 2026 — Phase 7 (course reviews), SN-DEC-080

Course reviews are available on mobile through the review routes already named in SN-API-001:

- New `GET /api/v1/courses/{slug}/reviews` (SN-API-014) returns the published reviews and aggregate
  for a public course; `POST /api/v1/courses/{courseId}/reviews` (SN-API-080) submits or updates
  the caller's review; `PATCH /api/v1/reviews/{reviewId}` (SN-API-081) updates the caller's own
  review. All three use the existing `modules/reviews` use cases; the review rules and the
  entitlement check stay in the database.
- The mobile course detail shows the review summary and published reviews, with a Write a review
  or Edit your review button for a signed-in learner. The new review screen picks 1–5 stars,
  writes an optional comment and calls the submit or update route.

Verified: `npm run typecheck:mobile` **0**; `npm run typecheck:shared` **0**; `npm run typecheck` **0**.
No device or emulator run and no visual check; no migration, no deployment.

### 1 January 2027 — Course quiz in the app (SN-DEC-087, SN-QZ-001 Phase 3)

- The mobile course detail shows a Course quiz card for a signed-in learner when a quiz is
  published. `apps/mobile/lib/api.ts` adds the quiz client calls (SN-API-218…223) and
  `apps/mobile/lib/types.ts` adds the quiz types.
- New screens `/quiz/[courseId]` (start or resume, attempt count) and
  `/quiz/[courseId]/attempt/[attemptId]` (questions, answer saving, time-limit countdown with
  auto-submit, result with per-question review). Options shuffle deterministically per attempt,
  matching the web runner.
- Verified: `npm run typecheck:mobile` **0**; `npm run typecheck:shared` **0**; `npm run typecheck`
  **0**. No device or emulator run and no visual check; no migration, API or deployment change.

### 1 January 2027 — Stand-alone quiz links in the app (SN-DEC-088)

- The dashboard has a Have a quiz link? card: paste a full link or the token to open
  `/quiz-link/[token]`. The screen shows the timing window, access code entry, attempt count and
  start or resume. A paid link opens the web page `/quiz/[token]` for payment and lets the learner
  refresh after paying.
- The attempt runner is extracted to `apps/mobile/components/quiz-attempt.tsx` and shared by the
  course quiz and the stand-alone link attempt (`/quiz-link/[token]/attempt/[attemptId]`).
- `apps/mobile/lib/api.ts` adds `getQuizLink`, `verifyQuizLinkCode` and `startQuizLinkAttempt`
  (SN-API-226…228); `types.ts` adds `StudentQuizLink`.
- Verified: `npm run typecheck:mobile` **0**; `npm run typecheck:shared` **0**; `npm run typecheck`
  **0**. No device or emulator run and no visual check; no migration, API or deployment change.

### 1 January 2027 — Quiz proctoring in the app (SN-DEC-089, SN-QZ-001 Phase 4)

- `expo-camera` added to the app (`apps/mobile/package.json`, plugin with camera permission in
  `app.json`). `apps/mobile/lib/api.ts` adds `getAttemptProctoring`, `recordProctoringConsent`,
  `sendProctorEvent` and `uploadFacePhoto`.
- The shared quiz runner (`apps/mobile/components/quiz-attempt.tsx`) gates a proctored attempt: a
  consent screen, then a front-camera reference photo, then the questions with a face photo every
  30 seconds and `AppState` behaviour events (`app_background`, `screen_minimized`, `app_switch`).
  Screenshot detection is not installed.
- Verified: `npm run typecheck:mobile` **0**; `npm run typecheck:shared` **0**; `npm run typecheck`
  **0**. No device or emulator run and no visual check; no migration applied or deployment.

### 2 January 2027 — Mobile screens redesigned to the owner's mockups (SN-DEC-092)

- The owner uploaded the mobile page list and mockup images in `DEV-SAMPLE/UI/Mobile-UI`. The app
  now uses the mockup style: deep purple background with glow shapes, purple-to-orange gradient
  buttons, rounded dark cards and the gradient ednori mark (`apps/mobile/lib/theme.ts`,
  `apps/mobile/components/brand.tsx`, `apps/mobile/components/ui.tsx`).
- New splash screen at `apps/mobile/app/index.tsx`: brand mark, wordmark and tagline, then the
  learner goes to onboarding on first launch, or to login or the dashboard.
- New welcome and onboarding flow at `apps/mobile/app/onboarding.tsx`: welcome page (page 02) and
  four slides — Discover Courses, Learn from Experts, Track Your Progress, Earn Certificates
  (pages 03–06). The "seen" flag is device-local in `expo-secure-store`
  (`apps/mobile/lib/preferences.ts`); it is not account data.
- Login, registration and a new forgot-password screen (`/forgot-password`, uses the existing
  neutral `POST /api/v1/auth/forgot-password`, SN-API-006) are restyled. Register keeps the
  email-verification state.
- Student dashboard (page 20) is rebuilt with real data: greeting, Continue Learning card,
  four stats (Enrolled, Completed, Lessons, Learning time), horizontal My Courses cards with
  progress and a Continue button, and the quiz link card.
- Courses list (pages 31–36) uses the two-column card grid, a search bar, category chips from
  `GET /api/v1/categories` (SN-API-013) and the existing `category` filter on `GET /api/v1/courses`.
  The course detail has Overview, Curriculum and Reviews tabs and now shows "You are enrolled"
  when the learner already has an active enrolment. The lesson screen shows the player or image,
  reading body, gradient progress, completion state and previous/next buttons.
- Bottom tabs are Home, My Courses and Profile with icons; the tab bar is hidden on course,
  lesson, review and quiz screens. Certificates and Notifications tabs from the mockup are not
  added because no mobile feature for them is in this scope.
- Course artwork uses a stable gradient with an initial and icon (`components/course-art.tsx`) so
  cards look complete without external images. Naira prices show as `₦`.
- Dependencies added to `apps/mobile`: `expo-linear-gradient ~58.0.4` and
  `@expo/vector-icons ^15.0.2` (SDK 58 bundled versions). No API, SQL or migration change.
- Verified: `npm run typecheck:mobile` **0**; `npm run typecheck:shared` **0**; `npm run typecheck`
  **0**; `npx expo config --type public` **0**; `npx expo export --platform web` **0**. Visual
  check in a browser against the exported web build: welcome, onboarding slide, login, register
  and forgot password viewed; dashboard, courses, course detail and lesson viewed with mocked API
  data (temporary preview build, source restored). Not verified: a real device or emulator, the
  real API connection while signed in, and native rendering of gradients, status bar and icons.

### 2 January 2027 — Quiz screens restyled to the mockup look (SN-DEC-092)

- The owner asked to redesign the mobile quiz screens to match the mockups. The mockup folder
  has no quiz image, so the quiz screens reuse the mockup style of the course and lesson
  screens: deep purple glow background, rounded dark cards, purple-to-orange gradient buttons,
  gradient ednori mark and icon pills.
- Course quiz entry (`app/(app)/quiz/[courseId]/index.tsx`) and quiz link entry
  (`app/(app)/quiz-link/[token]/index.tsx`) now show a gradient hero card with quiz icon, title
  and meta pills, three stat cards (Best score, Attempts, Status), the start/resume action, the
  access-code or payment gate, and a "Before You Start" card. The quiz link price shows as `₦`
  for NGN. No behaviour change.
- The shared runner (`components/quiz-attempt.tsx`) now has a top bar with the timer pill, a
  gradient header with answered progress, numbered question cards, option rows with radio and
  checkbox icons and a selected state, a styled short-answer input, proctoring consent and
  reference-photo cards, and a result screen with trophy hero, score bar, four stats and an
  answer review with correct/incorrect marks and explanation boxes. All quiz logic and API calls
  are unchanged.
- Verified: `npm run typecheck:mobile` **0**. Browser check at 390×844 on an exported web build
  with mocked API data (temporary SecureStore shim in `node_modules`, restored after): course
  quiz entry, quiz link with access code, proctoring consent, question screen, and result
  screen viewed. Not verified: a real device or emulator, face camera on a device, real API
  connection. No API, SQL or migration change.

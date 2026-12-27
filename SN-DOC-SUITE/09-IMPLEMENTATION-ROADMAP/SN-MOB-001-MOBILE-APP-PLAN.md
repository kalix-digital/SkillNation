# React Native Mobile App — Monorepo Implementation Plan

| Field | Value |
|---|---|
| Document ID | SN-MOB-001 |
| Title | React Native Mobile App — Monorepo Implementation Plan |
| Version | 0.1 |
| Status | **PLANNED — not started.** Recorded 27 December 2026 at the Product Owner's direction. Implementation waits until the website is stable and the Product Owner is satisfied with it. No code, migration, dependency or repository change is made by this plan. |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 27 December 2026 |
| Authority | [SN-API-001](../03-SOFTWARE-ENGINEERING/API-SPECIFICATION.md) (the API is designed so a mobile app in Release 10 can use it without redesign), [SN-SAD-001](../03-SOFTWARE-ENGINEERING/SAD.md) (`Mobile apps` row: expose a stable public API contract), [SN-PLC-001](../01-PROJECT-FOUNDATION/PROJECT-LIFECYCLE.md), SN-DEC-057 (one account = one device), SN-PRD-001 |
| Related | [SN-DEC-062](../10-PROJECT-CHANGE-AND-RELEASE-LOGS/DECISION-REGISTER.md), [RESUME-STATE](RESUME-STATE.md), [AI-EXECUTION-ROADMAP](AI-EXECUTION-ROADMAP.md) P19 (native mobile apps are `DEFERRED-R10`), SN-TD-005 (no native mobile app) |

---

## 1. Purpose and entry condition

The Product Owner wants a React Native mobile app for SkillNation in a monorepo. This document records the plan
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

- Lesson video and offline downloads.
- Push notifications.
- Deep links.
- Payments, if checkout uses a provider SDK.

Each needs its own decision and spec.

## 10. Checks and CI

- Add scripts: mobile typecheck, shared typecheck, web typecheck and build.
- Extend `.github/workflows/ci.yml` to run them.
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

- No code, package, config or migration change.
- No move of the web app.
- No change to auth today.
- No deployment.

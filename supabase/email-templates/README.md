# Supabase auth email templates (P9-3 / P1-6)

Supabase Auth sends the confirmation and recovery mails, not the outbox worker in `modules/notifications`. Their
copy therefore lives with the database project, not with the versioned templates in
[`modules/notifications/application/templates.ts`](../../modules/notifications/application/templates.ts). These two
files are the source of truth for that copy so a change is reviewable rather than a dashboard edit nobody can see.

| File | Supabase dashboard template | Subject | App route it must reach |
|---|---|---|---|
| `confirmation.html` | Confirm signup | Confirm your SkillNation email | `/verify` → `POST /api/v1/auth/verify-email` |
| `recovery.html` | Reset password | Reset your SkillNation password | `/reset-password` → `POST /api/v1/auth/reset-password` |

## Why not Supabase's default template

The stock template links `{{ .ConfirmationURL }}`, which is a provider URL
(`<ref>.supabase.co/auth/v1/verify?...`). Following it verifies the address inside Supabase and redirects to the Site
URL root — the app's own pages never see the token, so no session cookie is set and the learner lands on the home page
still signed out.

Both templates here build the link from `{{ .TokenHash }}` instead and point at the app:

```
{{ .SiteURL }}/verify?token_hash={{ .TokenHash }}&type=signup
{{ .SiteURL }}/reset-password?token_hash={{ .TokenHash }}&type=recovery
```

`app/(auth)/verify/page.tsx` and `app/(auth)/reset-password/page.tsx` read `token_hash` from the query string and post
it to the API routes, which call `verifyTokenHash(tokenHash, 'signup' | 'recovery')`. The `type` parameter is
informational — the routes hard-code the type they accept.

## Applying them

### Option A — dashboard (no credentials needed)

1. **Authentication → URL Configuration**: set **Site URL** to `https://skillnation-v1.vercel.app` and add
   `https://skillnation-v1.vercel.app/**` to **Redirect URLs**. For local development add `http://localhost:3000/**`
   and switch the Site URL while working locally, because `{{ .SiteURL }}` resolves to whatever is configured there.
2. **Authentication → Email Templates → Confirm signup**: paste `confirmation.html`, set the subject above, save.
3. **Authentication → Email Templates → Reset password**: paste `recovery.html`, set the subject above, save.

### Option B — Management API (repeatable, scripted)

```bash
export SUPABASE_ACCESS_TOKEN=...           # personal access token, auth:write scope
export SUPABASE_PROJECT_REF=...            # optional: derived from NEXT_PUBLIC_SUPABASE_URL when unset
node supabase/email-templates/apply.mjs
```

The script PATCHes only the four template/subject fields and `site_url`/`uri_allow_list` are left untouched, then
re-reads the config and prints which fields match the files. It never prints the token, and it refuses to run without
one. Do not commit a token or paste one into a chat: keep it in your shell or the project's secret store.

## Template variables

| Variable | Use here |
|---|---|
| `{{ .SiteURL }}` | Origin of every link; must be the deployed origin in production |
| `{{ .TokenHash }}` | The single-use token the app exchanges for a session |
| `{{ .Email }}` | Shown so the recipient can confirm the address is theirs |
| `{{ .Data.display_name }}` | Optional greeting in the confirmation mail (set at signup); falls back to “Hi there,” |

## Markup constraints

- Inline styles only. Gmail strips `<style>` blocks, so the layout is a 600 px table with `bgcolor` fallbacks.
- No gradients on the button: Outlook ignores `linear-gradient`, so the ember colour is a solid `#FF5A1F`.
- Colours follow [DESIGN-SYSTEM](../../SN-DOC-SUITE/04-UI-UX-DESIGN/DESIGN-SYSTEM.md): surface `#0A0A0F`, raised
  `#12121A`, line `#26262F`, ink `#F5F5F7` / `#A1A1AE`, ember `#FF5A1F`.
- Keep the plain-text link under the button. Some clients and corporate scanners strip the button.

## Checking a change

Registration and password reset against the deployed project, timing the arrival against the P1-6 criterion (under
two minutes), and confirming the link lands on `/verify` or `/reset-password` with a `token_hash` query parameter and
ends signed in. That check needs a real inbox and the provider dashboard, so it is recorded as human evidence in the
roadmap rather than run by CI.

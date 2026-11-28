# Media and Resource Upload Pipeline — P10-4 Implementation Plan

| Field | Value |
|---|---|
| Document ID | SN-UPL-001 |
| Title | P10-4 Media and Resource Upload Pipeline with Processing States — Implementation Plan |
| Version | 0.1 |
| Status | Delivered — slices A–E landed 24 November 2026 |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 24 November 2026 |
| Authority | [SN-FS-CM-001](../05-FUNCTIONAL-SPECIFICATIONS/COURSE-MANAGEMENT.md) §4 F05/F06/F24, §5 SN-BR-308, §7, §8; SN-API-050, SN-API-026; SN-ADR-009; SN-SDD-001 §10 |
| Related | SN-SEC-001 §8 (content protection), SN-SEC-001 §9 (file-upload abuse), SN-DBD-001 §4.4, SN-API-001 §2.1/§5 |
| Predecessor | [SN-ICA-001](P10-3-INSTRUCTOR-AUTHORING-PLAN.md) (P10-3, `DONE`) |

---

## 1. Purpose and entry condition

P10-4 gives an approved instructor a way to put a real file behind a lesson and hand it to learners safely:
ask the server for permission to upload, upload straight to private object storage, let the server confirm
and record what landed, and deliver it only through a short-lived signed URL to someone entitled to it
(Roadmap P10-4, "Upload intents, validation, private storage, signed delivery").

**Entry condition.** P10-3 is `DONE`: the instructor editor exists, lessons of type `image` and `resource`
take an https link, and the authoring write policies are ownership- and approval-scoped. The roadmap row
carried `DEFERRED-R2`; the Product Owner's instruction to start P10-4 on 24 November 2026 lifts it.

**Exit condition.** `POST /api/v1/uploads/intent` (SN-API-050) issues a validated intent for an approved
author and nothing else; a private storage object is reachable only through a signed upload or a signed
download; an asset moves through `pending → ready` or `pending → rejected` with the reason recorded; an
attached image renders to a learner through a signed URL; `GET /api/v1/learn/{courseId}/resources/{id}`
(SN-API-026) returns a ≤15-minute signed URL to an entitled learner and refuses preview-only or
unentitled readers; and a SQL suite plus unit tests pin the refusals.

---

## 2. Authority map

| Requirement | Source | Slice |
|---|---|---|
| F05 upload media with validation (type, size, dimensions) and processing status | SN-FS-CM-001 §4 F05, §7 | B, C, D |
| F06 attach a downloadable resource per lesson with name, size and access rule | SN-FS-CM-001 §4 F06 | C, D |
| F24 issue signed media URLs bounded by entitlement and TTL | SN-FS-CM-001 §4 F24; SN-API-026 | C |
| Upload intent endpoint | SN-API-050; SN-SDD-001 §10 upload flow | C |
| Gated media is never a permanent public URL | SN-FS-CM-001 §5 SN-BR-308; SN-SEC-001 §8 | B, C |
| Resource TTL ≤ 15 minutes, entitlement checked per request | SN-SDD-001 §10; SN-SEC-001 §8 | C |
| Free/preview video stays YouTube (privacy-enhanced) | SN-ADR-009 | D |
| Type/size validation, no execution from upload paths | SN-SEC-001 §9; SN-FS-CM-001 §7 | B, C |
| Preview access never grants resources | SN-FS-CM-001 §8 | C |

The roadmap row's Authority cell reads `SN-FS-CM-F09…`; it is left as the owner wrote it. F09 is the R4
referral-threshold configuration and is not in this step: what P10-4 implements is F05, F06 and F24 —
the upload half of SN-FS-CM-001 that P10-3 deliberately deferred (SN-ICA-001 decision D2), plus the
SN-ADR-009 rule that free video stays on YouTube.

---

## 3. What already exists (read from the repository on 24 November 2026)

| Piece | Where | State |
|---|---|---|
| `catalogue.lessons.image_path`, `resource_path`, `resource_name`, `media_asset_id`, `media_source` | `20261116090004_catalogue.sql` | Present; `image_path`/`resource_path` hold an https link today |
| Lesson payload shaping (`imageUrl`, `resources[]`) | `modules/learning/adapters/lesson-payload.ts` | Present; no signing |
| Access gate (`catalogue.lesson_gate`, preview and entitled branches) | `20261116090007_rls.sql`; `modules/learning/adapters/postgres-learning-repository.ts` | Present; reusable for a resource request |
| Authoring port and application | `modules/authoring/**` | Present; image/resource lessons validate an https link |
| `record_course_audit`, `can_author_course` | `20261124120000_instructor_authoring.sql` | Present; the authoring capability this step reuses |
| Object storage table, upload route, storage adapter | — | **Missing** — this step |
| Signed delivery of an attached image or resource | — | **Missing** — this step |
| Confirmed processing state | — | **Missing** — this step |

---

## 4. Design

### 4.1 Two storage paths, one rule

SN-ADR-009 splits video in two and this step does not change it: free and preview video remains a YouTube
id embedded with the privacy-enhanced player, and protected streaming for paid courses is R3 (P4-5). What
P10-4 adds is the *third* row of SN-SDD-001 §10: images and downloadable resources live in a **private
object bucket** and are delivered only through signed URLs.

Sampling of the flow (SN-SDD-001 §10):

```
client → POST /api/v1/uploads/intent      server validates the request, reserves a path, returns a signed upload URL
client → PUT <signed upload URL>          direct to the bucket; the server never proxies the bytes
client → PATCH …/lessons/{id}             attach: the server confirms the object (size, type), marks it ready, stores its path
learner → GET …/lessons/{id}              images are signed for the payload
learner → GET …/resources/{id}            a resource is signed for 15 minutes after the entitlement check
```

### 4.2 Processing states

`media.assets` carries one state per upload, and nothing is attached that is not `ready`:

| State | Meaning | Set by |
|---|---|---|
| `pending` | An intent exists and a signed upload URL was issued | `media.request_asset` |
| `ready` | The object was confirmed in storage and passed the type/size rules | `media.confirm_asset` |
| `rejected` | The object that arrived broke the rules; the reason is stored | `media.confirm_asset` |

`rejected` is terminal for that intent: the author requests a new intent rather than retrying the same
path, so a refused object can never be swapped for a different one after validation.

### 4.3 Confirmation happens at attach, not at a new endpoint

SN-API-001 defines no "confirm upload" endpoint — its reserved upload row is SN-API-050 alone. The
specification's confirmation step ("server confirms and records metadata") is therefore folded into the
attach call that already exists: `PATCH …/lessons/{id}` (SN-API-048) with `imageAssetId` or
`resourceAssetId`. The server stats the object, records the state, and only then writes the lesson column.
A client cannot attach an asset it does not own, one that is still `pending`, or one whose confirmed size
or type breaks §7.

### 4.4 Delivery

- **Image lessons.** The lesson's `image_path` holds an object path rather than an https link. The payload
  shaper keeps an `https://` value exactly as it is; a non-URL value is signed for 15 minutes on each read.
- **Resources.** The payload keeps listing a resource by name and id (the lesson id), and the download is
  a separate request: `GET /api/v1/learn/{courseId}/resources/{lessonId}` returns a signed URL with a
  15-minute TTL after the same gate the lesson payload uses. Preview access never grants resources
  (SN-FS-CM-001 §8), so only an entitled learner is signed.
- **Expiry.** The signed URL is produced by the storage provider and carries its own token and expiry;
  the response also reports `expiresAt` so a player can refresh before the link dies.

---

## 5. Decisions

| # | Decision | Reason |
|---|---|---|
| D1 | Storage is a **private Supabase Storage bucket** (`MEDIA_BUCKET`, default `course-media`), reached server-side with the service-role key through one adapter | Supabase is already the database and auth provider; the bucket and the signed URLs are its documented mechanism. The key never leaves the server: intents and downloads are signed server-side and only the short-lived URL reaches the browser |
| D2 | The client uploads **directly** with a signed upload URL; the application never proxies bytes | SN-SDD-001 §10's flow; a serverless function should not stream a 200 MB file |
| D3 | Asset paths are **generated by the database** (`<account>/<uuid>.<ext>`), never taken from the client | A client-supplied path is a path-traversal and overwrite vector (SN-SEC-001 §9) |
| D4 | Confirmation is folded into the attach call (SN-API-048), because SN-API-001 defines no confirm endpoint | Specs win: no invented endpoint; the object is stat-ed before it is attached |
| D5 | Only `image` and `resource` assets are uploaded in this step; thumbnails keep the https link P10-3 shipped | The catalogue renders a thumbnail to anonymous visitors and needs a cacheable URL; a per-request signed thumbnail is a public-serving design question (bucket policy, image optimisation) that belongs with the catalogue work, not with private learner media. Recorded as carried forward |
| D6 | Free and preview video stays a YouTube id (SN-ADR-009); no video upload | R1/R2 have no paid courses, and protected streaming is P4-5/R3 |
| D7 | Resource content types are an **allow-list plus a deny-list**: PDF, ZIP and the Figma archive types are allowed, HTML/SVG/JavaScript are refused, and everything else is stored as `application/octet-stream` with `Content-Disposition: attachment` | §7 allows "PDF/ZIP/Figma/other", so an exhaustive allow-list would reject legitimate resources; refusing the types a browser can execute on our origin covers SN-SEC-001 §9's "no execution from upload paths" |
| D8 | An asset is not deleted when a lesson drops it; rows and objects are retained for the course's life + 1 year (SN-DBD-001 §8) | Retention is the specification's, and an unused object is cheaper than a broken lesson |
| D9 | The 16:9 ≥1280×720 thumbnail dimension rule (§7) is enforced for images only as a client-side hint, not server-side | No image decoder is available in this stack; the size and type rules are enforced, and the dimensions rule is recorded as unenforced rather than claimed |
| D10 | An oversized or wrongly typed object marks the asset `rejected` with its reason instead of leaving it `pending` | "Processing status" must be observable; a stuck `pending` row is not a state an author can act on |
| D11 | A lesson stores **the asset reference** (`image_asset_id`, `resource_asset_id`) beside the storage path | The editor must resend *something* on the next autosave, and the path is the server's to write (D3); the reference is the only value a client may name, and the attach re-confirms it idempotently |
| D12 | `catalogue.lessons.resource_size_bytes` records the size the provider reported, and the payload exposes it | F06 asks for name, size and access rule; an https link leaves the size null because the platform cannot know a file it does not host |
| D13 | The **effective resource ceiling is 50 MiB** — the lower of SN-FS-CM-001 §7's 200 MB and the storage plan's `fileSizeLimit: 52428800` — and the intent refuses an oversized resource with `Resources are limited to 50 MB.` before it reserves an asset or signs a URL | The provider refuses an object over 50 MiB with `413 EntityTooLarge` at the PUT, so admitting 50–200 MB only produced a failed upload after a successful intent. `RESOURCE_LIMIT_BYTES` is `min` of the two figures and `20261128120000_resource_storage_ceiling.sql` applies the same 50 MiB in `request_asset`/`confirm_asset`, with the plan's evidence recorded above |

---

## 6. Security cases (proven by `supabase/tests/media_upload_pipeline.sql`)

| # | Case | Expected |
|---|---|---|
| S1 | Approved instructor requests an image intent | `pending` row, path under their own account, upload URL issued |
| S2 | Pending applicant, revoked instructor, learner | `42501` from `request_asset` |
| S3 | Image over 5 MB, or a GIF/SVG image | `22023` before any row exists |
| S4 | Resource over the 50 MB storage ceiling (or over the 200 MB product rule), HTML or an SVG resource | `22023` |
| S5 | A blank or 121-character file name | `22023` |
| S6 | Another account confirms the first account's asset | `42501` |
| S7 | Confirmed object breaks the size/type rule | `rejected` plus the stored reason |
| S8 | Confirming an already-ready asset | Idempotent, still `ready` |
| S9 | Attaching a `pending` or foreign asset | no path returned; the attach is refused |
| S10 | `anon` executes any `media` function | no grant |
| S11 | Direct table access by `authenticated` | no table privilege; RLS on with no policy |
| S12 | Resource requests: anonymous, unverified, unentitled, preview-only | `401`, `403 email_verification_required`, `403 entitlement_required`, `403 entitlement_required` (preview is not a resource right) |

---

## 7. Slices

| Slice | Content | Commit |
|---|---|---|
| A | This plan; roadmap row to `IN PROGRESS`; RESUME-STATE; EXECUTION-LOG | `378ba04` |
| B | `supabase/migrations/20261124140000_media_upload_pipeline.sql` (asset table, states, request/confirm functions, grants) and `supabase/tests/media_upload_pipeline.sql` wired into `verify_local.py` | `b1d0949` |
| C | `modules/media` (domain, ports, application, Postgres and storage adapters), `POST /api/v1/uploads/intent`, `GET /api/v1/learn/{courseId}/resources/{lessonId}`, attach-by-asset in the authoring lesson path, signed image in the lesson payload, unit tests | `1b399a9` |
| D | `components/instructor/asset-upload.tsx` wired into the instructor lesson editor for image and resource lessons, with the processing state shown; the reference chain: intent → PUT → attach; `20261124150000_lesson_resource_size.sql` adds the asset references and F06's size | `3bfb654` |
| E | Roadmap `DONE` with SHAs and evidence, this plan to `Delivered`, RESUME-STATE handoff, log closure | `P10-4 slice E` |

## 9. Delivered scope and carried-forward items

Delivered: upload intents for images and resources with SN-FS-CM-001 §7 validation at the intent, the confirm
and the attach; a private storage object reachable only by a signed URL; the `pending → ready / rejected` state
with its reason; signed images in the lesson payload on both read paths; a 900-second signed resource download
behind the entitlement check; the instructor upload control; and F06's resource name, size and access rule.

Carried forward, and named rather than hidden: the `course-media` bucket does not exist yet (owner action, §8);
all four pending migrations are on the hosted database (applied 2026-11-24, 29 = 29); no surface was opened in a browser, so the upload
stages and the download button are the markup contract rather than an observation; thumbnails still use an https
link (D5); and the `LESSON_READ_PATH=postgrest` prototype reports a null resource size until its RPC is replaced
(§8).

---

## 8. Environment and carried-forward items

| Item | State |
|---|---|
| Bucket `course-media` (private) | **Created 2026-11-24** on `acfeorsescznlduojrxb`: `public: false`, no MIME allowlist, `file_size_limit` 52 428 800 (50 MiB). Proved by a signed upload → stat → signed download round trip, with unsigned reads and anonymous listing refused |
| `MEDIA_BUCKET` | Optional override; defaults to `course-media` |
| `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Already documented in SN-SDD-001 §16 and used by the deployment |
| Bucket size limit | **50 MiB — the project's plan ceiling, not the ≥ 200 MB this row asked for.** 51, 52, 100, 150 and 200 MB are all refused with `413 EntityTooLarge`, and the project reports `fileSizeLimit: 52428800`, so the cap is the project setting rather than the bucket. **Resolved 2026-11-28 (D13):** the pipeline now treats 50 MiB as the effective resource ceiling, so a 50–200 MB resource is refused at the intent with `Resources are limited to 50 MB.` instead of failing at the PUT. Raising the ceiling remains a plan change |
| `20261124140000_media_upload_pipeline.sql` on the hosted database | **Applied 2026-11-24**, with the three earlier pending migrations (see §9); read back as `media` schema, two enums, `media.assets` with RLS and no policies, five functions and `authenticated` execute on the four entrypoints |
| Browser check | **Not possible in the cloud shell.** No surface is rendered here |
| Stateless lesson read | `public.lesson_read` was shaped in `20261121120000` and does not expose `resource_size_bytes`, so on the `LESSON_READ_PATH=postgrest` prototype a resource's size reads null. The pg path and the payload expose it. Replacing that function is a follow-up migration, not a change to this step's scope |
| Resource access rule | F06's "access rule" is the course's entitlement: a resource is downloadable by an entitled learner only (SN-FS-CM-001 §8). There is no per-resource rule in the schema and none is invented here |

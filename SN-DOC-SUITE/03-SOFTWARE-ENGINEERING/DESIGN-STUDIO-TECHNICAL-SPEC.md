# Technical Specification — AI Design Studio (SN-DSS-001)

| Field | Value |
|---|---|
| Document ID | SN-DSS-001 |
| Module ID | SN-MOD-025 |
| Version | 1.0 |
| Status | Approved — 20 December 2026 (Product Owner and Technical Lead, P16-2 start) |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 20 December 2026 |
| Release | R7 (P16-1 … P16-8) |
| Related | SN-FS-STU-001, SN-DEC-027, SN-DEC-038, SN-ADR-030…033, SN-DBD-001 §14, SN-API-001 §3.12, SN-SEC-002 §9.3 |

---

## 1. PURPOSE AND SCOPE

This document defines how the AI Design Studio is built: the structured design document, the renderer, the
separate image worker, assets and storage, fonts and licences, protected regions, exports, retention, the QA corpus
and the build order. It is the technical authority named by the P16 roadmap row.

The Studio is a new module, `modules/studio`, in the existing Next.js modular monolith. It adds one separate
stateless Python worker for deterministic image work and headless rendering (SN-ADR-031), a `studio` Postgres
schema, private Supabase Storage buckets, and Studio routes and screens. It reuses the R6 AI platform (`AiProvider`,
safety, runs, credit ledger, spend cap) and never adds a second provider path.

**Not in P16-1:** no migration, route, worker container or code is built here. P16-2 starts after this spec and
SN-ADR-030…033 are approved.

---

## 2. ARCHITECTURE

```
Browser (Next.js client)
  /studio shell, editable canvas, layers, compare
        │  same-origin JSON/SSE; session cookie; no provider key
        ▼
Next.js app (modular monolith)
  modules/studio — projects, versions, assets, jobs, exports, templates
  modules/ai     — safety, prompts, AiProvider, ai.runs, credits, spend cap
        │                                   │
        │ SQL (RLS, security-definer RPCs)  │ HMAC-signed job dispatch
        ▼                                   ▼
PostgreSQL (studio schema)          Python Studio worker (separate container)
  projects, versions, assets,          OpenCV, Pillow, Tesseract OCR, rembg/ONNX,
  jobs, protected_regions,             headless Chromium renderer, font shaping
  exports, templates, fonts, pricing   no DB credentials, no AI provider key
        │                                   │
        └────────── Supabase Storage (private buckets, signed URLs) ──────────┘
              studio-assets (uploads/generated/masks)   studio-exports (renders)
```

**Responsibilities**

| Component | Does | Does not |
|---|---|---|
| Next.js `modules/studio` | Auth, ownership, validation, project/version state, job creation, credit hold/capture, signed URLs, dispatch and callback verification, templates, admin settings | Call the AI provider directly (delegates to `modules/ai`), run heavy image processing in a request |
| Next.js `modules/ai` | Safety classification, prompt/orchestration, `AiProvider` calls, cost/credit metering, `ai.runs` recording | Know about pixels, masks or design rendering |
| Python worker | Decode/normalise images, OCR, segmentation/masks, compositing, diff comparison, deterministic document render and PNG/JPG/PDF export | Open the database, hold a provider key or storage service key, serve users directly |
| PostgreSQL `studio` | Authoritative projects, versions, jobs, assets metadata, templates, fonts, prices; RLS and owner RPCs | Store image bytes (only metadata, hashes and storage paths) |
| Supabase Storage | Private object storage for assets and exports | Public buckets or object grants |

**Job dispatch and callback (SN-ADR-031).** When the app queues a job it commits a `studio.jobs` row with an
idempotency key, then sends one HMAC-signed `POST /jobs` request to the worker URL. The signed body carries the job
id, type, document JSON or asset references, pre-signed read URLs for inputs and pre-signed upload URLs for
outputs. The worker validates the signature and timestamp (5-minute window), processes idempotently by job id,
uploads outputs to the signed URLs, then calls the app's `POST /api/internal/studio/worker/callback` with its own
HMAC signature. A scheduled job (`/api/internal/jobs/studio`, every minute) re-dispatches queued jobs that were
not acknowledged and marks jobs failed after two attempts. No inbound public route reaches the worker; the worker
has no database login and no long-lived storage secret.

**Worker runtime.** Python 3.12 Linux container with FastAPI; Pillow, OpenCV, NumPy, `pytesseract` + Tesseract
OCR, `rembg`/ONNX segmentation, `fonttools`, and headless Chromium (Playwright) for rendering and export. Memory
limit 2 GB per worker; one job per process slot; concurrency scaled by container instances. It is hosted on a
container host chosen in P16-2; it does not run in Vercel functions because of image/OCR/Chromium memory and
duration limits. Cold start and queue latency are measured in P16-8.

---

## 3. STRUCTURED DESIGN DOCUMENT (schema v1)

The design document is JSON, `schemaVersion: 1`, at most 2 MB, validated on every read and write with the same
rules in TypeScript (app/editor) and JSON Schema in the worker. Unknown fields are rejected. Coordinates are CSS
pixels at 96 DPI in a top-left origin; the document is resolution-independent and exported at a scale.

```json
{
  "schemaVersion": 1,
  "id": "uuid",
  "title": "Ramadan lecture flyer",
  "designType": "event_flyer",
  "canvas": { "width": 1080, "height": 1350, "background": "#0B3D2E", "bleed": 0 },
  "direction": "auto",
  "palette": ["#0B3D2E", "#C9A227", "#FFFFFF"],
  "layers": [
    {
      "id": "uuid",
      "type": "image",
      "name": "Main photograph",
      "assetId": "uuid",
      "x": 0, "y": 0, "width": 1080, "height": 780,
      "fit": "cover", "crop": null,
      "opacity": 1, "radius": 0,
      "z": 1, "locked": false, "hidden": false,
      "protection": "editable"
    },
    {
      "id": "uuid",
      "type": "text",
      "name": "Headline",
      "text": "رمضان lecture",
      "x": 80, "y": 820, "width": 920, "height": 160,
      "fontId": "noto-naskh-arabic-700",
      "fontSize": 76, "lineHeight": 1.2, "letterSpacing": 0,
      "color": "#FFFFFF", "align": "start", "direction": "auto",
      "z": 2, "locked": false, "hidden": false,
      "protection": "protected"
    }
  ]
}
```

**Allowed layer types:** `text`, `image`, `shape` (`rect`, `ellipse`, `line`, `polygon`, `path` with a sanitised SVG
path limited to move/line/curve/close), `group` and `background`. Effects are limited to opacity, corner radius,
solid/gradient fill, stroke, shadow and blur; no scripts, filters, external URLs or HTML. Images are referenced by
`assetId`, never by a remote URL. Fonts are referenced by `fontId` in the approved registry, never by a font path.

**Rules**

- Canvas width and height are integers 64–6000; total text length per document ≤ 20,000 characters; layers ≤ 300;
  group nesting ≤ 3.
- Every layer has a stable UUID, a z-order index and a `protection` value (`editable`, `protected`, `optional`).
- Text is stored as Unicode text. Inline rich text, when added in P16-3, is an array of runs with per-run style
  overrides; the rendered width is measured by the renderer, not estimated in the stored document.
- A document hash is `sha256` of the canonical JSON (sorted keys). `studio.project_versions` stores each immutable
  snapshot with its hash; restoring writes a new version.
- Schema changes are versioned. A newer reader must read v1 for the life of the release; migration is explicit and
  tested with the QA corpus.

---

## 4. RENDERER AND EDITOR (SN-ADR-030)

**Canonical renderer.** One TypeScript module, `modules/studio/render/render-document.ts`, turns a validated
document into a single HTML snippet with inline CSS and SVG for shapes, plus a fixed CSP (`default-src 'none'`;
local font and image URLs only). It is the only renderer. The browser editor renders that same snippet in a
sandboxed same-origin document (or an equivalent canvas overlay binding layer controls to the document), and the
worker renders the identical snippet in headless Chromium for previews, exports and QA. No second layout engine
exists.

- **Real text:** text is HTML text with CSS `font-family`, `font-size`, `line-height`, `letter-spacing`, `text-align`
  and `direction`; Arabic shaping and bidi come from Chromium/HarfBuzz using the self-hosted font files. Text is
  never rasterised into an asset for editing.
- **Fonts:** `@font-face` points at approved font files served from a private/static font origin; the worker loads
  the same files from the repository/asset bundle. Missing glyph coverage is detected and reported as a quality
  warning (text never silently falls back).
- **Canvas:** the editor scales the rendered document (CSS transform) for zoom; hit testing uses layer geometry from
  the document. Undo/redo stores document patches, not screenshots. Locked and protected layers cannot be edited in
  the UI and are refused server-side.
- **Compare:** shows before and after versions side by side or as an overlay with a slider; protected-region diff
  results are listed separately.
- **Determinism:** rendering uses fixed viewport, device scale factor 1, UTC and the same Chromium version pinned in
  the worker image. PNG is the reference format for QA; JPG uses quality 90; PDF uses print CSS with fonts embedded
  and page size equal to   the canvas in points (px × 0.75).

**Implementation note (P16-3, 21 December 2026).** `modules/studio/render/render-document.ts` is the canonical
renderer (text, images, SVG shapes, groups, background, opacity, radius, shadow, blur and optional rich-text runs;
sanitised SVG path commands; fixed CSP page wrapper). The editor at `/studio/[projectId]` renders that markup and
applies edits with layer geometry, a document-state undo/redo history and autosave through SN-API-173. PNG/JPG
export rasterises the same markup in the browser at 1×/2×/3× (maximum 12,000 px per side); PDF export opens the
same markup as a browser print page sized to the canvas, where the browser embeds fonts and keeps text. Server-side
worker exports (SN-API-181/182 and `studio.exports` rows) remain pending the worker container host. Locked layers
are read-only in the editor and refused on save unless the change only unlocks them; protected layers are
read-only in the editor.



**Implementation note (P16-4, 21 December 2026).** Mode 1 runs in the Next.js app: `modules/studio/application/generate.ts`
calls the shared `AiProvider` adapter (`modules/studio/adapters/ai-design-provider.ts`) with the shared safety preamble,
using the enabled `fast_text` model from `studio.design_model()`. The model JSON is parsed into bounded fields, a
deterministic planner composes a schema v1 document with real text, approved fonts (Noto for Arabic/RTL, Inter for
Latin) and editable vector shapes, and a deterministic quality check reports `aiAssisted: true` with unresolved
warnings. Jobs use the existing `studio.create_job` / `place_job_hold` / `capture_job_hold` / `release_job_hold`
functions plus `studio.get_job`, `studio.finish_job` and `studio.cancel_job`; missing critical facts fail the job as
`needs_clarification` with the questions in `result` and release the hold in full. Raster image generation, worker
render/overflow/contrast checks and provider cost/margin rows in `ai.runs` are not built yet (SN-DEC-048); the
quality report states the vector-only visual limit. `feature_studio` and `feature_ai` stay false.

**Implementation note (P16-5, 21 December 2026).** Mode 2 and Mode 5 run in the Next.js app: `modules/studio/application/analyse.ts`
uses the shared `AiProvider` adapter with optional short-lived signed image URLs (up to four, https only) added to
the last user message for vision calls; the model comes from `studio.analysis_model()`, which returns the enabled
`vision` model or, when none is enabled, the enabled `fast_text` model (text-only Mode 5). Mode 2 requires an uploaded
project image and a `vision` model; Mode 5 answers `question` about an uploaded image or the current project document
(summary bounded to 12,000 characters). The model JSON is parsed into a bounded structured report (Mode 2: eleven named
sections, at least six required; Mode 5: up to five free-topic sections) with deterministic limit notes. Jobs use
`kind = 'analyze'` with payload `{ mode, assetId, question }`, credit holds under `analyse` or `consult`, and the report
is stored in `studio.jobs.result.report` (max 64 KB) with no `result_version_id`, no version save and no asset or
document change. OCR/layout worker measurements and provider cost/margin rows in `ai.runs` remain unbuilt (SN-DEC-049).
`feature_studio` and `feature_ai` stay false.

**Implementation note (P16-6, 21 December 2026).** Mode 4 runs in the Next.js app: `modules/studio/application/reference.ts`
takes the brief and one to four uploaded, rights-attested references, each tagged with exactly one role (`layout`,
`colour`, `typography`, `photo` or `decoration`; one reference per role). The brief and 5-minute signed image URLs
(https only, max four) go to the enabled `vision` model from `studio.analysis_model()`. The model returns the brief
interpretation plus role signals; only signals for the supplied roles are kept, and a colour signal replaces the
palette only when it has at least two valid hex colours. Composition is deterministic and role-separated: colour
changes palette and text contrast only; layout changes text alignment and margins only; typography changes approved
self-hosted fonts only (Noto for Arabic, Inter for Latin); decoration changes decorative vector shapes only (none,
circle or stripes); photo records placement guidance only. Reference text and logos are never copied; all text comes
from the brief. Colour palette extraction, layout grid detection and font matching metrics by the worker, raster
image generation and provider cost/margin rows in `ai.runs` remain unbuilt (SN-DEC-050). Jobs use `kind = 'generate'`
with payload `{ mode: 'reference', brief, references }`, the `reference` credit price and the existing job functions;
`feature_studio` and `feature_ai` stay false.

**Implementation note (P16-7, 22 December 2026).** Mode 3 runs in the Next.js app: `modules/studio/application/precision.ts`
builds the protection graph from each layer's `protection` field and `studio.protected_regions` rows saved by SN-API-180
(element class rows and normalised rect or polygon regions; Protected wins over Optional and Editable on overlap; locked
layers are read-only). The instruction and a bounded document summary go to `studio.analysis_model()`, with a 5-minute
signed image URL (vision model only) when an uploaded rights-attested image is attached to help locate the target. The
model returns bounded layer changes, optional suggestions and protected requests only; it cannot change protection
classes. Deterministic apply changes only Editable layers, or Optional/Protected layers the user explicitly confirms
(`confirmOptional`/`confirmProtected`); Protected or locked targets fail with `protected_target` and release the hold,
Optional-only plans fail with `confirmation_required` and release the hold, and no-change plans fail with `no_change`.
Before/after comparison runs on document values and raises a diff flag for any change outside the authorised layers, on
Protected layers or on unconfirmed Optional layers; a clean result saves a new immutable version and captures the `edit`
hold, and a flagged result returns `pendingDocument` so the user accepts it through SN-API-173 with the flags recorded
in the version note. Projects with no editable document (flattened images) are refused with `flattened_image_unsupported`
before any job or hold; the quality report carries the honest flattened-image limit note. Migration
`20261222090000_studio_mode3.sql` adds `studio.list_regions(uuid)` and `studio.save_regions(uuid, jsonb)`. The worker
OCR, segmentation, mask, compositing and pixel-difference map from §5 remain unbuilt (SN-DEC-051). `feature_studio` and
`feature_ai` stay false.

**Implementation note (P16-8, 22 December 2026).** Templates and Admin Studio management run in the Next.js
app: `modules/studio/application/templates.ts` adds `SN-API-183` (published template list; `?templateId=`
document for a signed-in 18+ account), template use through `SN-API-171` `POST /api/v1/studio/projects` with
`templateId`, `SN-API-184` Administrator template list/create/edit/publish/archive/reorder and `SN-API-185`
Administrator/Finance overview, flag, font and price management. Migration
`20261223090000_studio_templates_admin.sql` adds owner functions `studio.get_published_template(uuid)` and
`studio.use_template(uuid, text)` (copies a published template into a new owned project as immutable
version 1), Administrator functions `studio.admin_list_templates()`, `studio.save_template(...)` (audited
`studio.template_saved`, slug uniqueness), `studio.set_feature_studio(boolean)` (audited
`studio.feature_flag_updated`), `studio.set_font_enabled(text, boolean)` (licence evidence required, audited
`studio.font_updated`) and staff read functions `studio.admin_studio_overview()` and
`studio.admin_list_pricing()` (Administrator, Finance, Super Administrator; writes stay Administrator-only).
`/admin/studio` shows the switch, template editor, font registry, prices, queue, failed jobs and usage/cost;
Finance reads read-only. Provider cost and margin are reported `null` with a limit note because Studio jobs
do not yet write `ai.runs` cost rows (SN-DEC-048…052). The QA corpus `tests/studio-evals/corpus.json` v1 holds
34 automated cases and 6 pending cases; `tests/unit/studio/qa-corpus.test.ts` runs them deterministically.
`supabase/tests/studio_templates_admin.sql` covers templates, admin writes, Finance read-only, audits and
licence evidence. Server-side worker exports (SN-API-181/182), the worker container, human visual review,
the capped provider sandbox run and the cost/margin review remain open; the R7 gate (SN-QG-001 §5.6) is
assessed in SN-ACC-005 and is **not signed**. `feature_studio` and `feature_ai` stay false.

---

## 5. PRECISION EDITING AND PROTECTED REGIONS (SN-ADR-033)

1. **Input:** the uploaded flattened image or the current document, plus the user instruction.
2. **Protection graph:** the user or the AI proposes classes: Editable, Protected, Optional. In a structured design
   they attach to layers. On a flattened image they are `studio.protected_regions` rows: normalised rectangles or
   polygons and an optional mask asset (PNG grayscale). Protected wins over Optional and Editable when regions overlap.
3. **Locate target:** OCR (Tesseract with word boxes) selects the target text or shape; segmentation (`rembg`/ONNX)
   selects objects and background. The chosen region and its surrounding background are extracted as a mask.
4. **Edit:** the AI platform generates replacement content or the worker composites replacement text with matched
   font size, weight, colour, alignment and background; the mask limits compositing to the Editable region.
5. **Compare:** the worker renders/compares the before and after at the same size and computes a pixel-difference
   map. Outside the authorised Editable mask, any pixel cluster above the tolerance (more than 0.5% of pixels in a
   connected cluster with per-channel delta > 2/255) is a **diff flag**. Inside Protected or unapproved Optional
   regions, any change is a diff flag.
6. **Delivery:** the user sees the result, the diff flags and the limit note for flattened images. A flagged result
   is not saved as the project's current version until the user accepts it; accepting records the flags in the
   version note. Clean results save directly.
7. **Honest limit:** for flattened images the interface states that merged text/graphics cannot always be separated
   cleanly; masks and reconstruction are best-effort and every diff flag is shown. No guarantee of pixel-perfect
   preservation is claimed.

---

## 6. MODES — TECHNICAL FLOW

| Mode | App orchestration | Worker | Provider |
|---|---|---|---|
| 1 — Create from text | Brief interpreter → plan → asset requests → document composition → quality check | Render preview, check overflow/contrast, rasterise generated assets | Text/vision plan and composition via `AiProvider`; image generation for assets |
| 2 — Analyse design | Vision analysis through `AiProvider` on signed image URL; structured report saved | Optional OCR/layout measurements | Vision/text |
| 3 — Precision edit | Build protection graph → locate target → plan edit → apply → diff → accept | OCR, masks, segmentation, compositing, diff map | Vision/text for interpretation and replacement content |
| 4 — Reference creation | Extract role-tagged style signals per reference; plan; compose editable document | Colour palette extraction, layout grid detection, font matching metrics | Vision/text/image |
| 5 — Consultation | Vision/text analysis; explanation and recommendations only | Optional measurements | Vision/text |

All provider calls pass `modules/ai` gates: flag, verified active account, 18+ for Studio, input safety,
rate limit, credit hold, spend cap; output safety; then capture or release. The worker never calls a provider.

**Clarifying questions:** the brief interpreter returns `missingCritical` only for facts without which the design
would be wrong (business/organisation name, contact details, date/time/venue when the user asks for an event flyer).
Style, palette, font, decoration and layout are chosen by the system and remain editable.

---

## 7. WORKER JOBS

`studio.jobs` states: `queued → dispatched → running → succeeded | failed | cancelled | expired`. A job row holds
`kind` (`generate`, `analyze`, `edit`, `export`, `render_check`, `purge`), `payload` (validated, no image bytes),
`idempotency_key`, `attempts`, `max_attempts` (2), `credit_hold_id`, `provider_run_id`, `error_code`, timestamps
and `expires_at`. The worker receives a signed request and returns `202`; only the signed callback changes state.
A duplicate delivery with the same job id returns the prior result without work. Cancelling sets `cancelled` and
the worker drops the result; credits release in full. Job timeouts: 60 s for text/analysis, 180 s for generation or
edit, 60 s for export; a timeout is a failure with full release.

---

## 8. ASSETS, STORAGE AND FONTS (SN-ADR-032)

**Buckets.** `studio-assets` (uploads, generated images, masks) and `studio-exports` (rendered files), both
private. Objects are keyed `{accountId}/{projectId}/{assetId}/{sha256}.{ext}`. No public bucket, no anonymous
object grant. The app returns signed URLs valid for 5 minutes. Download responses set
`Cache-Control: private, no-store`.

**Upload pipeline.** The app verifies session, size (≤ 20 MB), pixel bounds (≤ 6000 px), magic bytes and decode
with Pillow/`sharp`; strips EXIF GPS and other metadata except orientation and ICC profile; stores the normalised
file and its SHA-256. Rejected uploads leave no object. Per-account limits: 30 uploads/hour, 200 MB total active
project assets (quota). PDF, SVG, GIF, animated WebP, HTML and archives are refused.

**Font registry.** `studio.fonts` holds id, family, weight, style, scripts, file path, licence (`OFL-1.1`,
`Apache-2.0`), licence source URL, version and enabled flag. Only fonts self-hosted from the repository/bundle with
a recorded licence are served. A font with missing licence evidence cannot be enabled. Candidate families:
Inter (OFL) for Latin UI/body, and Noto Naskh Arabic and Noto Sans Arabic (OFL) for Arabic; final set is fixed in
P16-3 and pinned in the QA corpus. System fonts are never relied on. Users cannot upload fonts in R7. **P16-3 fixed
set:** Inter 400/600/700 (Latin) and Noto Sans Arabic 400/700 plus Noto Naskh Arabic 700 (Arabic), all OFL-1.1,
stored as Fontsource WOFF2 files in `public/fonts/studio/` with their OFL licence texts and seeded in `studio.fonts`
by `20261221090000_studio_fonts.sql`.

**Storage lifecycle.** Deleted project → purge job removes objects within 30 days. Exports expire after 90 days and
are then removed by the same purge job. Failed uploads or jobs remove temporary objects immediately. Worker temp
files live in a per-job directory removed on completion and on container restart, with a 24-hour hard sweep.

---

## 9. DATABASE (summary; full tables in SN-DBD-001 §14)

The `studio` schema has RLS enabled and forced on every table and no direct client writes:

- `studio.projects` — owner, title, mode, current_version_id, design_type, status (`active`, `deleted`), timestamps,
  deleted_at.
- `studio.project_versions` — project, version number, immutable `document` jsonb, `document_hash`, note, created_by,
  created_at. Unique (project_id, version).
- `studio.assets` — project, kind (`upload`, `reference`, `generated`, `mask`, `export`), storage_path, sha256,
  mime, width, height, bytes, source, rights_attested_at, created_at, deleted_at.
- `studio.jobs` — as in §7; `payload` excludes inline binary data and secrets.
- `studio.protected_regions` — project or asset, element_id (nullable), class, bbox/polygon normalised coordinates,
  mask_asset_id, confirmed_by, created_at.
- `studio.exports` — project, version, format (`png`, `jpg`, `pdf`), scale, storage_path, width, height, bytes,
  status, expires_at.
- `studio.templates` — title, slug, category, preview_asset_id, document jsonb, status (`draft`, `published`,
  `archived`), position, timestamps; staff-managed.
- `studio.fonts` and `studio.pricing` — as §8 and SN-FS-STU-001 §7 (`operation`, `credit_cost`, active); changes
  audited.
- `studio.project_reports` — reports of a published/project design for moderator review (open/reviewed/actioned/
  dismissed), no public gallery in R7.

Owner reads use RLS by `account_id`; all writes go through security-definer functions that take `auth.uid()`,
check `feature_studio`, 18+ and ownership, and write audit where staff act. A `studio_worker` role is **not** a
database login; the worker has no DB access.

---

## 10. ROUTES AND LIMITS

Studio routes are listed in SN-API-001 §3.12 (SN-API-171…185): projects and versions, uploads, generation,
analysis, precision edit, consultation, job status, protection regions, exports and templates; admin routes manage
templates, fonts, pricing and the `feature_studio` flag.

| Limit | Value |
|---|---|
| Upload | 20 MB, 6000 px per side; PNG/JPEG/WebP only |
| Project | 300 layers, 20,000 text characters, 2 MB document |
| Active heavy jobs per account | 1 generation/edit at a time; 3 exports/hour; 30 jobs/hour, 200 jobs/day |
| API rate limits | 60/min reads; 10/min generate/edit; 30/min edits of document; 429 with `Retry-After` |
| Export | 1×, 2×, 3×; maximum output 12,000 px on either side; PDF page = canvas |
| Retention | Export 90 days; deleted project purge 30 days; worker temp 24 hours |

Credit prices are set in `studio.pricing` by an Administrator with audit and apply to future jobs only. Every
provider call is also subject to the global AI daily spend cap and AI rate limits.

---

## 11. QA CORPUS AND TEST STRATEGY

`tests/studio-evals/corpus.json` v1 (written in P16-8, extended from P16-3) holds at least 24 cases with input
documents/images, briefs, reference role tags, expected text, expected protection classes and pass thresholds:

- **Mode 1:** text-only business flyer, event flyer, religious event flyer, product advert, social post, each with
  missing-critical-fact questions checked (ask only when critical).
- **Mode 2:** analysis of a real-looking flyer produces a report and no image change.
- **Mode 3:** replace text, replace background, replace photograph, preserve a protected logo, preserve protected
  organisation name, preserve protected Arabic text; each checked with a pixel diff outside the authorised mask
  (zero flagged clusters in the fixture, and one fixture where an intentional synthetic change must be flagged).
- **Mode 4:** layout reference, colour reference, typography reference, photo reference; each must affect only its
  tagged role.
- **Mode 5:** consultation answers on composition, colour and typography with no change.
- **Renderer/export:** Arabic shaping and RTL, mixed English/Arabic line, long-text overflow, missing glyph, PNG at
  1×/2×, JPG quality, PDF text extraction matches the document text, 300-element stress document.
- **Adverse:** 21st MB upload, fake extension, SVG upload, under-18 account, anonymous caller, flag off, credit
  hold failure, worker timeout, duplicate callback, protected region edit attempt, deleted project purge.

Automated tests compare renderer output to golden PNGs with a perceptual and pixel threshold (SSIM ≥ 0.995 for
unchanged fixtures; protected-region diff = 0 flags outside authorised masks), extract text from PDF/OCR to match
the document text, and assert API/RLS/credit rules. A human visual review of the golden set is recorded in P16-8.
No provider call runs in automated tests; one capped sandbox run is a release-gate item.

---

## 12. SECURITY, PRIVACY AND OBSERVABILITY

- **Authorization:** owner-only RLS; moderators only via a report; support reads audited; admin templates/fonts/
  prices audited; no direct table writes.
- **Worker isolation:** HMAC-signed dispatch and callback, timestamp window, replay protection by job id, no DB
  login, no provider key, egress restricted to the app and Supabase Storage signed URLs.
- **Upload safety:** signature and decode checks, metadata stripping, no SVG/HTML/archive, private bucket,
  `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff` on downloads, no script execution from
  uploaded files.
- **Prompt injection:** text found inside uploaded images (OCR) and reference images is untrusted data; it cannot
  change system rules, protection classes or tool permissions; the AI cannot approve its own protected-region edits.
- **Privacy:** worker logs contain job ids, timings and error codes only; no OCR text, brief text, image bodies or
  prompts; telemetry is job counts, latency, failure rate, queue depth, render diff flags and cost.
- **Retention:** as SN-FS-STU-001 §8.

Studio threats are T-57…T-64 in SN-SEC-002 §9.3; controls are in SN-SEC-001 §16.

---

## 13. BUILD ORDER AND RELEASE GATE

P16-2 shell/schema/projects/versions/assets/credits → P16-3 renderer/canvas/exports/Arabic → P16-4 Mode 1 →
P16-5 Modes 2 and 5 → P16-6 Mode 4 → P16-7 Mode 3 precision editing and protected regions → P16-8 templates, admin,
QA corpus, acceptance and cost review.

The R7 release gate in SN-QG-001 §5.6 requires: approved SN-FS-STU-001 and SN-DSS-001; accepted SN-ADR-030…033;
migrations applied and RLS tested; QA corpus green with human visual review; Arabic/RTL evidence; protected-region
diff evidence; credit hold/capture/release and no-cash path evidence; legal review of Studio terms, upload rights
and privacy; child-safety review (Studio refused to under-18 accounts); fresh bundle scan and secret scan; one
capped provider sandbox run and cost review; and hosted backup passing. `feature_studio` stays false until the
gate is signed.

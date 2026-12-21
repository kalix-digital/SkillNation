# Functional Specification — SkillNation AI Design Studio (SN-MOD-025)

| Field | Value |
|---|---|
| Document ID | SN-FS-STU-001 |
| Module ID | SN-MOD-025 |
| Version | 1.0 |
| Status | Approved — 20 December 2026 (Product Owner, P16-2 start) |
| Owner | Product Owner |
| Classification | Internal — Confidential |
| Date | 20 December 2026 |
| Release | R7 (P16-1 … P16-8) |
| Related | SN-CR-011, SN-SIP-001 §6, SN-DEC-027, SN-DEC-038, SN-FS-AI-001, SN-FS-AIC-001, SN-DSS-001, SN-ADR-030…033 |

---

## 1. PURPOSE

SkillNation Design Studio is an editable graphic-design application with AI assistance. It is not an image
generator with a text box. Its source of truth is a **structured design document**: real text, shapes, images,
layers, fonts, colours and positions. A renderer turns that document into the design, so text stays accurate and
editable and exports come from the same source.

The Studio supports five modes:

1. **Mode 1 — Create from text:** a written brief becomes a design with no upload required.
2. **Mode 2 — Analyse an existing design:** a professional report, with no edit unless requested.
3. **Mode 3 — Precision editing:** change only the authorised regions of an existing image or design.
4. **Mode 4 — Reference-based creation:** uploaded references carry named roles (layout, colour, typography, photo).
5. **Mode 5 — Consultation:** professional design advice and explanations, with no edit.

The Studio is gated by `feature_studio` (false by default). Any AI provider call inside the Studio also passes
through the R6 AI platform and requires `feature_ai` on, the AI safety checks, the credit hold and the spend cap.

The Studio does not replace the AI Assistant. Design briefs in `/ai` continue to route to `/studio` under
SN-FR-273. The Studio never creates a course entitlement, refund, grade, certificate or account change.

---

## 2. ACTORS AND ACCESS

| Actor | Access |
|---|---|
| Visitor | Public `/studio` and `/studio/templates` information only while `feature_studio` is on; no project, upload or provider call |
| Learner (18+) | Use the Studio on a signed-in, active, email-verified account with `studio.use`; own projects, assets, versions, exports and credits |
| Account under 18 | **Refused** by the Studio (SN-FR-277): no project creation, upload, render or Design Studio generation until legal and child-safety review approves more |
| Instructor | Same as learner; no extra Studio management rights |
| Moderator | Review reported Studio content when a report exists; audited content view only |
| Administrator | `studio.manage`: templates, fonts, pricing, limits, `feature_studio`, queue and cost view; may disable a project or template with audit |
| Finance Manager | Read Studio usage, credit consumption, provider cost and margin reports; no template or settings write |
| Support Agent | Read project status, job status and credit balance for a ticket, audited; no asset or prompt content by default |

AI is never available to suspended or deactivated accounts. Anonymous callers receive `404` on every Studio API
while the flag is off.

---

## 3. DATA OWNED

`studio.*` tables in SN-DBD-001 §14 and the shared `ai.*` credit ledger and provider runs. The Studio owns:

- **Projects** — title, mode, owner, current design document version, soft-delete state.
- **Project versions** — immutable snapshots of the design document with a hash and note.
- **Assets** — uploaded references, generated images, masks and derived files in private storage.
- **Jobs** — brief, analysis, edit and export jobs with status, credit hold, attempt count and error code.
- **Protected regions** — region masks or element classifications attached to a project or asset.
- **Exports** — rendered PNG, JPG or PDF files with format, scale and expiry.
- **Templates** — staff-curated starting designs with categories and status.
- **Pricing and fonts** — published Studio operation prices and the approved font registry.

Personal data held: account id, project titles, brief/instruction text, uploaded images (which may contain faces or
other personal data), generated designs and job metadata. Project content is visible only to its owner; staff
access is limited to reports, moderation and audited support diagnostics.

---

## 4. FIVE MODES

### 4.1 Mode 1 — Create from text

The user submits a brief in plain language. The Studio runs a six-stage pipeline:

1. **Brief interpretation** — feature the design type, purpose, audience, required text and style; list only
   **critical** missing facts (for example business name or contact details) as clarifying questions. Do not ask
   about choices that a professional designer can make (font, decoration, spacing, palette).
2. **Design planning** — decide hierarchy, layout grid, typography roles, palette, spacing, alignment and balance from
   the approved templates and layout rules.
3. **Asset generation or selection** — generate or select the needed images, backgrounds, patterns and decorations
   through the AI platform. Visual assets never carry the final body text.
4. **Composition** — write a valid structured design document (SN-DSS-001 §3) with real text layers, shapes, image
   layers and protection classes.
5. **Quality check** — spelling, text accuracy, contrast, alignment, overflow, cropping, image resolution, missing
   fields and design consistency. Fix defects before delivery where the fix is deterministic.
6. **Editable delivery** — save a version and open the design in the editable canvas. The response includes the
   quality-check report and any unresolved warnings; it never claims perfect output.

A design created from text is delivered as editable layers wherever the renderer produced it. Flattened output is
allowed only when the user asks for a flat export.

### 4.2 Mode 2 — Existing-design analysis

The user uploads an existing flyer, poster, banner or other image. The Studio returns a structured professional
report on composition, typography, font choices, colour, image quality, alignment, spacing, hierarchy, branding,
readability and presentation, with concrete suggestions. **It does not edit the image** in this mode. An edit needs
a separate Mode 3 request.

### 4.3 Mode 3 — Precision editing

The user asks for a specific change, for example: "Change the venue to [new venue]. Do not touch anything else."

Before any change, the Studio classifies every element or region as one of three classes:

| Class | Meaning | Rule |
|---|---|---|
| **Editable** | The user authorised this element for modification | May change within the instruction |
| **Protected** | Must remain unchanged (for example logo, organisation name, Arabic text) | Must not change; any change is a defect |
| **Optional** | The AI may recommend a change but must not apply it without permission | Suggest only; change only after explicit confirmation |

The Mode 3 pipeline: analyse the whole image, locate the target (OCR for text, masks for objects/background),
find the surrounding background and typography, replace only the authorised region, composite the result, then
compare the before and after renders. **Any unintended change outside the authorised region is reported as a diff
flag before the user accepts the result.** For flattened images where text and graphics are already merged, the
Studio shows an honest limit note: perfect preservation cannot be guaranteed, and a flagged result is presented for
review, not claimed as exact.

### 4.4 Mode 4 — Reference-based creation

The user uploads one or more reference images and tags each with a role: `layout`, `colour`, `typography`, `photo`
or `decoration`. A reference may carry one role; roles are respected separately. The Studio must not blend every
reference into an average. Text and logos inside a reference are not copied as content unless the user owns them
and explicitly asks; the style role is extracted as guidance (for example grid, palette, type pairing).

### 4.5 Mode 5 — Consultation

The user asks a design question about an uploaded image or a current project (for example "Is this flyer
professionally designed?", "What should I improve?", "Is this colour combination suitable?"). The Studio returns an
explanation and prioritised recommendations. **It changes nothing** unless the user starts a separate edit.

---

## 5. DESIGN DOCUMENT AND EDITING RULES

- **One source of truth.** The structured design document is stored as JSON validated against schema version 1
  (SN-DSS-001 §3). It holds canvas size, background, layers/elements (text, image, shape, decoration, group), fonts,
  colours, positions, alignment, layer order, effects and locked/protected state.
- **Real text.** Text is stored as text and rendered by the renderer with an approved font. AI-generated images
  never draw the final text into a raster to fake editability.
- **Layers and canvas.** The user can select, move, resize, reorder, group, lock, hide and delete elements; undo and
  redo work on document changes; zoom, fit and before/after compare are available; edits autosave as a new version
  with a short note.
- **Arabic and right-to-left.** Arabic text is stored as real Unicode text with direction and shaping handled by
  the renderer. Arabic text is not mirrored, clipped or converted to images. Mixed-direction lines follow Unicode
  bidirectional rules.
- **Fonts.** Only approved self-hosted fonts appear in the picker. Font licences are recorded in the font registry
  (SN-ADR-032). User font uploads are not offered in R7.
- **Exports.** PNG, JPG and PDF export from the current saved version at the document size and at 1×, 2× or 3×
  scale (bounded by a maximum pixel limit). PDF keeps text as text where the font permits and embeds fonts; PNG/JPG
  are raster renders. Exports are not screenshots of the browser window.
- **Versions.** Every generation, edit, manual document change and restore writes an immutable version. The owner
  may restore an older version; restore writes a new version rather than deleting history.
- **Templates.** Staff publish templates with categories, a preview and an editable document. Using a template
  copies it into the user's project; later template changes never alter existing projects.

---

## 6. ASSETS, UPLOADS AND RIGHTS

- **Accepted uploads:** PNG, JPEG and WebP only; SVG, HTML, PDF, scripts and archives are refused. The server checks
  the file signature, not only the extension or MIME header.
- **Limits:** at most 20 MB and 6000 px on either side per image; a per-project asset count and total storage limit
  apply; exceeded limits return `422` or `413` with a plain reason.
- **Rights attestation:** before uploading a reference or existing design, the user attests that they own it or have
  permission to use it. Uploaded references are never published or shown to other users.
- **Reference handling:** a reference is used only for the role the user assigns. Faces and personal data in
  uploads are not used to identify anyone and are not sent to a provider unless the user submits the image in a mode
  that requires provider vision analysis, which the interface states before the call.
- **Generated assets:** images generated for a design may be used by the user in that design and its exports.
  Generated assets are not a guarantee of copyright clearance against third-party styles or trademarks; the Terms
  state the user is responsible for rights in logos, trademarks and supplied text/images.
- **Prohibited use:** the AI safety rules of SN-FS-AI-001 apply, including prohibited content, hate, harassment,
  fraud, impersonation and sexual content involving minors. A blocked generation writes a minimal safety event and
  releases the credit hold.

---

## 7. CREDITS, COST AND LIMITS

- Every billable Studio operation (generation, analysis, precision edit, reference plan, consultation and export
  above the free tier) reserves credits in the shared append-only AI credit ledger before work starts. The price
  comes from the audited Studio rate table, never from the client.
- On success the actual price is captured; on failure, refusal or cancellation the hold is released in full and no
  credit is charged. Partial work that produced no delivered asset is not charged.
- A provider call inside the Studio records model, token or image units, latency, provider cost in USD micros, FX,
  credit charge and margin as an `ai.runs` row. Deterministic image-worker work is recorded as a `studio.jobs` cost
  record with zero provider cost.
- Daily spend cap, per-account rate limits, concurrent job limits, maximum canvas size, maximum job duration and the
  `feature_studio` and `feature_ai` kill switches apply. Turning either flag off stops new Studio work on the next
  request with an audit entry. Existing projects and exports remain readable by their owner.
- No cash-out, transfer, resale or credit-to-cash path exists.

---

## 8. RETENTION AND DELETION

- A project and its versions stay until the owner deletes them or the account is deleted, or 12 months after last
  activity; the owner sees this in the project list and Privacy Policy.
- Deleting a project soft-deletes it immediately and purges its assets, exports and worker temporary files within
  30 days, except records kept for legal, tax, fraud or moderation obligations.
- Export files are kept 90 days after creation; the download link expires in 5 minutes and can be reissued while
  the export is kept.
- Worker temporary files are deleted at job completion or within 24 hours of failure. Worker logs hold job ids and
  timings only; no image bodies, OCR text or brief text.
- Moderation evidence and safety events follow the R6 periods: safety events 12 months, feedback/reports 24 months,
  credit and purchase records 7 years as financial records.
- An account deletion removes Studio content on the same 30-day purge path; credit ledger rows remain for the
  financial retention period and hold no design content.

---

## 9. REQUIREMENTS

| ID | Requirement | Release | Verify |
|---|---|---|---|
| SN-FS-STU-F01 | The Studio shall be gated by `feature_studio`, off by default, and every Studio API shall return 404 while it is off | R7 | T |
| SN-FS-STU-F02 | A signed-in active email-verified account aged 18+ shall create, list, open, rename, duplicate and delete its own projects; under-18, suspended and anonymous callers shall be refused | R7 | T |
| SN-FS-STU-F03 | The structured design document shall be the source of truth and shall be validated against schema version 1 on save, generation and export | R7 | T |
| SN-FS-STU-F04 | Every generation, edit, manual change and restore shall write an immutable project version with a hash, author and note | R7 | T |
| SN-FS-STU-F05 | The renderer shall draw real text with approved fonts, shapes, images and layers accurately at the document size, including Arabic and right-to-left text | R7 | T |
| SN-FS-STU-F06 | The canvas shall support select, move, resize, reorder, group, lock, hide, delete, undo, redo, zoom and before/after compare | R7 | T |
| SN-FS-STU-F07 | Export shall produce PNG, JPG and PDF from the saved version at 1×, 2× or 3× scale, with PDF fonts embedded and text kept as text where the font permits | R7 | T |
| SN-FS-STU-F08 | Mode 1 shall interpret a text brief, ask only for critical missing facts, plan, generate or select assets, compose an editable document, quality-check it and deliver an editable version | R7 | T |
| SN-FS-STU-F09 | Mode 2 shall produce a professional analysis report without editing the uploaded image | R7 | T |
| SN-FS-STU-F10 | Mode 3 shall classify regions Editable, Protected or Optional, change only authorised regions, compare before and after and flag unintended changes | R7 | T |
| SN-FS-STU-F11 | Protected elements shall not change during an authorised edit; Optional elements shall change only after explicit user confirmation | R7 | T |
| SN-FS-STU-F12 | Mode 3 shall show an honest limit note for flattened images and shall not claim guaranteed preservation of merged text or graphics | R7 | T |
| SN-FS-STU-F13 | Mode 4 shall treat each reference by its tagged role (layout, colour, typography, photo, decoration) and shall not copy reference text or logos as content | R7 | T |
| SN-FS-STU-F14 | Mode 5 shall return advice and recommendations without changing the image or project | R7 | T |
| SN-FS-STU-F15 | Uploads shall accept only PNG, JPEG and WebP within type, size and pixel limits, verified by file signature, stored privately and served only by short-lived signed URL | R7 | T |
| SN-FS-STU-F16 | The user shall attest rights to uploaded references; uploaded references shall never be public or visible to another learner | R7 | T |
| SN-FS-STU-F17 | Only approved self-hosted fonts with a recorded licence shall be offered; user font uploads shall not exist in R7 | R7 | T |
| SN-FS-STU-F18 | Billable operations shall reserve credits before work, capture on success and release in full on failure, refusal or cancellation, with prices from the audited Studio rate table | R7 | T |
| SN-FS-STU-F19 | Studio provider calls shall pass through the shared AI platform, safety checks, spend cap and rate limits, and shall record provider cost, credits and margin | R7 | T |
| SN-FS-STU-F20 | Turning `feature_studio` or `feature_ai` off shall stop new Studio work on the next request with an audit entry while existing projects stay readable by the owner | R7 | T |
| SN-FS-STU-F21 | Studio route limits shall return 429 with `Retry-After`; a second concurrent heavy job beyond the limit shall be refused before work starts | R7 | T |
| SN-FS-STU-F22 | Project content, versions, assets, exports and job rows shall be isolated by owner with forced RLS; staff read shall be audited | R7 | T |
| SN-FS-STU-F23 | Deleted projects shall purge project assets, exports and temporary files within 30 days; exports shall be kept 90 days; worker temporary files shall be removed within 24 hours | R7 | T |
| SN-FS-STU-F24 | The Studio shall record audit rows for template, font, price, limit and flag changes and for staff access to project content | R7 | T |
| SN-FS-STU-F25 | The Studio shall carry a clear "AI-assisted" label on generated designs and an honest quality-check report with unresolved warnings | R7 | T |
| SN-FS-STU-F26 | The Studio screens shall be keyboard operable, labelled for assistive technology and free of horizontal scroll from 320 px to desktop | R7 | T |
| SN-FS-STU-F27 | The Studio shall never write an entitlement, refund, grade, certificate, account status or credit grant outside the credit ledger | R7 | T |

---

## 10. ACCEPTANCE CRITERIA

1. A signed-in 18+ learner writes a flyer brief with no upload, receives an editable Flyer with real text, and edits
   one text layer and exports PNG and PDF without text becoming an image (SN-FR-304, SN-FR-306, SN-FR-307).
2. A project saves, reloads and restores an earlier version; every save keeps history.
3. Arabic text renders shaped and right-to-left, stays editable, and exports intact in PNG and PDF.
4. An uploaded flyer is analysed without change; a Mode 3 instruction changes only the editable region, preserves
   Protected regions and flags at least one synthetic unintended-change fixture.
5. A reference tagged `layout` affects layout only and a reference tagged `colour` affects palette only.
6. An under-18 account is refused by every Studio route; an anonymous caller gets 404 while the flag is off.
7. Credits are held, captured on success and fully released on failure; no path overdraws or moves credits to cash.
8. The golden QA corpus in SN-DSS-001 §11 passes for text accuracy, Arabic shaping, protected-region diff and export
   output, and all adverse cases are recorded honestly.

The release gate and evidence are assessed in SN-QG-001 §5.6 when P16-8 closes.

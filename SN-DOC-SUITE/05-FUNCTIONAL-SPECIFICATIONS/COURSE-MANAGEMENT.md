# Functional Specification — Course Management (SN-MOD-004, SN-MOD-007)

| Field | Value |
|---|---|
| Document ID | SN-FS-CM-001 |
| Module ID | SN-MOD-004 / SN-MOD-007 |
| Version | 1.2 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Product Owner |
| Classification | Internal — Confidential |
| Date | 18 December 2026 |
| Related | SN-SRS-001, SN-FS-MKT-001, SN-FS-REF-001, SN-FS-LIB-001, SN-DBD-001 |

---

## 1. PURPOSE

Own the course as an educational product: structure (course → chapter → lesson), content types, media, pricing
and access classification, lifecycle, moderation, entitlements, progress computation and delivery.

This module is the single source of truth for **what a course contains** and **who may access it**.

---

## 2. ACTORS

| Actor | Access |
|---|---|
| Administrator | Full authoring of platform-owned courses, publication control |
| Approved instructor | Authoring for owned courses only, within lifecycle rules |
| Moderator / Course Manager | Review and moderation decisions |
| Learner | Read published curriculum; access gated lessons with entitlement |
| Support | Read-only diagnostics |

---

## 3. DATA OWNED

Courses, chapters, lessons, categories (shared with marketplace taxonomy), course moderation records, media asset
references, entitlements, lesson progress projections, course progress.

---

## 4. FUNCTIONAL REQUIREMENTS

### 4.1 Authoring

| ID | Function | Release |
|---|---|---|
| SN-FS-CM-F01 | Create course with title, category, level, language, owner type | R1 (platform) / R2 (instructor) |
| SN-FS-CM-F02 | Edit course metadata: subtitle, description, outcomes, requirements, thumbnail, promo media | R1 |
| SN-FS-CM-F03 | Create, rename, reorder, delete chapters (draft only for structural deletion) | R1 |
| SN-FS-CM-F04 | Create lessons with type: video, text, image, resource | R1 |
| SN-FS-CM-F05 | Upload media with validation (type, size, duration, dimensions) and processing status | R1 |
| SN-FS-CM-F06 | Attach, replace or remove a downloadable resource on a lesson (display name ≤ 120 characters; PDF, DOC, DOCX, PPT, PPTX, XLS, XLSX or ZIP; ≤ 50 MB after the deployed storage cap; stored privately) | R5 |
| SN-FS-CM-F07 | Set access type: free, free with referral, paid | R1 |
| SN-FS-CM-F08 | Set price within configured bounds when paid | R1 |
| SN-FS-CM-F09 | Configure referral threshold and preview chapter count (free-referral only) | R4 |
| SN-FS-CM-F10 | Configure navigation mode: free or sequential | R1 |
| SN-FS-CM-F11 | Autosave drafts with visible save state | R2 |
| SN-FS-CM-F12 | Validation checklist blocking submission | R2 |

### 4.2 Lifecycle and moderation

| ID | Function | Release |
|---|---|---|
| SN-FS-CM-F13 | Submit for review (draft → in_review) with completeness validation | R2 |
| SN-FS-CM-F14 | Moderation decision: approve, reject, request changes, with mandatory reason | R2 |
| SN-FS-CM-F15 | Publish approved course (visible in catalogue, indexable) | R1 |
| SN-FS-CM-F16 | Unpublish (retains entitlements, removes from catalogue) | R1 |
| SN-FS-CM-F17 | Archive (no new enrolments, existing learners keep access) | R1 |
| SN-FS-CM-F18 | Update published course: typo/metadata edits allowed; structural changes require re-review | R2 |

### 4.3 Access and entitlement

| ID | Function | Release |
|---|---|---|
| SN-FS-CM-F19 | Create entitlement with explicit source: free, purchase, referral, admin grant | R1 |
| SN-FS-CM-F20 | Check entitlement on every gated lesson and media request | R1 |
| SN-FS-CM-F21 | Preview access to configured chapters of referral-restricted courses | R4 |
| SN-FS-CM-F22 | Revoke entitlement on refund, fraud or administrative action, with reason | R3 |
| SN-FS-CM-F23 | Grant entitlement manually (support/compensation) with audit entry | R1 |
| SN-FS-CM-F24 | Issue signed media URLs bounded by entitlement and TTL | R1 |

### 4.4 Delivery and progress

| ID | Function | Release |
|---|---|---|
| SN-FS-CM-F25 | Deliver lesson payload with navigation, progress and resources | R1 |
| SN-FS-CM-F26 | Record completion and playback position | R1 |
| SN-FS-CM-F27 | Compute course progress and completion | R1 |
| SN-FS-CM-F28 | Enforce sequential navigation when configured | R1 |

---

## 5. BUSINESS RULES

| ID | Rule |
|---|---|
| SN-BR-301 | A course has exactly one owner type: platform or instructor |
| SN-BR-302 | Only published + approved courses appear in the catalogue or accept new enrolments |
| SN-BR-303 | A course cannot be submitted with zero chapters, an empty chapter, no thumbnail or an invalid price |
| SN-BR-304 | Published courses cannot be hard-deleted; archive only |
| SN-BR-305 | Deleting a lesson that learners completed requires re-moderation and preserves the learner's completion record |
| SN-BR-306 | Price changes apply to future orders only |
| SN-BR-307 | Access checks always use entitlement records, never order history or client state |
| SN-BR-308 | Media is never served from a permanent public URL for gated content |
| SN-BR-309 | Preview chapters are configured by administrators, not instructors, for referral-restricted courses |
| SN-BR-310 | An instructor may edit only courses they own; ownership never transfers between accounts |
| SN-BR-311 | Lesson resources are served only to an actor with an active entitlement through a signed URL valid for at most 5 minutes; preview access never grants resources |
| SN-BR-312 | A lesson resource is stored in private object storage and never exposed through a permanent public URL; replacing or removing it updates the lesson payload on the next request |

---

## 6. LIFECYCLE

```
draft ──submit──► in_review ──approve──► approved ──publish──► published
  ▲                   │                                          │
  │                   ├──reject──► rejected                      ├──unpublish──► unpublished
  │                   └──request_changes──► draft                └──archive────► archived
  └──────────────────────edit (published: re-review)────────────────────────────┘
```

Transition guards: submission requires completeness; publishing requires `approved`; unpublishing requires a
reason; archiving requires no active submissions.

---

## 7. CONTENT VALIDATION

| Content | Rule |
|---|---|
| Title | 5–120 characters, unique slug generated |
| Description | Markdown, ≤ 5000 characters |
| Outcomes | 1–12 items, each ≤ 120 characters |
| Video | MP4/MOV/HLS source; ≤ 2 GB per lesson; duration ≤ 3 h |
| Image | JPEG/PNG/WebP; ≤ 5 MB; recommended 1280×720 |
| Resource | PDF/ZIP/Figma/other; ≤ 200 MB, capped at 50 MB by the deployed storage plan (SN-UPL-001 D13); name ≤ 120 characters |
| Thumbnail | 16:9, ≥ 1280×720, ≤ 2 MB |
| Price | Between configured min and max; integer naira, no decimals |

---

## 8. ACCESS DECISION LOGIC

```
canAccess(actor, lesson):
  course = load(lesson.course)
  if course.lifecycle == archived and not enrolled: deny
  if course.lifecycle != published and not staff: deny
  if entitlement(actor, course) exists and not revoked: allow
  if course.access_type == free_referral and chapter.is_preview: allow (preview, no completion credit)
  if course.access_type == free and enrolled: allow
  deny
```

Preview access never grants resources or certificates and is clearly labelled in the UI.

---

## 9. PERMISSIONS

| Action | Instructor | Moderator | Admin | Learner |
|---|---|---|---|---|
| Create course | ✔ (own) | ✖ | ✔ (platform) | ✖ |
| Edit metadata | own | ✖ | ✔ | ✖ |
| Structural edit (published) | own → re-review | ✖ | ✔ | ✖ |
| Submit | own | ✖ | ✔ | ✖ |
| Moderate | ✖ | ✔ | ✔ | ✖ |
| Publish/unpublish/archive | ✖ | ✖ | ✔ | ✖ |
| Grant entitlement | ✖ | ✖ | ✔ | ✖ |
| View gated lesson | ✖ unless entitled | diagnostics | ✔ | ✔ if entitled |

---

## 10. NOTIFICATIONS

| Event | Recipient | Channel |
|---|---|---|
| Submitted for review | Moderators | In-app + email digest |
| Approved | Owner | Email + in-app |
| Rejected / changes requested | Owner | Email + in-app with reasons |
| Published | Owner, admin | In-app |
| Content removed for policy | Owner | Email with reason |

---

## 11. INTERFACE MAPPING

| Function | Endpoint |
|---|---|
| Authoring | `POST/PATCH /api/v1/instructor/courses/...` |
| Submit | `POST /api/v1/instructor/courses/{id}/submit` |
| Moderation | `POST /api/v1/admin/courses/{id}/decision` |
| Publish | `POST /api/v1/admin/courses/{id}/publish` |
| Lesson payload | `GET /api/v1/learn/{courseId}/lessons/{lessonId}` |
| Grant entitlement | `POST /api/v1/admin/entitlements/grant` |

---

## 12. ACCEPTANCE CRITERIA

1. A published course appears in the catalogue and its lessons are gated correctly for anonymous, unentitled and
   entitled users.
2. Submitting an incomplete course is blocked with a specific, linked checklist.
3. Unpublishing hides the course from the catalogue while entitled learners still open lessons.
4. Archived courses reject new enrolments but allow existing learners to continue.
5. Signed media URLs expire and are refused afterwards.
6. Editing a published course's metadata does not disturb existing entitlements or progress.

---

## 13. DECISION STATUS — ALL APPROVED 15 NOVEMBER 2026

> Approved: **2 preview chapters**; **all instructor courses pass moderation** before publication; content types
> **video, text, images and downloadable PDFs/resources**; **lifetime access** on purchase by default; **quizzes in
> R4**, assignments deferred. Source: SN-DEC-REG-001 v2.0.

| Ref | Question | Impact |
|---|---|---|
| B1 | Default preview chapter count | Preview policy |
| C2 | Whether all instructor courses require moderation | Lifecycle default |
| E1 | Resource types supported at launch | Upload validation |
| E2 | Lifetime access default | Entitlement expiry |
| E4 | Quizzes and assignments scope | Assessment integration |

---

## 14. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Product Owner | | |
| | Technical Lead | | |

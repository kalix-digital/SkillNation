# Functional Specification — Academies (SN-MOD-021)

| Field | Value |
|---|---|
| Document ID | SN-FS-ACA-001 |
| Module ID | SN-MOD-021 (extends SN-MOD-005 Catalogue) |
| Version | 1.0 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Product Owner |
| Classification | Internal — Confidential |
| Date | 18 December 2026 |
| Release | R5 (P14-2) |
| Related | SN-CR-011, SN-SIP-001, SN-FS-CM-001, SN-FS-MKT-001, SN-DBD-001, SN-UIS-001 |

---

## 1. PURPOSE

Add an **academy** level above course categories so learners can browse SkillNation by broad field of study. An
academy owns no course directly: every category belongs to exactly one academy and every course keeps its category.

The work is approved by SN-CR-011 and SN-DEC-020 and SN-DEC-034. The taxonomy is managed in the admin console so
new academies and categories can be added without a code change.

---

## 2. ACTORS

| Actor | Access |
|---|---|
| Visitor / learner | Read active academies, their active categories and published courses |
| Administrator | Create, edit, reorder, deactivate and reactivate academies; map categories |
| Course Manager | Same catalogue taxonomy rights as Administrator (`academy.manage`) |
| Content Manager | Same catalogue taxonomy rights (`academy.manage`), added in R5 |
| Instructor | No access to academy management; sees the academy of an owned course as read-only metadata |
| Support | Read-only diagnostics |

---

## 3. DATA OWNED

`catalogue.academies` and the `academy_id` reference on `catalogue.categories`. Categories are owned by the
catalogue module; academies are a new table in the same schema. Exact columns are in SN-DBD-001 §12.1.

| Field | Rule |
|---|---|
| `slug` | Unique, lowercase kebab-case, 2–60 characters, immutable after first publish |
| `name` | 2–80 characters, unique (case-insensitive) |
| `tagline` | Optional, ≤ 120 characters |
| `description` | Optional Markdown, ≤ 2,000 characters |
| `icon_key` | Optional icon token from the design system |
| `accent_colour` | Optional accent token key |
| `cover_image_path` | Optional storage path; JPEG/PNG/WebP, ≤ 2 MB, 16:9 recommended |
| `position` | Integer order for public listing; ties resolve by name |
| `is_active` | Boolean; inactive academies are hidden from public pages and excluded from navigation |

---

## 4. FUNCTIONAL REQUIREMENTS

| ID | Function | Release |
|---|---|---|
| SN-FS-ACA-F01 | Administrator/Content Manager creates, edits and reorders academies | R5 |
| SN-FS-ACA-F02 | Deactivate and reactivate an academy; deactivation never changes course lifecycle, entitlement or category rows | R5 |
| SN-FS-ACA-F03 | Assign each category to exactly one academy; unassigned categories are blocked from public listing until mapped | R5 |
| SN-FS-ACA-F04 | Block hard deletion of an academy that has categories; deactivate instead | R5 |
| SN-FS-ACA-F05 | Public `/academies` lists active academies with real counts of active categories and published courses | R5 |
| SN-FS-ACA-F06 | Public `/academies/[slug]` shows academy details, its active categories and its published courses only | R5 |
| SN-FS-ACA-F07 | Academy detail shows an honest empty state when the academy has no published courses | R5 |
| SN-FS-ACA-F08 | Category pages show the academy name as a link and list sibling active categories in the same academy | R5 |
| SN-FS-ACA-F09 | Course catalogue can filter by academy (`/courses?academy=<slug>`), resolving through category links | R5 |
| SN-FS-ACA-F10 | Admin screen `/admin/academies` lists academies, category counts and course counts with create, edit, reorder, deactivate and map-category actions | R5 |
| SN-FS-ACA-F11 | Every academy and category create, edit, deactivate, reorder or mapping action writes an audit entry | R5 |
| SN-FS-ACA-F12 | Inactive or unknown academy slugs return the not-found page | R5 |
| SN-FS-ACA-F13 | Public academy pages emit canonical URL and SEO metadata; the sitemap lists active academy pages only | R5 |
| SN-FS-ACA-F14 | Existing course, category and lesson URLs keep working unchanged; course access rules are unchanged | R5 |

---

## 5. INITIAL ACADEMIES AND CATEGORY MAP

The seed data adds seven academies in the order below. The four existing categories map as shown; no course is
moved or re-categorised.

| Position | Academy name | Slug | Existing categories mapped |
|---|---|---|---|
| 1 | Academic Academy | `academic` | — (new categories added by Content Manager later) |
| 2 | Technology Academy | `technology` | Web Development (`web-development`) |
| 3 | Vocational and Skills Academy | `vocational` | Practical Learning (`practical-learning`) |
| 4 | Business Academy | `business` | Digital Marketing (`digital-marketing`) |
| 5 | Creative Academy | `creative` | UI/UX Design (`ui-ux-design`) |
| 6 | Language Academy | `language` | — |
| 7 | Islamic Education Academy | `islamic-education` | — |

Rules:

1. All seven academies are created in one migration. `is_active` is set when the feature flag `feature_academies`
   opens; the migration itself does not publish incomplete content.
2. The category migration backfills `academy_id` for the four existing slugs and adds the column as `not null`.
   A pre-check fails the migration if any active category has no mapping, so no category is left unassigned.
3. New academies and categories are created only through the admin console after this migration.

---

## 6. STATE RULES

```
active ──deactivate──► inactive ──reactivate──► active
```

- Only `active` academies appear in public lists, navigation, sitemap and search facets.
- Deactivating hides the academy page (404) and its category listing links, but existing course pages remain
  accessible and keep their category label. Entitlements, progress and certificates are untouched.
- Categories cannot be deleted while a non-archived course references them; existing catalogue rules SN-BR-304
  and SN-BR-305 still apply.

---

## 7. BUSINESS RULES

| ID | Rule |
|---|---|
| SN-BR-401 | An academy is a navigation group above categories; a course belongs to one category and never directly to an academy |
| SN-BR-402 | Every category belongs to exactly one academy |
| SN-BR-403 | Only active academies are public; inactive slugs return 404 |
| SN-BR-404 | An academy with categories cannot be deleted; only deactivated |
| SN-BR-405 | Public counts are computed from real rows at request time; no cached or invented counters |
| SN-BR-406 | Deactivation never hides a published course or changes its URL |
| SN-BR-407 | Academy and category management is staff-only; instructors cannot change taxonomy |
| SN-BR-408 | An academy slug is immutable after first publish to protect links and search index entries |
| SN-BR-409 | Public empty states never show placeholder courses, counts or ratings |
| SN-BR-410 | All taxonomy mutations require an audit entry with actor, target and before/after values |

---

## 8. STATES AND EDGE CASES

| Case | Behaviour |
|---|---|
| Academy with no published courses | Detail page loads with description and category list; shows "No published courses yet" and links to all courses |
| Academy with no active categories | Detail page shows honest empty state; no filter chips |
| Unknown or inactive slug | Not-found page, HTTP 404 |
| Reorder conflict | Transactional update of `position`; ties resolve by name and the page does not break |
| Flag `feature_academies` off | `/academies` and `/academies/[slug]` return 404; admin management remains available to staff |

---

## 9. ACCEPTANCE CRITERIA

1. `/academies` lists the active academies with real category and published course counts.
2. `/academies/creative` shows UI/UX Design and its published courses; an empty academy shows a clear empty state.
3. The admin can create an academy, reorder academies and move a category between academies; the public page
   reflects the change without a deployment.
4. Deactivating an academy hides it publicly while its courses still open at the same URLs.
5. RLS tests prove that only staff with `academy.manage` can write taxonomy rows, and anonymous visitors read only
   active academies.
6. Existing course, category and lesson tests still pass unchanged.

---

## 10. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Product Owner | | |
| | Technical Lead | | |

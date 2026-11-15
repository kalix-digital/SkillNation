# Functional Specification — Course Marketplace (SN-MOD-005)

| Field | Value |
|---|---|
| Document ID | SN-FS-MKT-001 |
| Module ID | SN-MOD-005 |
| Version | 1.1 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Product Owner |
| Classification | Internal — Confidential |
| Date | 15 November 2026 |
| Related | SN-SRS-001, SN-FS-CM-001, SN-FS-REF-001, SN-FS-PAY-001 |

---

## 1. PURPOSE

Turn a published catalogue into discovery and conversion: search, filtering, ranking, course detail presentation,
category taxonomy and the entry points into enrolment and purchase.

The marketplace does not grant access (course management owns entitlements) and does not take money (payment
engine owns orders). It presents, ranks and routes.

---

## 2. ACTORS

| Actor | Access |
|---|---|
| Visitor | Browse, search, view course detail and curriculum outline |
| Learner | Everything above plus enrolment actions and personalised recommendations |
| Instructor | Sees own course performance; cannot influence ranking manually |
| Administrator | Manages categories, featured sets and catalogue visibility |

---

## 3. DATA OWNED

| Entity | Key fields |
|---|---|
| Category | Slug, name, description, position, colour token, active state |
| Course card projection | Title, slug, thumbnail, category, price/access, level, rating aggregate, lesson count, duration, instructor summary |
| Featured set | Curated ordered list per surface (home) |
| Search index projection | Trigram-indexed text fields |

---

## 4. FUNCTIONAL REQUIREMENTS

| ID | Function | Detail | Release |
|---|---|---|---|
| SN-FS-MKT-F01 | Browse catalogue | Cursor-paginated list of published courses, default sort newest | R1 |
| SN-FS-MKT-F02 | Text search | Title, subtitle, description, category name, instructor name; ≥ 2 characters | R1 |
| SN-FS-MKT-F03 | Category filter | Single category or all; chips reflect active state | R1 |
| SN-FS-MKT-F04 | Price filter | All, Free, Paid | R1 |
| SN-FS-MKT-F05 | Level filter | Beginner, intermediate, advanced | R1 |
| SN-FS-MKT-F06 | Sort | Newest, most popular (enrolments), price ascending/descending, highest rated | R1 |
| SN-FS-MKT-F07 | Course detail | Metadata, outcomes, requirements, curriculum outline, instructor card, rating, access panel | R1 |
| SN-FS-MKT-F08 | Featured courses | Administrator-curated list on home; falls back to popular when empty | R1 |
| SN-FS-MKT-F09 | Category management | Create, rename, reorder, colour token, deactivate with course-count warning | R1 |
| SN-FS-MKT-F10 | Access CTA routing | Free → enrol; referral → enrol with requirement notice; paid → checkout; entitled → resume | R1–R3 |
| SN-FS-MKT-F11 | Recommendations | Free courses related by category, personalised by enrolments where available | R1 |
| SN-FS-MKT-F12 | Reviews display | Aggregate rating and distribution; full list (R4) | R4 |
| SN-FS-MKT-F13 | Shareability | Canonical URL, Open Graph metadata, no gated content in previews | R1 |
| SN-FS-MKT-F14 | Zero-result guidance | Empty state with clear-filters action and category suggestions | R1 |

---

## 5. RANKING AND DISCOVERY RULES

| Rule | Statement |
|---|---|
| SN-BR-401 | Only `published` + `approved` courses are ever listed |
| SN-BR-402 | Ranking never uses a paid boost in R1–R3; sponsored placement is a later, labelled feature |
| SN-BR-403 | Ties are broken by publication date descending, then course ID for stability |
| SN-BR-404 | Filters persist in the URL for sharing and back-button behaviour |
| SN-BR-405 | Search excludes unpublished courses even for instructors |
| SN-BR-406 | Archived courses are excluded from all lists |
| SN-BR-407 | Categories with zero published courses are hidden from the public filter |

**Popularity definition:** enrolments in the trailing 30 days, normalised per category, cached for ≤ 15 minutes.

---

## 6. COURSE CARD CONTENT

| Field | Source | Notes |
|---|---|---|
| Thumbnail | Course | 16:9, lazy-loaded, blur placeholder |
| Access badge | `access_type` | "Free", "Free with referrals", or formatted price |
| Title | Course | 2-line clamp |
| Category | Category | Chip |
| Rating | Reviews aggregate | Hidden when count = 0 |
| Lesson count and duration | Curriculum | "24 lessons · 5h 20m" |
| Instructor | Profile | Name and avatar |

---

## 7. SEARCH BEHAVIOUR

1. Debounced input (300 ms), minimum 2 characters.
2. Empty query returns the standard catalogue.
3. Matching uses case-insensitive trigram similarity on title (weight 1.0), subtitle (0.7), description (0.4) and
   instructor name (0.6).
4. Results are ranked by weighted relevance then popularity.
5. Typo tolerance: trigram similarity threshold 0.3; no synonyms at launch.
6. Search terms are not stored with personal identifiers; aggregate counts only.

---

## 8. VALIDATION AND ERRORS

| Condition | Behaviour |
|---|---|
| Invalid sort value | Falls back to newest; no error shown |
| Unknown category slug | `404` page with "category not found" and catalogue link |
| Course unpublished after listing | Card links resolve to a not-found page with explanation |
| Search service slow | Serve cached catalogue with a subtle "results may be limited" note |

---

## 9. PERFORMANCE REQUIREMENTS

| Requirement | Target |
|---|---|
| Catalogue server response | p95 ≤ 800 ms |
| Search response | p95 ≤ 600 ms |
| Card list payload | ≤ 40 KB per 12 cards |
| Cache TTL | Catalogue ≤ 60 s; categories ≤ 10 min |
| Image | Serving ≥ 640 px width for grid, lazy-loaded below the fold |

---

## 10. SEO AND SHARING

- Published course pages: indexable with title, description and canonical URL.
- Unpublished or restricted content: `noindex`, no curriculum body in metadata.
- Structured data: course name, provider, price (or free), aggregate rating when available.
- Sitemap generated on publish/unpublish events.

---

## 11. INTERFACE MAPPING

| Function | Endpoint |
|---|---|
| List/search | `GET /api/v1/courses` |
| Detail | `GET /api/v1/courses/{slug}` |
| Categories | `GET /api/v1/categories` |
| Instructor profile | `GET /api/v1/instructors/{slug}` |
| Category admin | `CRUD /api/v1/admin/categories` |

---

## 12. ACCEPTANCE CRITERIA

1. Filtering by category and price combination returns only matching published courses.
2. A shared catalogue URL reproduces the same filters on load.
3. A free course and a paid course display the correct badge and CTA.
4. A course unpublished while a learner is browsing shows a clear unavailable message, not a broken page.
5. Search finds a course by instructor name as well as title.
6. Category deactivation with courses assigned presents a warning and requires reassignment first.

---

## 13. DECISION STATUS — ALL APPROVED 15 NOVEMBER 2026

> Approved: **individual course sales only** at launch (subscriptions deferred to R5); instructor prices bounded by
> **administrator-defined minimum and maximum**; reviews restricted to **enrolled or purchasing learners**; no
> sponsored placements in R1–R3. Source: SN-DEC-REG-001 v2.0.

| Ref | Question | Impact |
|---|---|---|
| A5 | Subscriptions in first release | Pricing display and filters |
| C3 | Instructor price limits | Price filter ranges |
| E5 | Reviews restricted to entitled learners | Rating availability |
| — | Sponsored placements | Future ranking rules |

---

## 14. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Product Owner | | |
| | Technical Lead | | |

# Functional Specification — Knowledge Library (SN-MOD-026)

| Field | Value |
|---|---|
| Document ID | SN-FS-LIB-001 |
| Module ID | SN-MOD-026 |
| Version | 1.0 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Product Owner |
| Classification | Internal — Confidential |
| Date | 18 December 2026 |
| Release | R5 (P14-5) |
| Related | SN-CR-011, SN-SIP-001, SN-FS-CH-001, SN-FS-TOOLS-001, SN-DBD-001, SN-SEC-003 |

---

## 1. PURPOSE

Provide a searchable library of **free** educational and practical resources that SkillNation owns, has a licence
to distribute, or has written permission to share. The Library respects copyright: every resource records its
author, source, licence and rights basis before publication.

Paid resource sales are out of scope (SN-DEC-025). The Library shares its category taxonomy with the blog
(SN-DEC-036) and links to related courses, tools and articles when real matches exist.

---

## 2. ACTORS

| Actor | Access |
|---|---|
| Visitor / learner | Browse, search, read details and download published free resources without an account |
| Content Manager | Create categories/tags, upload resources, edit metadata, publish, archive, restore, takedown (`library.manage`) |
| Administrator | Same as Content Manager plus settings and flags |
| Course Manager / Moderator | Read-only view of Library admin list |
| Instructor | No upload rights in R5; can read public Library |
| Public reporter | Use the contact/takedown link to report a resource |

---

## 3. DATA OWNED

`library.categories`, `library.tags`, `library.resources`, `library.resource_tags` (SN-DBD-001 §12.3–12.6).
Categories are the shared taxonomy used by blog posts. Files live in a private object-storage bucket managed through
the existing media/storage rules.

---

## 4. FUNCTIONAL REQUIREMENTS

| ID | Function | Release |
|---|---|---|
| SN-FS-LIB-F01 | Content Manager creates, edits, reorders and deactivates Library categories | R5 |
| SN-FS-LIB-F02 | Content Manager creates, edits and deactivates tags | R5 |
| SN-FS-LIB-F03 | Content Manager creates a resource as a draft with a hosted file or an external https link | R5 |
| SN-FS-LIB-F04 | Resource metadata is validated: title, slug, summary, description, category, author, source, licence, rights basis | R5 |
| SN-FS-LIB-F05 | Publishing requires a completed rights attestation by a staff member; missing rights fields block publish | R5 |
| SN-FS-LIB-F06 | Public `/library` lists published resources only, with search and filters (category, tag, type, academy) and pagination | R5 |
| SN-FS-LIB-F07 | Public `/library/[slug]` shows title, summary, description, category, tags, author, source, licence, rights note, cover and access action | R5 |
| SN-FS-LIB-F08 | Downloading a hosted file returns a short-lived signed URL (5 minutes) and increments a real download counter without recording who downloaded | R5 |
| SN-FS-LIB-F09 | External resources open only through a recorded outbound action to an https URL with `rel="noopener noreferrer"` | R5 |
| SN-FS-LIB-F10 | Direct public access to the storage bucket path is refused | R5 |
| SN-FS-LIB-F11 | Resource detail shows related published courses, tools and blog posts only when real matches exist | R5 |
| SN-FS-LIB-F12 | Content Manager publishes, unpublishes, archives, restores and takes down resources with a recorded reason | R5 |
| SN-FS-LIB-F13 | Takedown/archive immediately removes the resource from public lists, search and sitemap and writes an audit entry | R5 |
| SN-FS-LIB-F14 | Admin `/admin/library` lists resources with status, category, type, rights state and download count; supports create, edit, publish, archive and takedown | R5 |
| SN-FS-LIB-F15 | Uploads are validated for allowed type and size; a failed upload leaves no partial resource row | R5 |
| SN-FS-LIB-F16 | A visible "Report a resource" link opens the contact flow with the resource slug prefilled | R5 |
| SN-FS-LIB-F17 | Public pages emit canonical URL and SEO metadata; sitemap lists published resources only | R5 |
| SN-FS-LIB-F18 | `feature_library` hides the public hub (404) until the gate passes; admin screens stay reachable | R5 |
| SN-FS-LIB-F19 | Empty categories, search results and library show honest empty states; no placeholder resources or fake counts | R5 |
| SN-FS-LIB-F20 | Public library pages are keyboard operable and usable at 320 px without horizontal scroll | R5 |

---

## 5. RESOURCE TYPES AND LIMITS

| Item | Rule |
|---|---|
| Hosted file types | PDF, DOCX, PPTX, XLSX (no executables, scripts, HTML, SVG or archives) |
| Hosted file size | ≤ 25 MB per file |
| External link | Must start with `https://`; no `javascript:`, `data:` or plain `http:` links |
| Cover image | JPEG, PNG or WebP, ≤ 2 MB; 16:9 recommended |
| Title | 5–140 characters |
| Summary | 20–320 characters |
| Description | Markdown, ≤ 10,000 characters; rendered as sanitised text with no raw HTML or scripts |
| Licence | Name required (for example CC BY 4.0, CC BY-SA 4.0, Public Domain, SkillNation authored, Permission granted); licence URL optional |
| Rights basis | One of `platform_authored`, `licensed`, `public_domain`, `permission_granted` |
| Rights note | Required when rights basis is `licensed` or `permission_granted`; describes the source and permission scope |

Prohibited content: textbooks, past exam papers, paid courses or any file the platform cannot show a right to
share; personal data about other people; misleading or harmful material.

---

## 6. LIFECYCLE

```
draft ──publish──► published ──archive/unpublish──► archived
  ▲                    │                                │
  └──────── restore (archived → draft) ────────────────┘
```

- Only `published` resources are visible to the public.
- Publishing sets `published_at` if empty and requires all rights fields plus the attestation timestamp.
- Archiving or unpublishing hides the resource immediately. Existing direct links return 404.
- Takedown is an archive with reason `takedown` and an audit entry; the record and file are retained for the audit
  trail unless legal removal is required by the Product Owner.
- Editing a published resource's file or metadata requires a new rights confirmation if the rights basis changes.

---

## 7. PUBLIC PAGES

| Page | Data | Controls | States |
|---|---|---|---|
| `/library` | Published resources: title, summary, category, tags, type, author, cover, download count | Search (title, summary, author, tags), filters, sort (newest, most downloaded), pagination | Empty; no matches; error retry; feature flag off → 404 |
| `/library/[slug]` | Full published metadata and access type | Download/Open button, copy link, report link, related courses/tools/articles | Flag off or unpublished → 404; missing file → access error with retry and report link |

Download flow:

1. Visitor presses **Download** on a hosted resource.
2. Server checks the resource is published, the feature flag is on and the rate limit allows the request.
3. Server increments `download_count` atomically and returns a signed URL valid for 5 minutes.
4. The browser downloads the file. No account, email or identity is recorded.
5. External links show **Open resource**, record a click count, and open in a new tab with `noopener noreferrer`.

---

## 8. RATE LIMITS AND ABUSE CONTROLS

| Control | Limit |
|---|---|
| Library listing/search | 60 requests per minute per IP |
| Download/access action | 15 requests per minute per IP per resource |
| Admin upload | 20 uploads per hour per staff account |
| Failed upload validation | Logged; repeated failures alert staff |

- A suspicious burst returns 429 with `Retry-After`.
- Uploaded files never render inline in the admin domain; preview opens a signed link in a new tab after staff
  authentication.
- File names are generated server-side (UUID + extension); user-provided names are stored only as display labels.

---

## 9. BUSINESS RULES

| ID | Rule |
|---|---|
| SN-BR-421 | Every published resource is free; no price, checkout or paid download path exists |
| SN-BR-422 | A resource cannot be published without author, source, licence and rights basis, plus a staff attestation |
| SN-BR-423 | Only staff with `library.manage` may create, edit, publish, archive or take down resources and categories |
| SN-BR-424 | Public downloads use short-lived signed URLs; the storage bucket is never public |
| SN-BR-425 | Download counts are real counters from successful access actions; no seeded or invented counts |
| SN-BR-426 | No personal data is required to browse or download, and no per-user download history is stored |
| SN-BR-427 | Archived resources are hidden from lists, search, related panels and sitemap |
| SN-BR-428 | Blog posts and Library resources share the Library category taxonomy |
| SN-BR-429 | Every publish, archive, restore and takedown writes an audit entry; takedown records its reason |
| SN-BR-430 | A visible report link lets anyone flag a rights or content concern |

---

## 10. ACCEPTANCE CRITERIA

1. A signed-out visitor can search the Library and download a hosted resource via a signed URL that expires.
2. The public bucket path returns 404/403; only the signed URL works, and it expires after 5 minutes.
3. A resource with missing licence/rights fields cannot be published; the admin shows the exact missing fields.
4. Content Manager can create a draft, upload a PDF, publish it, archive it and take it down; the public list,
   search, related panels and sitemap update accordingly.
5. An instructor or learner calling an admin Library route gets 403; RLS tests prove closed writes.
6. No paid option, price label or "buy" control exists anywhere in the Library.

---

## 11. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Product Owner | | |
| | Technical Lead | | |

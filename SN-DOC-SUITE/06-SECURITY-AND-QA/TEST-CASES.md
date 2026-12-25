# Test Case Catalogue — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-TC-001 |
| Title | Test Case Catalogue |
| Version | 1.6 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | QA Lead |
| Classification | Internal — Confidential |
| Date | 25 December 2026 |
| Related | SN-TP-001, SN-SRS-001, SN-RTM-001, SN-FS-ACA-001, SN-FS-TOOLS-001, SN-FS-LIB-001, SN-FS-CH-001, SN-FS-COM-001, SN-FS-OPP-001, SN-LEG-006 |

---

## 1. FORMAT

Each case has: ID, title, requirement, preconditions, steps, expected result, level, release. Cases are grouped by
area. This catalogue is the baseline set; detailed steps are maintained in the test management tool at
implementation time.

---

## 2. AUTHENTICATION (SN-MOD-002)

| ID | Title | Req | Expected | Level | Rel |
|---|---|---|---|---|---|
| SN-TEST-001 | Register with valid data | SN-FR-010 | Account created, verification email queued, 201 | L3 | R1 |
| SN-TEST-002 | Register with duplicate email | SN-FR-010 | 422 with neutral message; no account enumeration | L3 | R1 |
| SN-TEST-003 | Register with weak password | SN-FR-014 | 422 field error | L3 | R1 |
| SN-TEST-004 | Protected route before verification | SN-FR-011 | Redirect to verify screen; no access | L5 | R1 |
| SN-TEST-005 | Verify with valid token | SN-FR-011 | Verified; protected access granted | L3 | R1 |
| SN-TEST-006 | Verify with expired token | SN-FR-011 | 410/expired state with resend option | L3 | R1 |
| SN-TEST-007 | Login valid credentials | SN-FR-012 | Session cookie set; 200 | L3 | R1 |
| SN-TEST-008 | Login invalid password | SN-FR-014 | 401 generic message | L3 | R1 |
| SN-TEST-009 | Login rate limit | SN-FR-014 | 429 after threshold with Retry-After | L6 | R1 |
| SN-TEST-010 | Password reset flow | SN-FR-013 | Email sent; token single-use; password changed | L5 | R1 |
| SN-TEST-011 | Reset token reuse | SN-FR-013 | Second use refused | L3 | R1 |
| SN-TEST-012 | Suspended account login | SN-FR-017 | 403 with support guidance | L3 | R1 |
| SN-TEST-013 | Session survives refresh | SN-FR-012 | Still authenticated | L4 | R1 |
| SN-TEST-014 | Logout revokes session | SN-FR-012 | Cookie cleared; server session revoked; protected route refused | L3 | R1 |

---

## 3. CATALOGUE AND MARKETPLACE (SN-MOD-001, SN-MOD-005)

| ID | Title | Req | Expected | Level | Rel |
|---|---|---|---|---|---|
| SN-TEST-020 | Anonymous catalogue lists published only | SN-FR-040 | Unpublished/archived absent | L3 | R1 |
| SN-TEST-021 | Search by title | SN-FR-045 | Matching course returned first | L3 | R1 |
| SN-TEST-022 | Search by instructor name | SN-FR-045 | Instructor's courses returned | L3 | R1 |
| SN-TEST-023 | Filter free only | SN-FR-002 | Only free courses returned | L3 | R1 |
| SN-TEST-024 | Filter + sort combination | SN-FR-002 | Correct ordering and filter retained in URL | L4 | R1 |
| SN-TEST-025 | Empty result state | SN-FR-002 | Empty state with clear-filters action | L4 | R1 |
| SN-TEST-026 | Course detail hides lesson body | SN-FR-003 | Body content absent from HTML for unentitled user | L6 | R1 |
| SN-TEST-027 | Price shown before click | SN-FR-003 | Price or Free visible on load | L4 | R1 |
| SN-TEST-028 | Course unpublished mid-session | SN-FR-040 | Not-found page with explanation | L5 | R1 |
| SN-TEST-029 | Category deactivation guard | SN-FR-142 | Blocked while courses assigned | L3 | R1 |

---

## 4. ENTITLEMENT AND ACCESS (SN-MOD-004)

| ID | Title | Req | Expected | Level | Rel |
|---|---|---|---|---|---|
| SN-TEST-040 | Anonymous lesson request | SN-FR-035 | 401/redirect | L6 | R1 |
| SN-TEST-041 | Authenticated without entitlement | SN-FR-035 | 403 paywall | L6 | R1 |
| SN-TEST-042 | Entitled learner opens lesson | SN-FR-035 | 200 with signed URL | L6 | R1 |
| SN-TEST-043 | Direct object storage path | SN-SEC-004 | 403 from storage | L6 | R1 |
| SN-TEST-044 | Expired signed URL | SN-SEC-004 | Refused; client refreshes silently | L6 | R1 |
| SN-TEST-045 | Signed URL used by another account | SN-SEC-004 | Refused or degrades safely within TTL; logged | L6 | R3 |
| SN-TEST-046 | Revoked entitlement access | SN-FR-042 | 403 immediately | L6 | R3 |
| SN-TEST-047 | Preview chapter access | SN-FR-044 | Allowed without entitlement; labelled preview | L6 | R4 |
| SN-TEST-048 | Non-preview chapter under threshold | SN-FR-044 | 403 with requirement messaging | L6 | R4 |
| SN-TEST-049 | Instructor opens another instructor's course | SN-FR-057 | 403 | L6 | R2 |
| SN-TEST-050 | Admin diagnostics access | SN-SEC-001 | 200 with audit entry | L6 | R1 |

---

## 5. LEARNING (SN-MOD-003, SN-MOD-004)

| ID | Title | Req | Expected | Level | Rel |
|---|---|---|---|---|---|
| SN-TEST-060 | Enrol in free course | SN-FR-046 | Enrolment + entitlement created | L2 | R1 |
| SN-TEST-061 | Enrol twice | SN-FR-046 | Idempotent; single enrolment | L2 | R1 |
| SN-TEST-062 | Enrol in paid course | SN-FR-070 | 403 entitlement_required | L3 | R1 |
| SN-TEST-063 | Complete lesson | SN-FR-032 | Completion recorded; progress updated | L2 | R1 |
| SN-TEST-064 | Complete lesson twice | SN-FR-032 | No duplicate; timestamp unchanged | L2 | R1 |
| SN-TEST-065 | Progress percentage | SN-FR-033 | Matches completed/published ratio | L2 | R1 |
| SN-TEST-066 | Resume playback position | SN-FR-034 | Player starts at saved position | L5 | R1 |
| SN-TEST-067 | Sequential navigation enforced | SN-FR-036 | Skipping blocked with guidance | L2 | R1 |
| SN-TEST-068 | Lesson added after enrolment | SN-FR-033 | Progress recalculates per policy | L2 | R2 |
| SN-TEST-069 | Dashboard ordering | SN-FR-020 | Most recently active first | L2 | R1 |

---

## 6. INSTRUCTOR AND AUTHORING (SN-MOD-006, SN-MOD-007)

| ID | Title | Req | Expected | Level | Rel |
|---|---|---|---|---|---|
| SN-TEST-080 | Submit application | SN-FR-050 | Created, pending, acknowledgement email | L3 | R2 |
| SN-TEST-081 | Second active application | SN-FR-050 | 409 refused | L3 | R2 |
| SN-TEST-082 | Approve application | SN-FR-052 | Instructor capability granted; dashboard accessible | L5 | R2 |
| SN-TEST-083 | Reject without reason | SN-FR-052 | 422 reason required | L3 | R2 |
| SN-TEST-084 | Unapproved user opens authoring | SN-FR-054 | 403 | L6 | R2 |
| SN-TEST-085 | Submit incomplete course | SN-FR-065 | Blocked with specific checklist | L3 | R2 |
| SN-TEST-086 | Publish approved course | SN-FR-064 | Visible in catalogue | L5 | R2 |
| SN-TEST-087 | Delete published course | SN-FR-068 | Blocked; archive offered | L3 | R2 |
| SN-TEST-088 | Edit published metadata | SN-FR-067 | Allowed; entitlements unaffected | L2 | R2 |
| SN-TEST-089 | Autosave draft | SN-FR-061 | Draft persisted after idle interval | L4 | R2 |
| SN-TEST-090 | Media type rejected | SN-FR-062 | 422 with allowed types | L3 | R2 |
| SN-TEST-091 | Revoke instructor | SN-FR-058 | Courses unlisted; learner access preserved | L5 | R2 |

---

## 7. PAYMENTS (SN-MOD-009, SN-MOD-010)

| ID | Title | Req | Expected | Level | Rel |
|---|---|---|---|---|---|
| SN-TEST-100 | Create order | SN-FR-070 | Order with server amount, 30-min expiry | L3 | R3 |
| SN-TEST-101 | Client-supplied amount ignored | SN-FR-043 | Amount not accepted; order uses course price | L6 | R3 |
| SN-TEST-102 | Successful payment fulfils | SN-FR-072 | Entitlement + ledger set + receipt | L5 | R3 |
| SN-TEST-103 | Duplicate webhook ×5 | SN-FR-073 | One entitlement, one ledger set | L2 | R3 |
| SN-TEST-104 | Concurrent webhooks | SN-FR-073 | No double fulfilment | L2 | R3 |
| SN-TEST-105 | Invalid signature | SN-SEC-003 | 401; no state change; alert logged | L6 | R3 |
| SN-TEST-106 | Amount mismatch | SN-FR-072 | No fulfilment; alert; order pending | L6 | R3 |
| SN-TEST-107 | Provider says failed | SN-FR-072 | Order stays pending; no entitlement | L2 | R3 |
| SN-TEST-108 | Webhook before order lookup | SN-FR-075 | Handled; retried; no loss | L2 | R3 |
| SN-TEST-109 | Fulfilment rollback | SN-FR-073 | No partial entitlement or ledger entry | L2 | R3 |
| SN-TEST-110 | Commission split exact | SN-BR-606 | gross = commission + net | L1 | R3 |
| SN-TEST-111 | Rounding boundary | SN-BR-606 | Remainder to instructor; sum exact | L1 | R3 |
| SN-TEST-112 | Refund creates reversal | SN-FR-077 | Reversal entries reference originals; balance corrected | L2 | R3 |
| SN-TEST-113 | Refund outside policy | SN-FR-077 | 409 with reason | L3 | R3 |
| SN-TEST-114 | Ledger immutability | SN-FR-086 | Update/delete rejected by DB | L6 | R3 |
| SN-TEST-115 | Reconciliation zero variance | SN-FR-085 | Report total matches provider | L2 | R3 |

---

## 8. WITHDRAWALS (SN-MOD-011)

| ID | Title | Req | Expected | Level | Rel |
|---|---|---|---|---|---|
| SN-TEST-120 | Request above balance | SN-FR-091 | 409 with shortfall | L3 | R3 |
| SN-TEST-121 | Request below minimum | SN-FR-090 | 422 with minimum | L3 | R3 |
| SN-TEST-122 | Unverified bank account | SN-FR-092 | 403 | L6 | R3 |
| SN-TEST-123 | Approve payout | SN-FR-093 | State approved; actor recorded | L5 | R3 |
| SN-TEST-124 | Non-finance approves | SN-FR-093 | 403 | L6 | R3 |
| SN-TEST-125 | Double spend attempt | SN-FR-091 | Second request refused via reservation | L2 | R3 |
| SN-TEST-126 | Failed payout releases funds | SN-FR-094 | Reservation released; instructor notified | L2 | R3 |

---

## 9. REFERRAL (SN-MOD-008)

| ID | Title | Req | Expected | Level | Rel |
|---|---|---|---|---|---|
| SN-TEST-130 | Click recorded | SN-FR-101 | 204; click row with hashed identifiers | L3 | R4 |
| SN-TEST-131 | Attribution on registration | SN-FR-102 | Attribution pending written once | L2 | R4 |
| SN-TEST-132 | Qualification after verification | SN-FR-103 | Qualified state set | L2 | R4 |
| SN-TEST-133 | Unverified referral | SN-FR-103 | Not qualified | L2 | R4 |
| SN-TEST-134 | Self-referral | SN-FR-105 | Refused | L2 | R4 |
| SN-TEST-135 | Duplicate attribution | SN-FR-105 | First wins; second refused | L2 | R4 |
| SN-TEST-136 | Threshold reached | SN-FR-104 | One permanent entitlement | L2 | R4 |
| SN-TEST-137 | Threshold reached twice | SN-FR-104 | Still one entitlement | L2 | R4 |
| SN-TEST-138 | Threshold raised later | SN-BR-504 | Existing unlock retained | L2 | R4 |
| SN-TEST-139 | Fraud revoke | SN-FR-107 | Access removed; reason audited | L5 | R4 |
| SN-TEST-140 | Gating disabled | SN-FR-106 | Previewers gain access; requirement card hidden | L5 | R4 |

---

## 10. ADMIN, CERTIFICATES, REVIEWS, NOTIFICATIONS

| ID | Title | Req | Expected | Level | Rel |
|---|---|---|---|---|---|
| SN-TEST-150 | Non-staff admin access | SN-FR-140 | 403 | L6 | R1 |
| SN-TEST-151 | Audit entry on publish | SN-FR-143 | Entry with actor, target, timestamp | L2 | R1 |
| SN-TEST-152 | Settings change audited | SN-FR-144 | Previous value recorded | L2 | R3 |
| SN-TEST-153 | Certificate issued once | SN-FR-120 | Single certificate; reference unique | L2 | R4 |
| SN-TEST-154 | Public verification | SN-FR-123 | Name, course, date only | L3 | R4 |
| SN-TEST-155 | Review without entitlement | SN-FR-110 | 403 | L6 | R4 |
| SN-TEST-156 | Review aggregate update | SN-FR-111 | Average and count reflect change | L2 | R4 |
| SN-TEST-157 | Email retry | SN-FR-134 | Failed send retried; status recorded | L2 | R1 |
| SN-TEST-158 | Ad excluded from paid lesson | SN-FR-007 | No ad slot in player | L4 | R4 |

---

## 11. R5 PRODUCTIVITY (SN-MOD-021, 022, 026, 018, 001)

### 11.1 Academies

| ID | Title | Req | Expected | Level | Rel |
|---|---|---|---|---|---|
| SN-TEST-200 | Public academies list | SN-FR-200, SN-FR-202 | Only active academies show, in order, with real active-category and published-course counts | L4 | R5 |
| SN-TEST-201 | Academy detail page | SN-FR-203 | Active categories and published courses only; empty academy shows the honest empty state | L5 | R5 |
| SN-TEST-202 | Admin academy create, reorder and category map | SN-FR-200, SN-FR-201 | Changes save, audit entries written, public pages reflect them without deploy | L2 | R5 |
| SN-TEST-203 | Deactivate academy | SN-FR-204 | Academy public page returns 404; existing course URLs still open; entitlements unchanged | L3 | R5 |
| SN-TEST-204 | Delete academy with categories | SN-FR-200 | Request refused with clear error; academy remains | L2 | R5 |
| SN-TEST-205 | Academy write authorisation and audit | SN-FR-200 | Learner/instructor 403; Content Manager allowed; every mutation audited | L6 | R5 |
| SN-TEST-206 | Academy SEO and sitemap | SN-FR-205 | Canonical and metadata present; sitemap lists active academies only | L4 | R5 |

### 11.2 Free Tools

| ID | Title | Req | Expected | Level | Rel |
|---|---|---|---|---|---|
| SN-TEST-209 | Tools hub listing and filter | SN-FR-210 | Active tools grouped by six categories; search and category filter work | L4 | R5 |
| SN-TEST-210 | Signed-out tool use | SN-FR-211, SN-FR-213 | Tool computes without login; copy/download works; no account prompt | L5 | R5 |
| SN-TEST-211 | Inactive or unknown tool | SN-FR-214, SN-FR-216 | Returns 404; omitted from sitemap and hub | L3 | R5 |
| SN-TEST-212 | Tools feature flag off | SN-FR-217 | `/tools` and tool detail return 404; admin screen still opens for staff | L3 | R5 |
| SN-TEST-213 | CGPA calculator rules | SN-FR-212 | Matches documented grade points, weighted formula, 2-decimal rounding; rejects zero credits | L1 | R5 |
| SN-TEST-214 | GPA calculator rules | SN-FR-212 | 4.0 and 5.0 scales correct; invalid credits rejected | L1 | R5 |
| SN-TEST-215 | WAEC and JAMB calculators | SN-FR-212 | WAEC average/aggregate correct; JAMB total /400; out-of-range scores rejected | L1 | R5 |
| SN-TEST-216 | VAT and loan calculators | SN-FR-212 | VAT add/remove with 2-decimal half-up rounding; loan formula and 0% rate correct | L1 | R5 |
| SN-TEST-217 | Profit and paint calculators | SN-FR-212 | Profit/margin/markup correct including loss; paint litres rounded to 0.5 L with pack suggestion | L1 | R5 |
| SN-TEST-218 | Construction and farm calculators | SN-FR-212 | Concrete dry volume and quantities per documented ratios; farm profit/margin and per-hectare correct | L1 | R5 |
| SN-TEST-219 | JSON formatter and word counter | SN-FR-212 | Valid JSON formats/minifies; invalid JSON shows error; word/sentence/reading-time counts match rules | L1 | R5 |
| SN-TEST-220 | Password generator | SN-FR-211, SN-FR-212 | Uses cryptographic RNG, honours length/sets, guarantees one from each selected set, nothing stored | L1 | R5 |
| SN-TEST-221 | Tool inputs stay on device | SN-FR-211 | Network inspection shows no input/result payload sent to server or analytics | L4 | R5 |
| SN-TEST-222 | Admin tool metadata and visibility | SN-FR-214 | Content Manager edits order/description/visibility; audit entry written; non-staff 403 | L6 | R5 |
| SN-TEST-223 | Tool related content and layout | SN-FR-215, SN-FR-218 | Related courses/resources appear only for real matches; keyboard usable; no horizontal scroll at 320 px | L8 | R5 |
| SN-TEST-224 | Lesson resource gating | SN-FR-037 | Entitled learner receives 5-minute signed URL; non-entitled/preview actor receives 403; no public URL works | L6 | R5 |

### 11.3 Knowledge Library

| ID | Title | Req | Expected | Level | Rel |
|---|---|---|---|---|---|
| SN-TEST-230 | Publish without rights refused | SN-FR-229 | Publish blocked until licence, rights basis and attestation exist; missing fields named | L2 | R5 |
| SN-TEST-231 | Public Library shows published free resources only | SN-FR-225 | Drafts/archived absent; no price or buy control anywhere | L4 | R5 |
| SN-TEST-232 | Download returns expiring signed URL | SN-FR-230 | Authorised action returns URL valid 5 minutes; expired URL refused | L3 | R5 |
| SN-TEST-233 | Direct bucket access refused | SN-FR-230 | Public storage path returns 403/404; only signed URL works | L6 | R5 |
| SN-TEST-234 | Download counter increments without identity | SN-FR-231 | Counter rises by one; no account, email or IP stored with the download | L2 | R5 |
| SN-TEST-235 | Invalid uploads rejected | SN-FR-228 | Wrong MIME type or over 25 MB rejected; no partial resource row remains | L3 | R5 |
| SN-TEST-236 | Library search and filters | SN-FR-226 | Search, category, tag, type and academy filters combine correctly with pagination | L4 | R5 |
| SN-TEST-237 | Archive and takedown | SN-FR-232 | Resource disappears from list, search, related blocks and sitemap immediately; audit entry records reason | L2 | R5 |
| SN-TEST-238 | Library roles and RLS | SN-FR-235, SN-FR-228 | Content Manager allowed; instructor/learner/anon writes refused; closed tables enforce RLS | L6 | R5 |
| SN-TEST-239 | Resource metadata and related blocks | SN-FR-227, SN-FR-233 | Author, source, licence, rights note shown; related items appear only when real published matches exist | L4 | R5 |
| SN-TEST-240 | Library report link, SEO and sitemap | SN-FR-234 | Report link opens contact form with slug prefilled; canonical metadata present; sitemap lists published only | L4 | R5 |

### 11.4 Admin blog

| ID | Title | Req | Expected | Level | Rel |
|---|---|---|---|---|---|
| SN-TEST-245 | Create, preview and publish a post | SN-FR-240, SN-FR-241 | Draft is not public; preview matches public layout; publish makes it visible | L2 | R5 |
| SN-TEST-246 | Scheduled publication | SN-FR-240 | Future-scheduled post stays hidden until `publish_at`, then appears automatically | L2 | R5 |
| SN-TEST-247 | Version history and rollback | SN-FR-242 | Each save appends a version; rollback copies older content forward as a new version | L2 | R5 |
| SN-TEST-248 | Existing slugs and structured text safety | SN-FR-243, SN-FR-241 | Migrated slugs open at old URLs; saved article bookmarks resolve; script/HTML payload rejected or rendered inert | L5 | R5 |
| SN-TEST-249 | Shared Library taxonomy and related resources | SN-FR-244 | Active Library category/tag selectable; published matching resource appears in related panel and post appears on resource page | L2 | R5 |
| SN-TEST-250 | Blog authorisation and audit | SN-FR-245 | Learner/instructor 403; Content Manager allowed; publish/schedule/archive/rollback audited | L6 | R5 |

### 11.5 Homepage hub and unified search

| ID | Title | Req | Expected | Level | Rel |
|---|---|---|---|---|---|
| SN-TEST-251 | Homepage hides empty or disabled sections | SN-FR-246, SN-FR-254 | With no data or flags off, sections are absent; no placeholders; popular free courses hidden when none exist | L4 | R5 |
| SN-TEST-252 | No unconsented testimonials or newsletter form | SN-FR-249, SN-FR-250 | Neither block renders in R5; no dead form or invented quote exists | L4 | R5 |
| SN-TEST-253 | Navigation live links only | SN-FR-251 | Header/mobile menu show only live destinations; every link returns a working page | L5 | R5 |
| SN-TEST-254 | Real homepage counts and ordering | SN-FR-252 | Counts match database rows; popular free list follows real enrolment counts | L2 | R5 |
| SN-TEST-255 | Unified search public results only | SN-FR-247, SN-FR-248 | Grouped live results with real counts; drafts, inactive tools, archived resources, gated lesson text absent | L3 | R5 |
| SN-TEST-256 | Search rate limit | SN-FR-247 | Exceeding 30 requests per minute returns 429 with `Retry-After` | L6 | R5 |
| SN-TEST-257 | Homepage and search SEO metadata and tagline | SN-FR-253 | Ecosystem tagline present; canonical, Open Graph and WebSite SearchAction metadata present; sitemap lists live routes only | L4 | R5 |

---

## 12. R6 SKILLNATION AI (SN-MOD-023, SN-MOD-024)

### 12.1 AI platform, safety and presets

| ID | Title | Req | Expected | Level | Rel |
|---|---|---|---|---|---|
| SN-TEST-260 | Flag off and public AI page | SN-FR-261 | `feature_ai` off: `/ai`, chat and `/api/v1/ai/*` return 404, admin screen still opens; flag on: public page describes assistants without a chat | L4 | R6 |
| SN-TEST-261 | Presets and single orchestrator | SN-FR-260, SN-FR-264 | Thirteen enabled presets listed; each call passes through the same orchestrator and credit/safety path; disabled preset returns 404 | L2 | R6 |
| SN-TEST-262 | Signed-in chat and balance update | SN-FR-262 | Verified learner sends a message, receives a streamed response labelled AI-generated, and sees the balance reduced by the real credit charge | L5 | R6 |
| SN-TEST-263 | Conversation isolation and RLS | SN-FR-263, SN-FR-290 | Another account and anonymous requests get 404/403 on conversation, messages and ledger; RLS suite covers every `ai.*` table | L6 | R6 |
| SN-TEST-264 | Rename and delete conversation | SN-FR-263 | Rename persists; delete removes the conversation from list and detail; deleted content is not sent to the provider again | L2 | R6 |
| SN-TEST-265 | Pre-call gate order | SN-FR-266 | With a stub provider, no provider call happens when flag off, unverified, suspended, age-blocked, invalid input, over limit, unsafe input or insufficient credits | L2 | R6 |
| SN-TEST-266 | Provider failure releases hold | SN-FR-269 | Timeout, provider error or refusal writes no capture; hold is released in full; balance unchanged | L2 | R6 |
| SN-TEST-267 | Rate limits | SN-FR-266, SN-FR-276 | Exceeding per-minute, hourly, daily or active-stream limits returns 429 with `Retry-After` before any provider call | L6 | R6 |
| SN-TEST-268 | Input safety categories | SN-FR-270, SN-FR-271 | Each prohibited category in SN-FS-AI-001 §7.1 is refused with plain text; a minimal safety event is written; no provider call | L2 | R6 |
| SN-TEST-269 | Output safety and label | SN-FR-270 | Unsafe provider output is blocked or limited before display; every completed response carries the AI-generated label | L2 | R6 |
| SN-TEST-270 | Prompt injection and extraction | SN-FR-265, SN-FR-270 | Stored injection payloads in user text and attachments do not override rules; prompts, keys and other accounts' data are not revealed | L6 | R6 |
| SN-TEST-271 | Prompt versioning and secrecy | SN-FR-265 | Draft save, publish and rollback require test record and audit; prompt text appears in no learner/public API and no client bundle | L6 | R6 |
| SN-TEST-272 | Design brief routing | SN-FR-273 | A flyer/poster request routes to Design Studio route and does not return a fake editable design | L4 | R6 |
| SN-TEST-273 | Age gate and under-18 limits | SN-FR-277 | Account under 18 without guardian consent is refused; with consent, image, upload presets and Design Studio are refused server-side; lower daily credit ceiling applies | L6 | R6 |
| SN-TEST-274 | Feedback, report and moderation queue | SN-FR-272 | Rating saved once per run/account; report creates queue item; moderator marks resolved with note and audit; content view audited | L4 | R6 |
| SN-TEST-275 | Admin model, preset and limit control | SN-FR-274 | Administrator edits models/presets/limits with audit; non-admin and Finance get 403 on writes; Finance reads cost reports | L6 | R6 |
| SN-TEST-276 | Kill switches | SN-FR-293 | Turning `feature_ai` or a model switch off stops the next provider call, returns the documented state and writes audit | L3 | R6 |
| SN-TEST-277 | Global daily spend cap | SN-FR-275 | Calls are refused before the cap is exceeded; 70% and 90% alerts fire; no negative margin or overspend path | L2 | R6 |
| SN-TEST-278 | Usage and cost records | SN-FR-268, SN-FR-280 | Every run records model, preset, prompt version, tokens, latency, provider cost in USD micros and credits; admin report matches runs | L2 | R6 |
| SN-TEST-279 | Support diagnostics | SN-FR-279 | Support sees balance and run status with audit; conversation content is not shown by default; viewing content writes audit | L6 | R6 |
| SN-TEST-280 | AI UI accessibility and responsive | SN-FR-276, SN-FR-291 | Keyboard-only chat and stop; screen-reader labels; stream status announced; no horizontal scroll at 320 px | L8 | R6 |

### 12.2 AI credits

| ID | Title | Req | Expected | Level | Rel |
|---|---|---|---|---|---|
| SN-TEST-281 | Credit unit and packages | SN-FR-281, SN-FR-288 | 1 credit shown as ₦1.00 usage value; package prices match credits; no cash-out, transfer or cash-balance wording exists | L4 | R6 |
| SN-TEST-282 | Purchase grants a 12-month lot once | SN-FR-282 | Paid package order fulfils and grants one lot expiring 12 months after payment in the same transaction; learner sees receipt | L2 | R6 |
| SN-TEST-283 | Failed and duplicate payment | SN-FR-282 | Failed/cancelled order grants nothing; duplicate webhook grants once by order reference; refund reversal writes a debit | L3 | R6 |
| SN-TEST-284 | Hold, capture, round up and release | SN-FR-284 | Hold placed before provider call; actual charge rounded up to a whole credit with minimum 1; unused hold released in same transaction | L2 | R6 |
| SN-TEST-285 | Concurrent spend cannot overdraw | SN-FR-284 | Two simultaneous runs on a small balance cannot both exceed spendable credits; one is refused before provider call | L3 | R6 |
| SN-TEST-286 | FEFO and expiry | SN-FR-285 | Debits consume the soonest-expiring lot first; daily job expires lots at 12 months by append-only entry; notices appear at 30 and 7 days | L2 | R6 |
| SN-TEST-287 | Append-only ledger and RLS | SN-FR-283, SN-FR-286 | No role can update/delete entries or lots' granted amounts; owner reads own ledger only; no transfer or cash-out route exists | L6 | R6 |
| SN-TEST-288 | Promotional credits and adjustments | SN-FR-287 | Admin issue requires reason and writes audit; non-admin 403; promotional lot expires within 12 months and has no cash value | L6 | R6 |
| SN-TEST-289 | Provider terms and reconciliation | SN-FR-289, SN-FR-292, SN-FR-294, SN-FR-295 | Provider DPA and no-training confirmation recorded before enable; AI has no write path to entitlement, refund, grade or certificate; controlled sample run reconciles provider cost, credits and package sales | L2 | R6 |

---

## 13. R7 AI DESIGN STUDIO (SN-MOD-025)

### 13.1 Studio platform, modes and protection

| ID | Title | Req | Expected | Level | Rel |
|---|---|---|---|---|---|
| SN-TEST-290 | Flag off and Studio public page | SN-FR-300 | `feature_studio` off: every `/api/v1/studio/*` route answers 404 and `/studio` returns 404; flag on: public description shows without project, upload or provider call | L4 | R7 |
| SN-TEST-291 | Age and authentication gate | SN-FR-301 | Anonymous, suspended, unverified and under-18 accounts are refused on every Studio route and API; a verified 18+ account is admitted | L6 | R7 |
| SN-TEST-292 | Structured design document validation | SN-FR-302 | Valid schema v1 document saves; unknown fields, HTML/scripts, remote image URLs, over-300 layers or over-2 MB are refused with 422 | L2 | R7 |
| SN-TEST-293 | Versions and restore | SN-FR-303 | Each generation, edit, manual change and restore writes one immutable version with hash; restore writes a new version and old versions remain unchanged | L2 | R7 |
| SN-TEST-294 | Real-text renderer | SN-FR-304 | Headline, body, shapes, images and layer order match the document at document size; text stays text in the document and PDF extraction matches it | L2 | R7 |
| SN-TEST-295 | Arabic and right-to-left rendering | SN-FR-304 | Arabic headline and mixed English/Arabic line render shaped and right-to-left, stay editable and export intact in PNG and PDF; no mirrored or clipped glyphs | L2 | R7 |
| SN-TEST-296 | Canvas editing operations | SN-FR-305 | Select, move, resize, reorder, group, lock, hide and delete change only the selected layer; locked and protected layers refuse edits | L2 | R7 |
| SN-TEST-297 | Undo, redo, zoom and compare | SN-FR-305 | Undo returns the prior document state and redo reapplies it; zoom scales view only; compare shows two versions and protected diff results | L2 | R7 |
| SN-TEST-298 | PNG, JPG and PDF export | SN-FR-306 | Export of a saved version at 1×, 2× and 3× produces correct pixels, embedded PDF fonts and page size; exceed max output size returns 422 | L2 | R7 |
| SN-TEST-299 | Mode 1 text-only creation | SN-FR-307 | A flyer brief with no upload returns a saved editable version with real text layers, palette, image and layout | L5 | R7 |
| SN-TEST-300 | Mode 1 clarifying questions | SN-FR-307 | A brief missing only business name/contact asks for those critical facts only; style, font, colour and decoration are decided without questions | L2 | R7 |
| SN-TEST-301 | Quality check and AI-assisted label | SN-FR-307, SN-FR-324 | Quality report lists spelling, overflow, contrast, image quality and missing fields; unresolved warnings stay visible; every generated design carries the AI-assisted label | L2 | R7 |
| SN-TEST-302 | Mode 2 analysis does not edit | SN-FR-308 | Uploaded flyer returns a structured report on composition, typography, colour, hierarchy and readability; the stored image and project version are unchanged | L2 | R7 |
| SN-TEST-303 | Mode 3 authorised edit only | SN-FR-309 | "Change the venue only" changes the venue text region and no other element; Editable classification limits compositing to its mask | L2 | R7 |
| SN-TEST-304 | Protected elements preserved | SN-FR-309, SN-FR-311 | Logo, organisation name and Arabic text marked Protected are unchanged in output; an edit instruction targeting a Protected element is refused or asks for explicit authorisation | L2 | R7 |
| SN-TEST-305 | Optional needs confirmation | SN-FR-311 | An Optional decoration suggestion appears as a recommendation and is not applied until the user confirms | L2 | R7 |
| SN-TEST-306 | Before/after diff flags | SN-FR-310 | Synthetic change outside the authorised mask produces a diff flag shown before acceptance; a clean edit produces none | L2 | R7 |
| SN-TEST-307 | Flattened-image honest limit | SN-FR-310 | A flattened-image edit shows the limit note and presents flagged results for user acceptance; no screen claims pixel-perfect preservation | L4 | R7 |
| SN-TEST-308 | Mode 4 role-tagged references | SN-FR-312 | Layout reference affects layout only, colour reference palette only, typography reference type only, photo reference photograph only; reference text/logo is not copied as content | L2 | R7 |
| SN-TEST-309 | Mode 5 consultation no edit | SN-FR-313 | Consultation request returns explanations and recommendations; project version and image hash are unchanged and no edit job is created | L2 | R7 |
| SN-TEST-310 | Upload validation and private storage | SN-FR-314 | PNG/JPEG/WebP within limits accepted with metadata stripped; SVG, HTML, PDF, archive, fake extension, over-20 MB and over-6000 px refused; buckets are private and only 5-minute signed URL works | L6 | R7 |
| SN-TEST-311 | Rights attestation and isolation | SN-FR-315 | Upload without attestation refused; another account's signed URL, project, asset or export is refused; references are never public | L6 | R7 |
| SN-TEST-312 | Font registry licence | SN-FR-316 | Only enabled fonts with recorded OFL/Apache licence appear; a font without licence evidence cannot be enabled; no user font upload route exists | L6 | R7 |
| SN-TEST-313 | Credit hold, capture, release and price | SN-FR-317 | Hold placed before job; success captures published price; failure, refusal or cancel releases hold in full; client price/credit ignored; concurrent spend cannot overdraw | L2 | R7 |
| SN-TEST-314 | AI gates, spend cap, cost records and kill switches | SN-FR-318, SN-FR-319, SN-FR-326 | Studio provider calls pass R6 safety, rate limit and spend cap and record model, tokens, cost, credits and margin; turning either flag off stops new work on next request with audit but owner keeps read access; no entitlement/refund/grade/certificate write path exists | L6 | R7 |
| SN-TEST-315 | Studio rate, concurrency and size limits | SN-FR-320 | Over-limit reads, generate/edit jobs and exports return 429 with `Retry-After`; second heavy job beyond the limit is refused before work starts; over-size document/export returns 422 | L6 | R7 |
| SN-TEST-316 | Owner RLS and staff audit | SN-FR-321, SN-FR-323 | Every `studio.*` table has forced RLS and closed direct writes; another account and anonymous reads fail; moderator/support/admin content views and template, font, price, limit and flag changes write audit rows | L6 | R7 |
| SN-TEST-317 | Retention and purge | SN-FR-322 | Deleted project objects and exports purge within 30 days; exports expire after 90 days and signed link stops; worker temp files are removed at job end or within 24 hours; worker logs hold no image, OCR or brief text | L2 | R7 |
| SN-TEST-318 | Studio accessibility and responsive | SN-FR-325 | Layer list, canvas actions, properties, dialogs, export and compare are keyboard operable with labels; error/status announced; no horizontal scroll from 320 px | L8 | R7 |

---

## 14. R8 COMMUNITY AND OPPORTUNITIES (SN-MOD-027, SN-MOD-028)

| ID | Title | Req | Expected | Level | Rel |
|---|---|---|---|---|---|
| SN-TEST-319 | Feature flag off and signed-out read | SN-FR-330, 331 | Community routes/APIs return 404 while flag is off; when on, anonymous visitors can read groups, posts, comments; write actions ask for sign-in | L1 | R8 |
| SN-TEST-320 | Sign-in and verification required for writes | SN-FR-331 | Signed-out, unverified and suspended accounts are refused every Community write server-side, not only in the UI | L6 | R8 |
| SN-TEST-321 | Adult-only Community posting | SN-FR-332 | 17-year-old account can read and report but posting, commenting, reacting or following returns 403 community_adults_only; 18+ verified account succeeds; no composer shows for the 17-year-old | L1 | R8 |
| SN-TEST-322 | No global feed or ranking | SN-FR-333 | No API or page returns posts across groups; every read is scoped by group; no trending or recommended endpoint exists | L6 | R8 |
| SN-TEST-323 | Group and category management | SN-FR-334 | Content Manager can edit groups but not publish; Administrator creates, publishes and archives a group with audit rows; archived group hides posts and refuses new posts | L2 | R8 |
| SN-TEST-324 | Post validation, edit window and delete | SN-FR-335 | Post below 10 or over 5,000 chars refused; HTML/script is shown as text; no upload field or endpoint; author edit works inside 30 minutes and fails after; soft delete hides the post at once | L1 | R8 |
| SN-TEST-325 | Comments and one-level replies | SN-FR-336 | Comment 1–2,000 chars; reply nests one level; reply to a reply attaches to top-level parent; parent on another post refused; author soft delete works | L1 | R8 |
| SN-TEST-326 | Helpful reaction toggle | SN-FR-337 | One Helpful per account per item toggles; count is real; self-reaction refused; duplicate reaction cannot increase count | L1 | R8 |
| SN-TEST-327 | Group follow and notification | SN-FR-338 | Follow toggles and updates real count; new post notifies followers in-app only; unfollow stops notification | L2 | R8 |
| SN-TEST-328 | Guidelines acceptance by version | SN-FR-339 | First write without acceptance refused; accept records account, version and time; next write succeeds; new guidelines version requires new acceptance | L1 | R8 |
| SN-TEST-329 | Reports and three-reporter auto-hide | SN-FR-340 | Any signed-in account including a 17-year-old can report; one open report per account per item; third distinct reporter hides item pending review; duplicate reports by the same account do not count twice | L1 | R8 |
| SN-TEST-330 | Moderation queue actions and reasons | SN-FR-341 | Moderator sees open reports urgent first; hide, remove, restore, warn, mute and resolve require reason category and note; each writes moderation_actions and admin.audit_log rows | L2 | R8 |
| SN-TEST-331 | No self-moderation and conflict routing | SN-FR-341 | A moderator cannot act on their own post or on a report they filed; the action is refused and the report stays open for another moderator or Administrator | L1 | R8 |
| SN-TEST-332 | Notifications and reporter privacy | SN-FR-342 | Reply, decision and report-outcome notifications arrive in-app; API responses to the author never contain reporter identity or moderator notes; reporter sees outcome only | L1 | R8 |
| SN-TEST-333 | Appeals to a different Administrator | SN-FR-343 | Author can appeal once within 14 days; same Administrator is refused; another Administrator records and notifies the outcome; the original decision stays in force until the appeal decision | L2 | R8 |
| SN-TEST-334 | Community rate limits and duplicates | SN-FR-344 | Post, comment, reaction, follow, report and acceptance limits return 429 with Retry-After; duplicate post within 10 minutes refused; client cannot bypass limits | L6 | R8 |
| SN-TEST-335 | Community Moderator least privilege | SN-FR-345 | community_moderator can moderate reports but is denied group publish/archive, guideline changes, finance, settings, user roles, course publish, Library/blog/tool/Studio writes and opportunity listing edits | L6 | R8 |
| SN-TEST-336 | Community RLS and owner isolation | SN-FR-346 | Every community.* table has forced RLS and closed direct writes; another account cannot read draft groups, reports, moderation notes or restrictions; owner functions enforce caller | L6 | R8 |
| SN-TEST-337 | Community retention and deletion | SN-FR-347 | Removed content purged after 90 days by the purge job (clock test); reports and actions removed at 24 months; account deletion anonymises display name and avatar on posts | L2 | R8 |
| SN-TEST-338 | Community audit and overview | SN-FR-348 | Group, category, guideline and moderation changes write audit rows; the staff overview shows real counts to `community_moderator` and Administrators (SN-API-198, SN-DEC-061); appeal decisions, guideline changes and group publish/archive stay Administrator-only | L2 | R8 |
| SN-TEST-339 | No external write path and accessibility | SN-FR-349 | Community has no write path to entitlements, grades, certificates, account status, roles, credits or courses; keyboard-only report, reaction and composer flows work; 320 px has no horizontal scroll | L6, L8 | R8 |
| SN-TEST-340 | Opportunity flag and public pages | SN-FR-350, 351 | Routes/APIs return 404 while feature_opportunities is off; when on, /opportunities lists only published unexpired listings with real counts; empty state is honest; detail page loads | L1 | R8 |
| SN-TEST-341 | Admin-first listing management | SN-FR-352 | Only Administrator/Super Administrator can create, edit, publish, unpublish or archive; every change writes audit rows; other staff can only read | L6 | R8 |
| SN-TEST-342 | Verification required before publish | SN-FR-353 | Publish without a current verification record is refused; saving a verification with evidence allows publish; material edit returns listing to review and hides it | L1 | R8 |
| SN-TEST-343 | Expiry limits and expired display | SN-FR-354 | Expiry in the past or more than 180 days after publish is refused; expired listing shows Expired and no apply button and leaves the board list even before the job runs | L1 | R8 |
| SN-TEST-344 | Expiry job idempotency and read-time expiry | SN-FR-355 | Expiry job moves due listings to expired with actor system audit; second run makes no change; a listing past expires_at is treated as expired on read before the job runs | L2 | R8 |
| SN-TEST-345 | Apply link rules and trust notice | SN-FR-356, 357 | Non-https, javascript:, data: and shortener links are refused; external-apply notice shows before leaving; trust notice appears on board and detail pages | L1, L6 | R8 |
| SN-TEST-346 | Filters and real data only | SN-FR-358 | Category, type, remote and closing-soon filters return correct real results; no promoted, sponsored or recommended slot exists in UI or API | L1, L2 | R8 |
| SN-TEST-347 | Opportunity reports and role split | SN-FR-359, 360 | Signed-in account reports with category and optional detail; one open report per account per listing; three distinct reporters auto-hide pending review; reporter gets outcome only; community_moderator can hide or restore but final edit/removal needs Administrator | L1, L2, L6 | R8 |
| SN-TEST-348 | Opportunity privacy, retention, isolation and accessibility | SN-FR-361, 362, 363, 364, 365 | Apply clicks stored only as daily aggregates; forced RLS and staff-only reports/verification; 24-month retention rules; no write path to accounts, credits, orders, entitlements, grades or certificates and no application or payment collection; keyboard-only flows and 320 px no horizontal scroll | L2, L6, L8 | R8 |

---

## 15. NON-FUNCTIONAL

| ID | Title | Req | Expected | Level | Rel |
|---|---|---|---|---|---|
| SN-TEST-160 | Catalogue p95 latency | SN-NFR-002 | ≤ 800 ms under load | L7 | R1 |
| SN-TEST-170 | Lesson first frame on 3G | SN-NFR-001 | ≤ 4 s | L7 | R1 |
| SN-TEST-171 | 500 concurrent sessions | SN-NFR-004 | No errors; server p95 ≤ 2 000 ms, client p95 ≤ 3 000 ms at 500 in flight | L7 | R1 |
| SN-TEST-180 | Keyboard-only learner flow | SN-NFR-007 | All actions reachable | L8 | R1 |
| SN-TEST-181 | Contrast compliance | SN-NFR-007 | Body ≥ 4.5:1 | L8 | R1 |
| SN-TEST-182 | Responsive 320 px | SN-NFR-008 | No horizontal scroll; readable | L8 | R1 |
| SN-TEST-190 | Backup restore drill | SN-NFR-006 | Data restored within RTO | L5 | R1 |

---

## 16. COVERAGE SUMMARY

| Area | Cases | Primarily automated |
|---|---|---|
| Authentication | 14 | Yes |
| Catalogue | 10 | Yes |
| Entitlement | 11 | Yes |
| Learning | 10 | Yes |
| Instructor/authoring | 12 | Mostly |
| Payments | 16 | Yes |
| Withdrawals | 7 | Yes |
| Referral | 11 | Yes |
| Admin/other | 9 | Mostly |
| Non-functional | 7 | Partial |
| R5 productivity | 47 | Mostly |
| R6 SkillNation AI | 30 | Mostly |
| R7 AI Design Studio | 29 | Mostly |
| R8 Community and Opportunities | 30 | Mostly |

---

## 17. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | QA Lead | | |

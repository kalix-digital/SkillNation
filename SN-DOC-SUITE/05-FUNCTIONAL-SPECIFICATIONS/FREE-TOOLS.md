# Functional Specification — Free Tools (SN-MOD-022)

| Field | Value |
|---|---|
| Document ID | SN-FS-TOOLS-001 |
| Module ID | SN-MOD-022 |
| Version | 1.0 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Product Owner |
| Classification | Internal — Confidential |
| Date | 18 December 2026 |
| Release | R5 (P14-3, P14-4) |
| Related | SN-CR-011, SN-SIP-001, SN-FS-LIB-001, SN-FS-CH-001, SN-DBD-001, SN-UIS-001 |

---

## 1. PURPOSE

Give visitors useful, accurate tools that solve everyday problems without an account. Free Tools bring people to
SkillNation before they enrol, and each tool links to real courses and Library resources when they exist.

The first release ships **20 tools** in six groups. Each tool has documented calculation rules and deterministic
unit tests. No tool relies on an AI response for its result.

---

## 2. ACTORS

| Actor | Access |
|---|---|
| Visitor | Open `/tools`, search and filter tools, open a tool and use it without an account |
| Learner | Same as visitor; tools do not write to learner records in R5 |
| Content Manager | Manage tool descriptions, order and visibility; publish a verified tool |
| Administrator | Same as Content Manager, plus feature flag control |
| Course Manager | Read-only view of tool list |
| Instructor / Moderator | No tool-management rights |

---

## 3. DATA OWNED

`tools.tools` (registry and visibility only; exact columns in SN-DBD-001 §12.2). Tool logic is application code in
`modules/tools`; the registry row holds metadata, not formulas.

No personal data is collected or stored by tools. Tool inputs run on the visitor's device and are not sent to the
server, logged, or written to analytics payloads. No usage profile is kept.

---

## 4. FUNCTIONAL REQUIREMENTS

| ID | Function | Release |
|---|---|---|
| SN-FS-TOOLS-F01 | Public `/tools` lists active tools grouped by the six categories, with search and category filter | R5 |
| SN-FS-TOOLS-F02 | Public `/tools/[slug]` renders the tool, its description, instructions, inputs, result and related content | R5 |
| SN-FS-TOOLS-F03 | A tool works for a signed-out visitor without an account or email | R5 |
| SN-FS-TOOLS-F04 | Tool calculations run on the device; inputs and results are never sent to the server or written to logs | R5 |
| SN-FS-TOOLS-F05 | Each tool implements documented deterministic rules with unit tests covering normal, boundary and invalid inputs | R5 |
| SN-FS-TOOLS-F06 | Inputs are validated; invalid or empty required fields show a clear inline message and no invented result | R5 |
| SN-FS-TOOLS-F07 | Results can be copied; file outputs are generated on the device and downloaded without a server upload | R5 |
| SN-FS-TOOLS-F08 | Each tool shows related published courses only when real matches exist; links to Library resources when real matches exist | R5 |
| SN-FS-TOOLS-F09 | Admin `/admin/tools` lists tools with category, order and visibility; staff can edit description/order and toggle visibility | R5 |
| SN-FS-TOOLS-F10 | Inactive or unknown tool slugs return the not-found page; inactive tools are excluded from the sitemap | R5 |
| SN-FS-TOOLS-F11 | Every visibility, order or description change writes an audit entry | R5 |
| SN-FS-TOOLS-F12 | Public tool pages emit canonical URL, title, description and structured data; sitemap lists active tools | R5 |
| SN-FS-TOOLS-F13 | The `feature_tools` flag hides the whole hub (404) until the release gate passes; admin screens stay reachable | R5 |
| SN-FS-TOOLS-F14 | Tool pages are keyboard operable, labelled for assistive technology and usable at 320 px without horizontal scroll | R5 |
| SN-FS-TOOLS-F15 | Tools that give financial, academic or building estimates show a short "planning estimate only" note under the result | R5 |

---

## 5. FIXED CATEGORIES

The six categories are fixed in code for R5. Admin edits tool visibility and order, not category definitions.

| Key | Label | Order |
|---|---|---|
| `education` | Education | 1 |
| `business` | Business | 2 |
| `documents` | Documents | 3 |
| `career` | Career | 4 |
| `technology` | Technology | 5 |
| `practical` | Practical Work | 6 |

---

## 6. FIRST 20 TOOLS AND DOCUMENTED RULES

Every tool must implement the rules below exactly. Currency inputs and outputs are NGN whole naira with kobo shown
where a result is fractional; money rounding uses half-up to two decimal places before display. Each calculation
must have unit tests named in §9.

### 6.1 Education (5)

| # | Slug | Name | Inputs | Rules |
|---|---|---|---|---|
| 1 | `cgpa-calculator` | CGPA Calculator | Course grade (A–F) and credit units per course; multiple semesters | Grade points: A=5, B=4, C=3, D=2, E=1, F=0. CGPA = Σ(grade point × credit units) ÷ Σ(credit units). Credit units must be 0.5–10; total credits must be > 0. Round to 2 decimals. |
| 2 | `gpa-calculator` | GPA Calculator | Scale (4.0 or 5.0), courses with grade and credits | 5.0 scale uses A=5…F=0; 4.0 scale uses A=4, B=3, C=2, D=1, F=0. GPA = Σ(points × credits) ÷ Σ(credits), rounded to 2 decimals. |
| 3 | `waec-grade-calculator` | WAEC Grade Calculator | Subject grades A1–F9 | Numeric value A1=1, B2=2, B3=3, C4=4, C5=5, C6=6, D7=7, E8=8, F9=9. Show subject count, average of entered grades (2 decimals) and aggregate sum of entered grades. State that it is a planning estimate and does not replace official results. |
| 4 | `jamb-score-calculator` | JAMB Score Calculator | English score and three other subject scores, each 0–100 | Total = sum of the four scores (maximum 400). Average = total ÷ 4 (1 decimal). Reject scores outside 0–100 or missing subjects. |
| 5 | `percentage-calculator` | Percentage Calculator | Three modes: percentage of a number, X as a percentage of Y, percentage increase/decrease | Standard formulas; divide-by-zero is refused with a clear message. Round to 4 decimals for display. |

### 6.2 Business (4)

| # | Slug | Name | Inputs | Rules |
|---|---|---|---|---|
| 6 | `profit-calculator` | Profit Calculator | Cost price, selling price | Profit = selling price − cost price. Margin = profit ÷ selling price; markup = profit ÷ cost price. Refuse cost or selling price ≤ 0 for percentage outputs. Label loss when profit < 0. |
| 7 | `vat-calculator` | VAT Calculator | Amount, mode (add VAT or remove VAT) | VAT rate is fixed at 7.5% and shown on the page. Add: VAT = amount × 0.075; total = amount + VAT. Remove: net = amount ÷ 1.075; VAT = amount − net. Round money to 2 decimals half-up. |
| 8 | `loan-calculator` | Loan Calculator | Principal, annual interest rate %, term in months | Monthly rate r = annual rate ÷ 12 ÷ 100. If r = 0, payment = principal ÷ months. Otherwise payment = principal × r ÷ (1 − (1 + r)^−months). Show monthly payment, total repaid and total interest, rounded to 2 decimals. |
| 9 | `invoice-generator` | Invoice Generator | Business name, address, client name, invoice number, date, line items (description, quantity, unit price), notes | Line total = quantity × unit price; invoice total = sum of lines. Generate a PDF on the device. No data is uploaded or saved to the platform. The invoice number is typed by the user and is not a platform sequence. |

### 6.3 Documents (3)

| # | Slug | Name | Inputs | Rules |
|---|---|---|---|---|
| 10 | `word-counter` | Word Counter | Text | Words split on whitespace; characters count with and without spaces; sentences split on `.`, `!`, `?`; paragraphs split on blank lines; reading time = words ÷ 200 minutes, rounded up to the nearest minute. |
| 11 | `text-formatter` | Text Formatter | Text, action | Actions: trim, collapse spaces, remove extra blank lines, UPPERCASE, lowercase, sentence case, title case. Each action is deterministic and preserves Unicode text. |
| 12 | `qr-code-generator` | QR Code Generator | Text or URL, size | Generate a QR code on the device; download PNG and SVG. Show the encoded text under the code. Warn the user not to encode passwords or private keys. |

### 6.4 Career (2)

| # | Slug | Name | Inputs | Rules |
|---|---|---|---|---|
| 13 | `cv-builder` | CV Builder | Name, contact details, summary, experience entries, education entries, skills | Build a clean one-column CV on the device; download PDF or print. Escape all user text. No account, no upload and no server save; warn the user to download before leaving the page. |
| 14 | `career-interest-assessment` | Career Interest Assessment | 18 fixed either/or activity choices | Each choice maps to one of six Holland-style types: Realistic, Investigative, Artistic, Social, Enterprising, Conventional. Score = count of chosen statements per type (0–3); show the three highest types and a short description for each. Ties resolve in fixed type order. Results are guidance only and are not saved. |

### 6.5 Technology (3)

| # | Slug | Name | Inputs | Rules |
|---|---|---|---|---|
| 15 | `password-generator` | Password Generator | Length (8–64), character sets, exclude ambiguous characters | Use the browser's cryptographic random generator (`crypto.getRandomValues`). Guarantee at least one character from each selected set. Never transmit, log or store the generated password. Default length 16 with upper, lower, number and symbol sets. |
| 16 | `json-formatter` | JSON Formatter | JSON text, action (format or minify) | Parse with the browser's strict JSON parser; on error show the error message without guessing a fix. Format with 2-space indentation; minify removes non-essential whitespace. Runs on the device. |
| 17 | `colour-palette-generator` | Colour Palette Generator | Base colour (hex or picker) | Convert between hex and HSL; generate tints and shades at fixed lightness steps; show WCAG contrast ratio against white and black for each colour and mark AA for normal text at ≥ 4.5:1. Copy hex values on demand. |

### 6.6 Practical Work (3)

| # | Slug | Name | Inputs | Rules |
|---|---|---|---|---|
| 18 | `paint-calculator` | Paint Calculator | Room perimeter, wall height, number of coats, deductions (doors/windows area), coverage per litre (default 10 m²/L) | Painted area = (perimeter × height − deductions) × coats; deduct 10% or refuse if deductions exceed wall area. Litres = painted area ÷ coverage, rounded up to 0.5 L. Show litres and suggested pack combination (4 L, 10 L, 20 L) using the largest packs first. Estimate only. |
| 19 | `farm-profit-calculator` | Farm Profit Calculator | Farm area (optional), yield (kg), selling price per kg, cost lines (seed, fertiliser, labour, transport, other) | Revenue = yield × price; total cost = sum of cost lines; profit = revenue − total cost; margin = profit ÷ revenue (refuse if revenue = 0). If area > 0, show profit per hectare. Currency NGN; kobo rounded half-up. |
| 20 | `construction-material-estimator` | Construction Material Estimator | Element (concrete mix), length, width, thickness in metres, mix ratio (default 1:2:4) | Wet volume = length × width × thickness. Dry volume = wet volume × 1.54. Cement volume = dry volume × 1 ÷ ratio sum; sand = dry volume × 2 ÷ ratio sum; gravel = dry volume × 4 ÷ ratio sum (for 1:2:4). Cement bags (50 kg) = ceil(cement volume ÷ 0.0347). Sand and gravel shown in m³ rounded up to 0.1 m³. Allow other named ratios from a fixed list (1:2:4, 1:3:5, 1:1.5:3). Estimate only; local practice varies. |

---

## 7. PUBLIC PAGE REQUIREMENTS

| Page | Data | Controls | States |
|---|---|---|---|
| `/tools` | Active tool registry rows with category and icon | Search (debounced), category chips, tool cards | Empty result with clear filters; flag off → 404 |
| `/tools/[slug]` | Registry row plus the matching tool component | Instructions, form inputs, calculate action, reset, result card, copy/download where relevant, related courses/library links | Invalid input inline; no result before input; inactive slug → 404; missing tool component → logged error and 404, never a blank card |

Each tool card shows: tool name, one-line description, category chip. No fake usage counts, ratings or "popular"
labels unless computed from real stored events (none in R5).

---

## 8. BUSINESS RULES

| ID | Rule |
|---|---|
| SN-BR-411 | Tools are free and require no account |
| SN-BR-412 | Tool calculations are deterministic code with documented rules; an AI response is never the calculation engine |
| SN-BR-413 | Tool inputs and results stay on the device and are not sent to the server, logs or analytics |
| SN-BR-414 | Only active tools in an enabled hub are public; inactive tools return 404 |
| SN-BR-415 | Every tool shown as live has passed its unit tests and accessibility check |
| SN-BR-416 | Related courses and resources are shown only from real published rows |
| SN-BR-417 | No tool stores personal data; file outputs are generated locally and never uploaded |
| SN-BR-418 | Staff changes to tool visibility, order and descriptions are audited |
| SN-BR-419 | Tools that estimate money, grades or building materials carry a visible planning-estimate note |
| SN-BR-420 | The hub stays hidden while `feature_tools` is off; seeded tools start inactive and open one by one after verification |

---

## 9. TEST APPROACH

- Pure calculation functions live in `modules/tools/domain` and are unit tested with table-driven cases.
- Required cases per calculation tool: one normal case, one boundary case (zero, minimum or maximum), one invalid
  input case and one rounding case where money is involved.
- Example fixed cases: CGPA of A(3), B(2), C(1) = (15 + 8 + 3) ÷ 6 = 4.33; VAT add on ₦1,000 = ₦1,075.00; loan
  ₦100,000 at 0% for 10 months = ₦10,000.00 per month; concrete 1 m × 1 m × 0.1 m with 1:2:4 gives 0.154 m³ dry
  volume.
- No test asserts invented figures from a live database. UI tests cover signed-out access, keyboard use and
  320 px layout.
- Database tests cover RLS: only staff with `tool.manage` may update `tools.tools`; public reads active rows only.

---

## 10. ACCEPTANCE CRITERIA

1. A signed-out visitor opens `/tools`, filters by category and uses any active tool without an account.
2. Each of the 20 tools matches its documented rules and passes its unit tests.
3. Network inspection shows no tool input, result or file is sent to the server (file tools generate locally).
4. Turning `feature_tools` off hides `/tools` with 404; setting a tool inactive hides that tool with 404 and
   removes it from the sitemap.
5. Related courses appear only when a real published course matches; otherwise the block is hidden.
6. Content Manager can edit descriptions and visibility; a learner or instructor gets 403 on admin tool routes.

---

## 11. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Product Owner | | |
| | Technical Lead | | |

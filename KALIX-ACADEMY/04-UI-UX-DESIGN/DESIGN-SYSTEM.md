# Design System — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-DS-001 |
| Title | Design System |
| Version | 1.0 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Product Owner / Design Lead |
| Classification | Internal — Confidential |
| Date | 15 November 2026 |
| Related | SN-UXDD-001, SN-UIS-001, SN-UJ-001, SN-WF-001 |

---

## 1. DESIGN DIRECTION

SkillNation is **dark-mode-first**. The supplied visual reference establishes a near-black canvas, a warm orange
primary action, a violet accent for emphasis, and four saturated category colours used as large colour blocks.

| Attribute | Direction |
|---|---|
| Mood | Modern, energetic, credible, optimistic |
| Canvas | Deep near-black with subtle surface elevation |
| Accent usage | Orange for action, violet for emphasis, category colours for navigation and taxonomy |
| Type | Geometric humanist sans; very heavy display weights for headlines |
| Shape language | Large rounded containers (24–44 px), pill buttons, soft shadows |
| Density | Spacious on marketing pages, compact in dashboards |
| Motion | Short, purposeful, ≤ 200 ms; respects reduced-motion |

---

## 2. COLOUR SYSTEM

### 2.1 Core palette

| Token | Value | Usage |
|---|---|---|
| `--sn-canvas` | `#080B10` | Page background |
| `--sn-surface` | `#10161D` | Cards, panels |
| `--sn-surface-raised` | `#161D26` | Overlays, floating cards |
| `--sn-surface-sunken` | `#070A0E` | Footer, insets |
| `--sn-border` | `rgba(255,255,255,0.06)` | Hairline borders |
| `--sn-border-strong` | `rgba(255,255,255,0.12)` | Focused or emphasised borders |
| `--sn-text` | `#F4F6FA` | Primary text |
| `--sn-text-muted` | `#9BA6B7` | Secondary text |
| `--sn-text-subtle` | `#6B7688` | Captions, metadata |
| `--sn-text-inverse` | `#0B0F14` | Text on light surfaces |

### 2.2 Brand accents

| Token | Value | Usage |
|---|---|---|
| `--sn-orange-300` | `#F9C15B` | Gradient start, hover glow |
| `--sn-orange-500` | `#EF952F` | Primary action, brand mark dot |
| `--sn-orange-700` | `#E0812A` | Gradient end, pressed state |
| `--sn-violet-400` | `#A48BFF` | Emphasis text, active states |
| `--sn-violet-600` | `#8C74F2` | Charts, secondary data |
| `--sn-pink-400` | `#FF7BAE` | Category: UI/UX Design |
| `--sn-cyan-400` | `#55C9E6` | Category: Digital Marketing |
| `--sn-amber-400` | `#F5A93F` | Category: Web Development |
| `--sn-lilac-400` | `#A78BFA` | Category: Practical Learning |

### 2.3 Semantic palette

| Token | Value | Usage |
|---|---|---|
| `--sn-success` | `#4ADE80` | Completed, paid, approved |
| `--sn-warning` | `#FBBF24` | Pending review, settlement pending |
| `--sn-danger` | `#F87171` | Errors, rejected, failed payouts |
| `--sn-info` | `#60A5FA` | Informational notices |
| `--sn-focus` | `#F9C15B` | Focus ring (2 px + 2 px offset) |

### 2.4 Category gradients

| Category | Gradient |
|---|---|
| UI/UX Design | `linear-gradient(160deg, #FF7BAE, #E94F8C)` |
| Web Development | `linear-gradient(160deg, #F5A93F, #E1812C)` |
| Digital Marketing | `linear-gradient(160deg, #55C9E6, #2FA7C7)` |
| Practical Learning | `linear-gradient(160deg, #A78BFA, #7C63E8)` |

### 2.5 Contrast rules

- Primary text on canvas: contrast ≥ 12:1.
- Muted text on canvas: ≥ 4.5:1.
- Text on category blocks: white at ≥ 14 px bold, with gradient darkened to keep contrast ≥ 4.5:1.
- Never place `--sn-text-subtle` on `--sn-surface-raised` for essential copy.

---

## 3. TYPOGRAPHY

| Token | Size / line height | Weight | Usage |
|---|---|---|---|
| `display-xl` | 64 / 1.04 | 800 | Marketing hero (desktop) |
| `display-lg` | 54 / 1.06 | 800 | Hero (tablet) |
| `display-md` | 42 / 1.08 | 800 | Hero (mobile), section leads |
| `heading-lg` | 30 / 1.2 | 800 | Section titles |
| `heading-md` | 24 / 1.25 | 700 | Card titles, page titles |
| `heading-sm` | 19 / 1.3 | 700 | Subsection titles |
| `body-lg` | 17 / 1.6 | 400 | Intro paragraphs |
| `body-md` | 15 / 1.7 | 400 | Default body |
| `body-sm` | 13 / 1.5 | 400 | Dense UI text |
| `caption` | 11 / 1.4 | 500 | Labels, metadata |
| `overline` | 11 / 1.4 | 600 | Uppercase tracking +0.14em |

**Family:** `Plus Jakarta Sans` for display and body (weights 400, 500, 600, 700, 800), falling back to system
sans. Monospace for certificate references and order numbers.

**Rules:** tracking −0.03em on display sizes; never centre body copy beyond two lines; maximum line length 68
characters; no text below 11 px.

---

## 4. SPACING, RADIUS, ELEVATION

### 4.1 Spacing scale (px)

`4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96, 128`

Layout containers: max width 1180 px, horizontal padding 24 px mobile / 32 px desktop.

### 4.2 Radius

| Token | Value | Usage |
|---|---|---|
| `radius-sm` | 10 px | Inputs, small chips |
| `radius-md` | 16 px | Buttons (non-pill), alerts |
| `radius-lg` | 24 px | Cards |
| `radius-xl` | 32 px | Category blocks, media |
| `radius-2xl` | 44 px | Hero containers |
| `radius-full` | 9999 px | Pills, avatars |

### 4.3 Elevation

| Token | Shadow |
|---|---|
| `elev-1` | `0 1px 2px rgba(0,0,0,0.4)` |
| `elev-2` | `0 12px 24px -16px rgba(0,0,0,0.7)` |
| `elev-3` | `0 24px 48px -24px rgba(0,0,0,0.85)` |
| `elev-orange` | `0 18px 40px -16px rgba(239,149,47,0.55)` |

---

## 5. COMPONENTS

### 5.1 Buttons

| Variant | Appearance | Usage |
|---|---|---|
| Primary | Orange gradient pill, white text, `elev-orange` | Main action per screen |
| Secondary | Transparent, 1 px border `--sn-border-strong`, text `--sn-text` | Alternative action |
| Ghost | Text only, violet on hover | Tertiary, inline navigation |
| Danger | `--sn-danger` background, dark text | Destructive confirmation |
| Icon | Circular, surface raised | Player controls, carousel arrows |

States: default, hover (translateY −1 px, brighten), active (gradient end), focus (focus ring), disabled (40%
opacity, no pointer events), loading (spinner replaces label, keeps width).

Sizes: `sm` 36 px height, `md` 44 px, `lg` 56 px. Minimum touch target 44 × 44 px.

### 5.2 Cards

- **Course card:** thumbnail 16:9 with 32 px top radius, category chip, title (2-line clamp), instructor row,
  price or "Free" pill, rating.
- **Category block:** 3:4 aspect, gradient background, white icon in a translucent tile, title at bottom with a
  36 px hairline divider.
- **Stat card:** number (`heading-md`), label (`caption`, muted), optional icon chip.
- **Floating overlay card:** raised surface, `elev-3`, 20 px padding, 20 px radius.

### 5.3 Navigation

- **Marketing header:** wordmark left, links centre (`Home`, `Categories`, `Courses`, `Blog`), primary pill right.
  Transparent over canvas; no blur until scrolled, then `--sn-surface` with border.
- **Dashboard shell:** fixed sidebar 260 px (desktop), collapsible to icon rail; top bar with search, notifications
  bell, avatar menu.
- **Mobile:** bottom tab bar for learner (Home, My Learning, Explore, Profile); drawer for instructor and admin.

### 5.4 Forms

| Element | Spec |
|---|---|
| Input | 44 px height, `radius-sm`, surface background, 1 px border, 12 px/16 px padding |
| Label | `body-sm` weight 600, 8 px above input, never placeholder-only |
| Helper | `caption` muted, 6 px below |
| Error | `caption` in `--sn-danger`, plus 1 px danger border and icon |
| Checkbox / radio | 18 px, orange accent when checked |
| Select | Native on mobile, custom listbox on desktop |
| Textarea | Minimum 3 rows, resizable vertically |
| File upload | Drop zone with 2 px dashed border, progress bar during upload |

### 5.5 Feedback

| Component | Spec |
|---|---|
| Toast | Bottom-right desktop, top mobile; 4 s auto-dismiss; never sole channel for critical errors |
| Inline alert | Full-width in content column; semantic colour left border |
| Empty state | Icon, one-line explanation, single action button |
| Skeleton | Surface-raised blocks with subtle shimmer, matching final layout |
| Progress bar | 6 px track, orange gradient fill, rounded |
| Modal | Max 560 px, `radius-lg`, surface, backdrop `rgba(0,0,0,0.7)` |
| Tooltip | `body-sm`, raised surface, 8 px radius, 200 ms delay |

### 5.6 Course player

- 16:9 video area on canvas, no border radius on full-bleed mode.
- Left curriculum drawer (320 px) listing chapters and lessons with completion ticks.
- Sticky bottom control bar: play/pause, seek, time, volume, playback speed (0.75–2×), fullscreen.
- Right meta panel: lesson notes, resources, next lesson button.
- Mobile: video pinned top, curriculum as a sheet, next/previous as large thumb targets.

### 5.7 Tables (admin)

- Sticky header, 48 px rows, zebra-free with hairline dividers.
- Column types: text, money (right-aligned), status pill, relative time, action menu.
- Bulk selection with a persistent action bar.
- Pagination via "Load more" (cursor pagination per SN-ADR-020).

### 5.8 Status pills

| State | Colour |
|---|---|
| Published / Paid / Approved / Available | Success |
| In review / Pending / Requested | Warning |
| Draft / Unpublished | Muted |
| Rejected / Failed / Revoked / Reversed | Danger |
| Archived / Expired | Subtle with strikethrough label |

---

## 6. ICONOGRAPHY

- Outline style, 1.7 px stroke, 24 px grid, rounded caps.
- Category icons: pen (UI/UX), code brackets (Web Development), megaphone (Digital Marketing), grid/learning
  (Practical Learning).
- Icons never carry meaning alone; pair with text or an accessible label.

---

## 7. MOTION

| Interaction | Duration | Easing |
|---|---|---|
| Button hover | 150 ms | ease-out |
| Card hover lift | 200 ms | cubic-bezier(0.2, 0.7, 0.3, 1) |
| Modal open | 180 ms | ease-out |
| Toast enter | 160 ms | ease-out |
| Page transition | 200 ms fade | ease-in-out |
| Skeleton shimmer | 1.4 s loop | linear |

`prefers-reduced-motion: reduce` disables transforms and shimmer; only opacity changes remain.

---

## 8. ACCESSIBILITY STANDARDS

1. WCAG 2.1 AA minimum on all core flows.
2. Visible focus ring on every interactive element.
3. Full keyboard operation: catalogue filters, player controls, modals, forms.
4. Semantic landmarks and heading order.
5. Form errors announced with `aria-live` and linked to inputs.
6. Video player controls labelled; captions supported where content supplies them.
7. Colour is never the only indicator of state; pairs with text or icon.
8. Minimum contrast 4.5:1 for body, 3:1 for large text and UI boundaries.

---

## 9. RESPONSIVE BREAKPOINTS

| Name | Width | Layout behaviour |
|---|---|---|
| `xs` | < 480 | Single column, stacked cards, bottom tabs |
| `sm` | 480–767 | Two-column card grid |
| `md` | 768–1023 | Sidebar collapses to rail; 2–3 column grid |
| `lg` | 1024–1279 | Standard desktop layout; 3-column grid |
| `xl` | ≥ 1280 | Wide layout; 4-column grid; hero split 55/45 |

Performance budgets: hero LCP ≤ 2.5 s on a mid-range Android over 3G-fast; total JS for marketing pages ≤ 180 KB
gzipped; lesson page initial JS ≤ 250 KB gzipped.

---

## 10. TOKENS DELIVERY

- Tokens live in one source file exposed as CSS custom properties and consumed by utility classes.
- Naming: `--sn-{category}-{role}` (for example `--sn-orange-500`, `--sn-surface-raised`).
- No hard-coded hex values in components; only tokens.
- Dark theme is default; a light theme is out of scope for R1 and would require a full token pass.

---

## 11. COMPONENT INVENTORY (BUILD ORDER)

1. Button, Icon, Pill, Divider
2. Input, Textarea, Select, Checkbox, Radio
3. Card (course, category, stat), Avatar, Rating
4. Header (marketing), Sidebar shell, Bottom tabs
5. Toast, Alert, Modal, Tooltip, Skeleton, EmptyState
6. Curriculum list, Progress bar, Lesson item
7. Table, Filter bar, Pagination
8. Video player wrapper
9. Certificate viewer, Receipt view

Each component ships with: default/hover/focus/disabled states, mobile behaviour, RTL-safe spacing (for future
localisation) and an accessibility note.

---

## 12. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Product Owner | | |
| | Technical Lead | | |

# Community — Functional Specification

| Field | Value |
|---|---|
| Document ID | SN-FS-COM-001 |
| Title | Community (Moderated Interest Groups) |
| Module | SN-MOD-027 |
| Version | 1.0 |
| Status | Draft — Awaiting Product Owner Approval |
| Owner | Product Owner |
| Classification | Internal — Confidential |
| Date | 23 December 2026 |
| Release | R8 (P17) |
| Related | SN-CR-011, SN-DEC-021, SN-DEC-032, SN-FS-OPP-001, SN-LEG-006, SN-SEC-003, SN-DBD-001, SN-API-001, SN-UIS-001 |

---

## 1. PURPOSE AND SCOPE

SkillNation Community is a set of **moderated interest groups** where signed-in learners can help each other
with study, career and creative work. It is not an open social network.

In scope for R8 (SN-MOD-027):

- Staff-managed interest groups with a title, purpose category, description, rules and a state (draft, published,
  archived).
- Text posts and comments inside a published group, a single "helpful" reaction, a follow toggle for groups,
  and a report flow for every post and comment.
- A moderation queue and moderation actions for the `community_moderator` and Administrator roles.
- One-time acceptance of the Community Guidelines (SN-LEG-006) before a first post or comment.
- Notifications for replies, moderation decisions and appeal outcomes.

Out of scope for R8:

- No open global feed, no site-wide "all posts" list, no recommendation algorithm, no trending or ranking by
  engagement (SN-DEC-021).
- No public or private direct messaging between accounts.
- No user-created groups in R8: groups are created, published and archived by staff. A request for a new group
  goes through the Contact page.
- No image, file or video uploads in posts or comments in R8; posts and comments are plain text only.
- No public portfolio or profile sharing (owned by P18, SN-MOD-029).
- No paid promotion, advertising placement or sponsorship inside groups in R8.
- No following of other people, no badges, points or leaderboards in R8.

The feature sits behind the `feature_community` setting (off by default). While the flag is off, every
Community page and API answers 404.

---

## 2. ROLES AND ACCESS

| Actor | Read published groups and posts | Join, follow, post, comment, react, report | Moderate |
|---|---|---|---|
| Signed-out visitor | Yes | No; actions show a sign-in prompt | No |
| Signed-in learner, 18 or over, active, email verified | Yes | Yes, after accepting the current guidelines version | No; can report only |
| Signed-in learner under 18 | Yes | **No (read-only)** — the composer is hidden and the server refuses the write | No; can report only |
| Unverified or suspended account | Published groups only where policy allows; no writes | No | No |
| `community_moderator` | Yes | As a learner, with a visible staff label | Yes: queue, hide, remove, restore, warn, mute |
| Administrator / Super Administrator | Yes | Yes | Yes, plus group management and guideline publishing |
| Other staff roles | As a learner | As a learner | No |

Rules:

1. **Age:** only accounts aged 18 or over may post, comment, react, follow or join. Age comes from the existing
   audited record in `ai.account_age` (SN-DEC-040); there is no second age intake form. Under-18 accounts stay
   read-only in R8, consistent with the child-safety position in SN-SIP-001 C10 and SN-RSK-036.
2. **Roles:** `community_moderator` is a staff role assignment (SN-DEC-032). It grants community moderation only.
   It has no finance, settings, user-role, course, Library, blog, tool or Studio write rights (SN-SEC-003 §4.4).
3. **Staff labels:** a moderation action taken by a staff account is visible as a staff action in the audit log;
   moderator accounts carry a "Moderator" label next to their name on posts and comments.

---

## 3. GROUPS

| Aspect | Rule |
|---|---|
| Creation | Staff only, through `/admin/community` with an audited function. An Administrator or a Content Manager creates and edits groups; only an Administrator publishes or archives them |
| Fields | Title (3–80 chars), slug (unique), purpose category, short description (≤ 300 chars), longer purpose text (Markdown-lite subset: headings, bold, italic, lists, links), rules note (optional; the global guidelines always apply), state |
| Purpose categories | Seed set: Study Groups, Career and Jobs, Design and Creative, Technology and Coding, Business and Entrepreneurship, Writing and Languages. Administrators can add, rename or archive categories |
| States | `draft` (staff only) → `published` (public) → `archived` (read-only: content hidden from public lists and new posts refused; staff can still read for audit) |
| Public list | `/communities` lists published groups only, with real member and post counts. No fake groups or counters |
| Visibility | Every published group can be read by anyone; posting needs an 18+ signed-in account |

No group is created automatically. A group exists only when staff publish it. A group with no posts shows an
honest empty state ("No posts yet. Be the first to start a discussion.").

---

## 4. POSTS, COMMENTS, REACTIONS AND FOLLOWS

### 4.1 Posts

- A post belongs to exactly one published group and one author.
- Body: plain text, 10–5,000 characters. Markdown-lite is limited to line breaks, bold, italic and lists; raw HTML
  is never rendered. Links are shown as plain text in R8 (no clickable links, no link previews, no embeds).
- Title: optional, 3–120 characters. Without a title the first line is shown as the heading.
- No uploads or attachments in R8.
- A post can be edited by its author within 30 minutes of posting (the "edited" mark shows on the post); after
  that it stays read-only unless removed.
- Authors can delete their own post at any time (soft delete: removed from public view, content retained for
  moderation audit and appeals under §8).
- A new post with the same body by the same author inside 10 minutes is refused as a duplicate.
- Posts are never promoted outside their group. There is no site-wide feed.

### 4.2 Comments

- Comments belong to one post; body 1–2,000 characters, plain text with the same Markdown-lite subset.
- One level of replies: a comment may reference one parent comment on the same post. Replies nest visually one
  level deep; deeper replies attach to the top-level comment.
- No comments on hidden, removed or archived-group posts.
- Authors can delete their own comment at any time (soft delete, same retention as posts).
- A reply to a post or comment sends one in-app notification to the author (and to the parent comment author, if
  different). No email for replies in R8.

### 4.3 Reactions

- One reaction type: **Helpful**. One account can mark a post or a comment Helpful once; the action toggles.
- Counts are real and never seeded. Authors cannot mark their own content Helpful.
- No dislike, downvote or negative reaction type in R8.

### 4.4 Following groups

- A signed-in 18+ account can follow a published group; the action toggles.
- Following adds a real count on the group page and sends one in-app notification when a new post is published in
  that group (not for every comment). No email digest in R8.
- No following of people in R8.

---

## 5. GUIDELINES ACCEPTANCE AND CONTENT RULES

1. The Community Guidelines and Moderation Policy (SN-LEG-006) is shown linked at `/communities`, in the
   composer and on every group header.
2. Before an account's first post, comment or reaction, the server records acceptance of the current guidelines
   version (`community.guideline_acceptances`: account, version, timestamp). A new version requires a new
   acceptance before the next write.
3. Prohibited content follows SN-LEG-006 §3: harassment, hate, threats, sexual content, sexual content
   involving minors, spam, scams, fraud, illegal goods, personal data of other people, impersonation, copyright
   infringement and content that breaks Nigerian law.
4. Moderation is human first. An optional staff-managed keyword list can refuse a post before it is stored and
   show a plain "This text cannot be posted" message; matches are not shown to the author as a list.
5. Posts and comments cannot mention other accounts by @handle to notify them in R8 (no mention notifications).

---

## 6. REPORTING

1. Any signed-in account, including an under-18 account, can report a post or comment.
2. Report categories: spam, scam or fraud, harassment or bullying, hate speech, sexual content, violence or
   threats, misinformation, personal data exposed, copyright, other. An optional detail field is capped at 500
   characters.
3. One open report per account per item; a second report by the same account updates the existing report.
4. A report creates a row in the moderation queue with the item snapshot (author, group, body at report time) and
   a state of `open`.
5. Auto-hide threshold: when **three different accounts** report the same item, the item is hidden immediately
   (`hidden_pending_review`) and the queue entry is marked urgent. The author is told that the item is hidden
   pending review. A moderator restores or removes it.
6. Details of the reporter are not shown to the reported author. Reporter identity is visible only to moderators
   and Administrators and is used only for moderation.
7. Knowingly false or repeated abusive reports can be dismissed and the reporting account's community access
   restricted (mute or suspend) after review.

---

## 7. MODERATION AND ENFORCEMENT

### 7.1 Moderation queue and actions

`community_moderator`, Administrator and Super Administrator roles can open `/admin/community` and see the queue
of open reports, newest urgent first, with filters by state, group and category. Available actions:

| Action | Effect | Reason required |
|---|---|---|
| Hide | Item hidden from everyone except its author ("hidden pending review"); author notified | Yes (category + note) |
| Remove | Item removed from public view; author notified with reason; appeal link shown | Yes (category + note) |
| Restore | Item returns to public view; report resolved as `dismissed` | Yes (note) |
| Warn author | In-app warning notice for the author; no content change | Yes |
| Mute author in Community | Account cannot post, comment or react for a chosen period (24 hours, 7 days or 30 days). Reading stays open | Yes |
| Ban author from Community | Community write access removed until an Administrator restores it; account and course access unchanged | Yes; Administrator or second reviewer confirmation |
| Resolve report | Closes the report with an outcome (`actioned` or `dismissed`) and notifies the reporter of the outcome (no details of the action against the author) | Yes |

Rules:

- Only `community_moderator`, Administrator and Super Administrator can act on reports. Finance, Content
  Manager, Support Agent and the generic `moderator` role have no Community write access.
- Removing content or restricting an account requires a reason category from the SN-LEG-006 list plus a short
  internal note (≤ 500 chars).
- Every action writes an immutable `community.moderation_actions` row and an `admin.audit_log` row (actor, item,
  action, reason, previous state, new state, timestamp). Audit rows are visible to Administrators and the actor.
- A moderator cannot act on their own post or comment, and a report they filed is routed to another moderator or
  an Administrator.
- Content removal is reversible for 90 days by a moderator or Administrator.

### 7.2 Notifications

| Event | Recipient | Channel |
|---|---|---|
| Reply to your post or comment | Author | In-app |
| New post in a group you follow | Followers | In-app |
| Your item was hidden or removed | Author, with reason and appeal path | In-app |
| You were warned, muted or banned in Community | Account, with reason and end date | In-app |
| Your report was resolved | Reporter, outcome only | In-app |
| Appeal outcome | Appellant | In-app |

Moderators can opt out of moderator notifications; learner reply and decision notifications are on by default
and follow the existing notification preferences.

### 7.3 Appeals

An author can appeal a removal or a Community restriction once inside 14 days through the Contact page (or the
appeal control on the notice). The appeal goes to an Administrator who was not the original decision maker.
The original decision stays in force until the appeal is decided. The outcome is recorded in the audit log and
notified in-app.

---

## 8. DATA, RETENTION AND PRIVACY

| Data | Retention |
|---|---|
| Published posts and comments | Kept while the group is published or archived; author deletion soft-deletes immediately |
| Soft-deleted or removed content | Public view removed at once; row kept 90 days for appeals and audit, then purged |
| Reports and moderation actions | 24 months from the report or action, then anonymised or purged; financial and legal-hold exceptions apply |
| Guideline acceptance record | Kept while the account is active and 12 months after deletion, as evidence of consent |
| Mute and ban records | Kept 24 months after the end date or removal |
| Rate-limit counters | Short-lived (minutes to hours) |

- Public profile data shown with a post is limited to display name, avatar and "Moderator" staff label. No email
  address, age date, enrolment list or purchase data is shown.
- Reports and moderation notes are staff-only; support cannot read them except through an audited diagnostic.
- Account deletion removes the name and avatar from public view and anonymises posts as "Deleted account"
  unless removal is required earlier by §8 or SN-LEG-006.
- Data-subject requests (access, correction, erasure) follow the Privacy Policy process.

---

## 9. RATE LIMITS AND ABUSE CONTROLS

| Action | Limit (per account) | Response when exceeded |
|---|---|---|
| New post | 5 per 10 minutes; 20 per UTC day | 429 with `Retry-After` |
| Comment | 15 per 10 minutes; 60 per UTC day | 429 with `Retry-After` |
| Reaction | 60 per 10 minutes | 429 with `Retry-After` |
| Follow toggle | 60 per 10 minutes | 429 with `Retry-After` |
| Report | 20 per UTC day | 429 with `Retry-After` |
| Guideline acceptance | 10 per hour | 429 with `Retry-After` |

- Limits are enforced server-side in the database functions and repeated at the API edge; the client never holds
  the limit decision.
- Muted or banned accounts receive 403 `community_restricted` with the end date where one exists.
- Under-18 accounts receive 403 `community_adults_only` on every write.
- Duplicate posts and duplicate reports are refused without leaking whether another account reported the item.

---

## 10. SCREENS AND API SUMMARY

| Surface | Route | Notes |
|---|---|---|
| Groups list | `/communities` | Published groups by purpose category; honest empty state; no global post feed |
| Group page | `/communities/[slug]` | Group purpose, rules, posts newest first, composer for eligible members, Follow toggle, report control on each item |
| Post page | `/communities/[slug]/posts/[postId]` | Post, comments with one-level replies, Helpful reaction, report control |
| Guidelines | `/community-guidelines` (CMS page, linked from SN-LEG-006) | Public plain-language guidelines and moderation summary |
| Admin console | `/admin/community` | Groups, categories, reports queue, actions, mute/ban list, guideline versions; Administrator-only for group and guideline changes; moderators see the queue and actions |
| Report dialog | Global on post and comment | Category list, optional detail, confirmation; works for signed-in accounts of any age |

Accessibility and responsive rules: keyboard-operable controls, labelled report and reaction buttons with
counts, status announced with `role="status"`, no horizontal scroll from 320 px, contrast per SN-DS-001.

---

## 11. REQUIREMENTS

| ID | Requirement | Release | Verify |
|---|---|---|---|
| SN-FR-330 | The system shall gate all Community routes and APIs with `feature_community` (off by default) and return 404 while it is off | R8 | T |
| SN-FR-331 | The system shall let anyone read published groups, posts and comments without an account, and shall require sign-in for every write | R8 | T |
| SN-FR-332 | The system shall allow only active, email-verified accounts aged 18 or over to post, comment, react, follow or report; under-18 accounts are read-only and receive a plain refusal | R8 | T |
| SN-FR-333 | The system shall limit all content to moderated interest groups; it shall provide no global post feed, cross-group listing, algorithmic ranking or trending list | R8 | T |
| SN-FR-334 | The system shall let Administrator and Content Manager roles create and edit groups and purpose categories, and only Administrator roles publish or archive groups, with every change audited | R8 | T |
| SN-FR-335 | The system shall accept text-only posts (10–5,000 characters, optional title 3–120) in a published group, allow author edit for 30 minutes and soft delete at any time, and refuse raw HTML and uploads | R8 | T |
| SN-FR-336 | The system shall accept text-only comments (1–2,000 characters) with at most one level of reply and soft delete by the author | R8 | T |
| SN-FR-337 | The system shall provide one Helpful reaction per account per post or comment as a toggle, with real counts and no self-reaction | R8 | T |
| SN-FR-338 | The system shall let signed-in 18+ accounts follow a published group and notify followers in-app on a new post | R8 | T |
| SN-FR-339 | The system shall record one-time acceptance of the current Community Guidelines version before the first write and require acceptance again after a version change | R8 | T |
| SN-FR-340 | The system shall let any signed-in account report a post or comment with a category and optional detail, keep one open report per account per item, and hide an item automatically after reports from three different accounts pending review | R8 | T |
| SN-FR-341 | The system shall provide a moderation queue and audited actions (hide, remove, restore, warn, mute, ban, resolve) for `community_moderator`, Administrator and Super Administrator roles, with a required reason and no self-moderation | R8 | T |
| SN-FR-342 | The system shall send in-app notifications for replies, followed-group posts, moderation decisions, report outcomes and appeal outcomes, and shall not expose reporter identity to authors | R8 | T |
| SN-FR-343 | The system shall let an author appeal a removal or Community restriction once within 14 days to an Administrator who was not the original decision maker, with the decision recorded and notified | R8 | T |
| SN-FR-344 | The system shall enforce server-side rate limits and duplicate checks for posts, comments, reactions, follows, reports and guideline acceptance, returning 429 with `Retry-After` | R8 | T |
| SN-FR-345 | The system shall support the `community_moderator` role with Community moderation rights only, denying finance, settings, user-role, course, Library, blog, tool and Studio writes | R8 | T |
| SN-FR-346 | The system shall enforce forced RLS on every `community.*` table with closed direct writes and guarded owner and staff functions | R8 | T |
| SN-FR-347 | The system shall apply the retention rules in §8, purge removed content after 90 days, keep reports and actions 24 months, and anonymise posts on account deletion | R8 | T |
| SN-FR-348 | The system shall audit every staff group, category, guideline and moderation change, and provide an Administrator-only overview with real counts | R8 | T |
| SN-FR-349 | The system shall never let Community write an entitlement, grade, certificate, account status, role assignment, credit balance or course record; Community pages shall be keyboard operable, labelled and free of horizontal scroll from 320 px | R8 | T |

---

## 12. ACCEPTANCE CRITERIA

1. A signed-out visitor can read a published group and its posts, and sees a sign-in prompt on any write control.
2. A signed-in 18+ learner accepts the guidelines once, posts in a published group, comments and receives a reply
   notification; another account reports the post and a `community_moderator` sees it in `/admin/community`.
3. Three different accounts report a post; the post is hidden pending review and the author sees a plain notice.
4. A moderator removes a post with a reason; the author is notified with the reason and an appeal route; the
   audit log holds the actor, item, reason and state change.
5. An under-18 account can read groups but every write returns `community_adults_only` and no composer appears.
6. No page or API returns a global feed of posts from all groups; all queries are scoped to one group.
7. A muted account cannot post or comment until the mute ends and can still read.
8. RLS and function tests show another account cannot read staff reports, moderation notes or draft groups, and
   cannot write any `community.*` table directly.
9. The system works with keyboard only and from 320 px with no horizontal scroll.

---

## 13. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Product Owner | | |
| | Technical Lead | | |

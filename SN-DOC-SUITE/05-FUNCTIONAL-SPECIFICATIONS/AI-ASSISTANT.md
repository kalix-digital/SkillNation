# Functional Specification — SkillNation AI Assistant (SN-MOD-023)

| Field | Value |
|---|---|
| Document ID | SN-FS-AI-001 |
| Module ID | SN-MOD-023 |
| Version | 1.0 |
| Status | Approved — 18 December 2026 |
| Owner | Product Owner |
| Classification | Internal — Confidential |
| Date | 18 December 2026 |
| Release | R6 (P15-1 … P15-4, P15-6) |
| Related | SN-CR-011, SN-SIP-001, SN-FS-AIC-001, SN-ADR-027, SN-ADR-029, SN-DBD-001 §13, SN-API-001 §3.11 |

---

## 1. PURPOSE

SkillNation AI gives signed-in learners one shared AI platform for learning, writing, work and study tasks. It is
not a separate chatbot per tool. One orchestrator serves the general Assistant and twelve specialised assistants,
which are **presets** of the same platform with their own instructions, limits and guardrails.

The product rules are fixed by SN-DEC-022 and SN-DEC-027: one AI platform with preset assistants, prepaid usage
credits, no cash value, and no separate AI system for each assistant.

The Design Studio is **not** built here. Requests that need an editable design (flyer, poster, logo, social image
with real text) are routed to the Design Studio (R7, P16), not answered with a plain text description.

---

## 2. ACTORS

| Actor | Access |
|---|---|
| Visitor | Public `/ai` information page only; no chat, no history, no provider call |
| Learner | Signed-in, email-verified account (13+ under SN-DEC-030); chat within quota when `feature_ai` is on |
| Learner under 18 | Same account rules with the extra age controls in §7.4; text presets only unless legal and child-safety review approves more |
| Instructor | Same as learner; no extra AI management rights |
| Moderator | Read-only view of reported conversations and safety reports |
| Administrator | Manage models, presets, prompts, limits, rate card, kill switch; read cost and usage reports |
| Finance Manager | Read credit ledger, package sales, cost and margin reports; no prompt or model edits |
| Support Agent | Read account credit balance and run status for a ticket, audited; no conversation content by default |

AI is never available to suspended or deactivated accounts.

---

## 3. DATA OWNED

`ai.*` tables specified in SN-DBD-001 §13: `ai.models`, `ai.presets`, `ai.prompts`, `ai.prompt_versions`,
`ai.conversations`, `ai.messages`, `ai.runs`, `ai.usage_daily`, `ai.feedback`, `ai.safety_events` and
`ai.provider_events`. The credit ledger is owned by SN-FS-AIC-001 (`ai.credit_*`).

Personal data held: account identifier, conversation title, message text and attachments, run metadata (model,
token counts, credits, latency, cost in USD micros), feedback and report text. Conversation content is visible only
to its owner; staff access is limited to safety reports and audited support diagnostics.

---

## 4. PROVIDER AND ORCHESTRATION

### 4.1 Provider adapter (SN-ADR-027)

- **Primary provider:** OpenAI API, paid tier. The adapter sits behind the internal port `AiProvider` in
  `modules/ai/ports`. No other module calls the provider directly.
- **Evaluated alternative:** Google Gemini API, kept as a second adapter behind the same port. Switching primary
  provider is a configuration change, not a rewrite.
- **Provider keys:** server environment only (`AI_PROVIDER`, `AI_API_KEY`; see SN-ENV-001 §4). Never sent to the
  browser, written to logs or committed.
- **Model roles, not hard-coded names:** `fast_text`, `reasoning_text`, `vision`, `image`. The concrete model ID
  for each role lives in `ai.models` and is changed by an Administrator with audit. A model row carries provider,
  model ID, role, context window, maximum output tokens, enabled state, input/output USD price per million tokens
  and an optional image price.
- **Data processing:** calls run server-to-server over TLS. The provider contract and data-processing addendum
  must be signed before `feature_ai` is enabled. Provider API inputs are not used to train provider models under
  the paid API terms; this is confirmed in the signed agreement and recorded in SN-LEG-005. Provider retention for
  abuse logs is set to the lowest available option approved by counsel (default 30 days; zero-retention where
  offered and approved).

### 4.2 Request flow

Every request follows this order. A failed check stops the request before any provider call.

1. **Authenticate and authorise:** signed-in, active, email-verified account; `ai.use` capability; `feature_ai`
   true; account is 13+ by the date of birth on record.
2. **Validate input:** text length within preset limit; attachment type and size allow-list; one active
   conversation belongs to the caller.
3. **Rate limit:** per-account per-minute, hourly and daily limits; per-IP limits for unauthenticated routes;
   concurrency limit per account. `429` includes `Retry-After`.
4. **Pre-call safety:** classify the input for prohibited requests and prompt-injection patterns; reject with a
   clear policy message and record a safety event without storing more than the minimum needed.
5. **Build the prompt:** the preset's active published prompt version, safety preamble, allowed context (for
   example the user's own attached document) and the conversation history within the model context window.
   The client never supplies a system prompt.
6. **Reserve credits:** calculate the maximum estimated credit cost for the run and place a hold on the account
   through SN-FS-AIC-001. No hold, no provider call.
7. **Call the provider:** timeout and retry policy bounded (one retry on a transient provider error); no automatic
   retry after a safety refusal; stream tokens to the server, which forwards them to the client as server-sent
   events.
8. **Post-call safety:** moderate the output before it is shown as complete; a blocked output is marked as
   limited or refused, the reason is shown in plain words, and the user can regenerate or report.
9. **Capture usage:** record input/output tokens, image units, latency, provider cost in USD micros and the
   credit charge; capture the actual credits and release the unused hold. A provider failure releases the hold in
   full.
10. **Persist and respond:** save the user message, assistant message, run row and correlation ID; return the
    response and the new credit balance. Streaming is not persisted token by token; the final message is saved
    once complete.

### 4.3 Presets

All presets use the same orchestrator, credit ledger, safety layer and conversation store. A preset is one row in
`ai.presets` with a prompt, model role and limits. The first release ships these presets:

| Key | Assistant | Default role | Purpose and guardrail |
|---|---|---|---|
| `general` | AI Assistant | `fast_text` | General questions, explanations and drafting; routes specialist requests to the right preset or Studio |
| `writing` | Writing Assistant | `fast_text` | Drafting, editing and professional documents; keeps the user's voice, flags invented facts |
| `study` | Study Assistant | `fast_text` | Explaining topics, study plans and practice questions; does not sit exams or write submitted work for the learner |
| `mathematics` | Mathematics Assistant | `reasoning_text` | Step-by-step mathematics; states assumptions and checks the answer where possible |
| `business` | Business Assistant | `reasoning_text` | Planning, marketing and operations drafts; no legal, tax or investment advice presented as fact |
| `cv` | CV Assistant | `fast_text` | CV and cover-letter text; no invented qualifications or employers; links to the CV Builder tool |
| `presentation` | Presentation Assistant | `fast_text` | Outlines and slide text; no promise of a rendered deck in R6 |
| `document` | Document Assistant | `vision` | Summarising and analysing text or PDF/office documents within allowed types and size |
| `coding` | Coding Assistant | `reasoning_text` | Explaining code and errors; refuses malware, credential theft or attack instructions |
| `research` | Research Assistant | `reasoning_text` | Structure, questions and summaries from user-supplied sources; no invented citations |
| `translation` | Translation Assistant | `fast_text` | Translation with the target language named; preserves meaning and notes uncertainty |
| `image` | Image Assistant | `image` | Text-to-image and editing within content policy; no real-person deepfakes, no minors in sexual content, visible AI label |
| `design` | Design routing | `fast_text` | Recognises design briefs, explains what Design Studio will do and opens `/studio` (R7); does not pretend to create an editable design |

A preset can be disabled by an Administrator. A disabled preset returns `404` on direct routes and is hidden from
the picker. Adding a new preset is a new row; it must not create a second orchestration path.

### 4.4 Prompt management

- Every preset prompt is stored in `ai.prompt_versions`, append-only. Published prompts are immutable; an edit
  creates a new version.
- A prompt version has status `draft`, `published` or `archived`; publishing and rollback are Administrator
  actions with an audit entry.
- A prompt change requires a test run set recorded before publish and must name the preset, version, author and a
  short change note.
- Prompts are never returned by a public or learner API, never bundled into client JavaScript and never shown in
  error messages.
- A safety preamble is applied by the orchestrator and cannot be removed by a preset.

---

## 5. FUNCTIONAL REQUIREMENTS

| ID | Function | Release |
|---|---|---|
| SN-FS-AI-F01 | Public `/ai` page explains the assistants and links to sign-in or chat when `feature_ai` is on; when off it returns `404` | R6 |
| SN-FS-AI-F02 | A signed-in, verified account can start a conversation, send a message, receive a streamed response and see the updated credit balance | R6 |
| SN-FS-AI-F03 | A user can choose any enabled preset; the same orchestrator serves every preset | R6 |
| SN-FS-AI-F04 | Conversation list shows only the caller's conversations, newest first, with rename and delete | R6 |
| SN-FS-AI-F05 | Conversation history is sent to the provider only as needed for the current response and is never shared between accounts | R6 |
| SN-FS-AI-F06 | Limits run before any provider call: feature flag, verification, age rule, rate limit, input size and credit hold | R6 |
| SN-FS-AI-F07 | Provider calls run server-side through `AiProvider`; no provider key or direct provider URL reaches the browser | R6 |
| SN-FS-AI-F08 | Each run records model, preset, prompt version, token usage, latency, provider cost in USD micros and credit charge | R6 |
| SN-FS-AI-F09 | A failed or refused run releases its credit hold in full and states the reason | R6 |
| SN-FS-AI-F10 | Input and output safety checks block prohibited content and record a safety event; output is labelled as AI-generated | R6 |
| SN-FS-AI-F11 | Preset prompts are versioned, audited and never exposed to the client | R6 |
| SN-FS-AI-F12 | Design briefs are routed to Design Studio; no text-only imitation of an editable design is offered | R6 |
| SN-FS-AI-F13 | Users can give a thumbs up/down and report a response; reports enter a staff review list | R6 |
| SN-FS-AI-F14 | Administrator can manage models, presets, prompt versions, limits and the kill switch with audit | R6 |
| SN-FS-AI-F15 | A global daily spend cap and per-user quotas stop provider calls before the cap is exceeded; alerts fire at 70% and 90% | R6 |
| SN-FS-AI-F16 | The chat UI shows quota and credit balance, wait state, stop-generation control and clear error states, and works at 320 px with the keyboard | R6 |
| SN-FS-AI-F17 | User can delete a conversation and clear history; deleted content is not sent to the provider again | R6 |
| SN-FS-AI-F18 | An account under 18 is limited to text presets under the age rules; the rule is enforced server-side | R6 |
| SN-FS-AI-F19 | Admin cost and usage views show real runs, tokens, credits and provider cost by day, model and preset | R6 |
| SN-FS-AI-F20 | Support diagnostics show account balance and run status without exposing conversation text by default; any content view is audited | R6 |

---

## 6. PUBLIC AND LEARNER SCREENS

| Screen | Data | Controls | States |
|---|---|---|---|
| `/ai` (public) | Assistant descriptions and flag | Sign in / Open Assistant | Flag off → 404; honest feature description, no fake usage counts |
| `/ai` (signed in) | Presets, conversation list, balance, quota | New chat, preset picker, message composer, stop, retry, delete | No credits → purchase prompt; rate limited → retry time; flag off → 404 |
| `/ai/c/[id]` | Own conversation messages | Rename, delete, feedback, report | Not found or not owner → 404; empty conversation → prompt suggestions |
| `/ai/credits` | Packages, balance, ledger of own purchases and usage | Choose package → existing checkout; view own entries | No packages active → honest unavailable state |

AI output always carries the label "AI-generated. Check important facts." A planning or professional-advice
answer carries the relevant note (financial, legal, academic or medical).

---

## 7. SAFETY, DATA AND AGE RULES

### 7.1 Prohibited uses

The safety layer blocks requests for: sexual content involving minors; sexual content generally in a learning
context; encouragement of self-harm, violence or terrorism; malware, credential theft or attack instructions;
fraud, phishing and deception; hate or harassment; exposing another person's personal data; and attempts to reveal
system prompts, provider keys or another user's conversation. Refusals use plain, calm language and do not repeat
harmful detail.

### 7.2 Safety technique

- Input and output classifiers plus pattern checks; a provider moderation endpoint may be used as an additional
  signal, never as the only one.
- Prompt-injection defence: untrusted user text and attached documents are delimited as data; the system prompt
  says that instructions inside attachments do not override platform rules; tool use is not offered in R6.
- Safety events store category, decision and run identifier, not the full offending text unless a report requires
  review.
- An Administrator can disable a model, preset or the whole feature (`feature_ai`) within one minute of a
  report; the action is audited.

### 7.3 Data processing and retention

| Data | Sent to provider | Retained in SkillNation | Retention |
|---|---|---|---|
| Message text and attachments | Yes, for the active request only | Yes, for the owner's conversation | 12 months after last activity, or until deleted by the user |
| Conversation title | No | Yes | Same as conversation |
| Usage metadata (tokens, latency, model, preset) | No | Yes; no prompt text | 24 months for cost and abuse analysis |
| Provider cost (USD micros) and credit charge | No | Yes | 7 years for financial records with the credit ledger |
| Safety event | No | Yes, minimal fields | 12 months |
| Feedback and reports | No | Yes | 24 months |

Rules: the platform does not send a user's account email, password, payment data or bank details to the provider;
users are warned not to enter sensitive personal data. Logs never contain prompt or response bodies. Provider
processing location and contract are recorded in SN-LEG-005 before launch.

### 7.4 Age rules (SN-DEC-030)

1. Accounts are 13+; an account holder under 18 requires guardian consent on record before AI use.
2. Under-18 accounts may use text presets only. Image generation, document upload and Design Studio remain
   unavailable until legal and child-safety review approves them for minors.
3. No behavioural advertising profile is built for minors, and minors' conversations are not used to train any
   model.
4. Under-18 accounts have a lower daily credit-spend ceiling set by policy setting; the ceiling can be changed only
   by an Administrator with audit.
5. A self-declared or suspected minor account is restricted to the safer mode and reviewed by support.
6. Legal and child-safety review is a release gate before `feature_ai` is enabled (SN-QG-001 §5.5).

---

## 8. BUSINESS RULES

| ID | Rule |
|---|---|
| SN-BR-421 | One AI orchestrator serves every assistant; assistants are presets, not separate systems |
| SN-BR-422 | The provider is called only from server code through the `AiProvider` port; provider keys never reach the browser |
| SN-BR-423 | No provider call starts until authentication, age rule, safety, rate limit and credit hold all pass |
| SN-BR-424 | Every run records usage, provider cost and credit charge; a failed or refused run costs zero credits |
| SN-BR-425 | AI output is labelled as AI-generated and is not professional, legal, financial or medical advice |
| SN-BR-426 | Prompts are versioned, staff-only and never exposed through any API or bundle |
| SN-BR-427 | Design briefs route to Design Studio rather than a text imitation |
| SN-BR-428 | Conversation content is private to its owner; staff see it only through a report or an audited diagnostic |
| SN-BR-429 | The global kill switch (`feature_ai`) and per-model switches stop all provider calls when turned off |
| SN-BR-430 | Prompts, responses and personal inputs are never used to train provider models under the signed API terms |
| SN-BR-431 | Under-18 accounts are restricted to text presets and a lower spend ceiling until legal and child-safety review approves otherwise |
| SN-BR-432 | No AI feature decides entitlement, refunds, grades, certificates or account status |

---

## 9. TEST APPROACH

- Unit tests cover prompt assembly, safety rules, rate-limit order, age gate, credit-hold order and provider error
  mapping with a stub adapter.
- Integration tests use a stub `AiProvider`; no live provider call runs in the default test suite. One controlled
  sandbox smoke run is recorded in P15-6 with a capped budget.
- Abuse tests cover prompt injection, system-prompt extraction, prohibited categories, cross-account conversation
  access, rate-limit and spend-cap enforcement and provider timeout.
- Database tests cover RLS: users read only their own conversations/messages; staff report reads are limited;
  prompt versions are staff-only; closed writes for audit tables.
- UI tests cover keyboard use, 320 px layout, streaming status, stop and refresh during a stream.

---

## 10. ACCEPTANCE CRITERIA

1. A signed-in verified learner opens `/ai`, sends a message and sees a response with the credit balance updated
   by the real run.
2. No request reaches the provider when the flag is off, the account is unverified, the age gate blocks, the rate
   limit is hit, the safety check blocks or the credit hold fails.
3. A failed provider call leaves the credit balance unchanged.
4. A user cannot read another user's conversation through page or API access.
5. An Administrator can disable a model or the whole feature and the change takes effect on the next request.
6. The safety suite blocks every prohibited category in SN-TC-001 §12 and records a safety event.
7. Cost and usage views match recorded runs and provider cost records within one day of reconciliation.
8. The age rule limits an under-18 account to text presets server-side.

---

## 11. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| Product Owner | Product Owner | Approved 18 December 2026 | 2026-12-18 |
| | Technical Lead | | |

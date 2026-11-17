# AGENTS.md — SkillNation

This file is the entry point for any AI agent working in this repository. Read it before touching code.

## Start here, in this order

1. `SN-DOC-SUITE/09-IMPLEMENTATION-ROADMAP/RESUME-STATE.md` — current position, next steps, blockers, environment
   facts and known traps.
2. `SN-DOC-SUITE/09-IMPLEMENTATION-ROADMAP/AI-EXECUTION-ROADMAP.md` — the phased plan and the update protocol.
3. The specification that owns the step you are about to do (named in the roadmap's **Authority** column).
4. `git log --oneline -12` and `git status` — confirm the tree matches the resume state before coding.

## What this project is

SkillNation: a digital learning platform built on Next.js 15 (App Router) with direct PostgreSQL access where
reads run under row-level security. Code lives in `app/`, `components/`, `lib/` and `modules/<name>/{domain,ports,
adapters,application}`. Behaviour is specified in `SN-DOC-SUITE/`; that suite is authoritative and this repository
implements it.

## Working contract

- **Specs win.** Do not add behaviour the suite does not define. If it is silent, record a decision instead of
  inventing a feature.
- **Verify before claiming.** Use the commands in AI-EXECUTION-ROADMAP §6. Report failed or skipped checks honestly;
  the cloud shell has no browser, so visual/accessibility/performance checks are "not performed" unless told
  otherwise.
- **Update the roadmap in the same commit as the work:** step status + evidence, a new `EXECUTION-LOG.md` entry, and
  a refreshed `RESUME-STATE.md` when position or blockers change.
- **Stopping mid-step is allowed; stopping without a handoff is not.** Leave the step `IN PROGRESS` with a State
  paragraph naming what is done, what remains, the failing command and the next command.
- **Secrets.** Never read `.env.local` or any `.env*` file, print values, or commit them. Configuration names are
  listed in `RESUME-STATE.md`.
- **Commits.** One step per commit where practical, authored as the repository owner; do not add AI attribution
  footers. Do not commit `artifacts/`, `.next/`, `node_modules/` or generated output.
- **Do not deploy, publish, force-push or apply production migrations** without explicit instruction.

## Useful facts

- Install with `npm ci`; dependencies are not preserved across cloud runner restarts.
- `npm run typecheck`, `npm run build`, `npm audit --audit-level=critical`.
- Database: `SN_PGDATA=/tmp/pgdata-<name> /tmp/pgvenv/bin/python supabase/tests/verify_local.py` (needs `pgserver`
  in `/tmp/pgvenv`; see the roadmap for setup).
- There is no lint command yet; `next lint` is not configured. Never report lint as passing.
- Lessons and media are gated server-side; never weaken `catalogue.lesson_gate`, the entitlement checks or the
  verification gate.
- Development allows frame embedding for the editor preview panel; production must keep `frame-ancestors 'none'`
  and `X-Frame-Options: DENY`.

# Database migrations

Schema for SkillNation lives here as forward-only migrations, one concern per file. The design they
implement is [SN-DBD-001](../SN-DOC-SUITE/03-SOFTWARE-ENGINEERING/DATABASE-DESIGN.md).

## Applying migrations

Use the Supabase CLI against the linked project:

```
npx supabase link --project-ref <ref>
npx supabase db push
```

Do not paste migration SQL into the dashboard editor. The CLI records each applied version in
`supabase_migrations.schema_migrations`, and future pushes depend on that history being accurate.

## History status

Migrations `20261116090000`–`20261116090009` were applied on 16 November 2026 and then recorded in
`supabase_migrations.schema_migrations`, so `supabase migration list` reports local and remote in
parity. Nothing is pending; the next `db push` will apply only new files.

## Local verification

```
npm run db:verify
```

Starts a temporary PostgreSQL, applies every migration, then runs `tests/rls_smoke.sql`, which
asserts the access rules in [SN-SEC-003](../SN-DOC-SUITE/06-SECURITY-AND-QA/ACCESS-CONTROL-MODEL.md):
anonymous callers see published courses but no gated lessons, entitled learners see their lessons,
non-entitled learners are denied, owners can edit only their own courses, staff see everything, and
the audit log refuses mutation.

The runner needs the `pgserver` Python package and skips `0000_extensions` and `0009_search_indexes`,
because the bundled PostgreSQL ships without contrib extensions (`pgcrypto`, `citext`, `pg_trgm`).
Those two files are exercised wherever a full PostgreSQL with contrib is available, including the
hosted project.

## Conventions

- Never edit an applied migration; add a new one.
- Ledger and audit tables are append-only: no destructive changes, new columns nullable or defaulted.
- Seed data is idempotent (`on conflict do nothing`).

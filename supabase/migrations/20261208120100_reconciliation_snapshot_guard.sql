-- P11-8 slice B (SN-FIN-001 §4.3, §6 D1; SN-QG-001 §3.3 F2; SN-FS-PAY-001 §7 SN-BR-612).
--
-- Defect found by the tamper matrix: `ledger.reconciliation_snapshots` was closed to the browser roles
-- (RLS forced, grants revoked) but writable by the connection owner — the role the reconciliation job
-- and the server actions actually use. A snapshot is the record of what a run saw on a day finance may
-- already have read, so a rewrite or a delete destroys the only evidence of a variance after the fact.
-- P11-7's replay path is `on conflict (day, currency) do nothing`, which never needs an update.
--
-- The trigger refuses both statements for every role, exactly as `ledger.reject_mutation` does for
-- `ledger.entries`: a correction is a new day's snapshot, not an edit to an old one.

create or replace function ledger.reject_snapshot_mutation()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  raise exception 'reconciliation_snapshot_is_append_only' using errcode = '42501';
end;
$$;

revoke all on function ledger.reject_snapshot_mutation() from public;

create trigger trg_reconciliation_snapshots_append_only
  before update or delete on ledger.reconciliation_snapshots
  for each row execute function ledger.reject_snapshot_mutation();

-- 0006 admin: platform settings and the append-only audit log

create table admin.settings (
  key text primary key,
  value jsonb not null,
  updated_by uuid references identity.accounts (id),
  updated_at timestamptz not null default now()
);

create table admin.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_account_id uuid references identity.accounts (id),
  action text not null,
  target_type text not null,
  target_id text,
  before jsonb,
  after jsonb,
  correlation_id text,
  created_at timestamptz not null default now()
);

create index idx_audit_target on admin.audit_log (target_type, target_id);
create index idx_audit_actor on admin.audit_log (actor_account_id, created_at desc);
create index idx_audit_created on admin.audit_log (created_at desc);

-- Append-only (SN-ADR-022): the database itself refuses to rewrite history.
create or replace function admin.reject_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'admin.audit_log is append-only: % is not permitted', tg_op
    using errcode = 'restrict_violation';
end;
$$;

create trigger trg_audit_log_no_update
  before update on admin.audit_log
  for each row execute function admin.reject_mutation();

create trigger trg_audit_log_no_delete
  before delete on admin.audit_log
  for each row execute function admin.reject_mutation();

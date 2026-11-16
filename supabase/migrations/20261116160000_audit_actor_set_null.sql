-- 0016 audit actor is historical, not a live reference
--
-- SN-BR-701 keeps audit rows forever, but the actor foreign key defaulted to NO ACTION. That meant
-- deleting any account that had performed a privileged action failed with audit_log_actor_account_id_fkey
-- (the append-only trigger already forbids removing the row). An audit entry outlives the account that
-- produced it, so the reference is cleared instead. SN-DBD-001 §11.5 already describes actor_account_id
-- as nullable for system actions.

alter table admin.audit_log
  drop constraint if exists audit_log_actor_account_id_fkey;

alter table admin.audit_log
  add constraint audit_log_actor_account_id_fkey
  foreign key (actor_account_id)
  references identity.accounts (id)
  on delete set null;

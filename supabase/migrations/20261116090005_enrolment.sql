-- 0005 enrolment: enrolments, entitlements, lesson and course progress

create table enrolment.enrolments (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references identity.accounts (id) on delete cascade,
  course_id uuid not null references catalogue.courses (id) on delete cascade,
  status enrolment.enrolment_status not null default 'active',
  source enrolment.enrolment_source not null,
  enrolled_at timestamptz not null default now(),
  completed_at timestamptz,
  last_activity_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One live enrolment per learner per course; cancelled rows are history.
create unique index uq_enrolments_live
  on enrolment.enrolments (account_id, course_id)
  where status <> 'cancelled';

create index idx_enrolments_dashboard on enrolment.enrolments (account_id, last_activity_at desc);

create trigger trg_enrolments_updated
  before update on enrolment.enrolments
  for each row execute function identity.touch_updated_at();

create table enrolment.entitlements (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references identity.accounts (id) on delete cascade,
  course_id uuid not null references catalogue.courses (id) on delete cascade,
  source enrolment.entitlement_source not null,
  -- FK to payments.orders is added by the R3 migration that creates the table.
  order_id uuid,
  granted_by uuid references identity.accounts (id),
  granted_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz,
  revocation_reason text,
  created_at timestamptz not null default now()
);

-- At most one active entitlement per learner per course (SN-DBD-001 s6.2).
create unique index uq_entitlements_active
  on enrolment.entitlements (account_id, course_id)
  where revoked_at is null;

create index idx_entitlements_lookup on enrolment.entitlements (account_id, course_id, revoked_at);

create table enrolment.lesson_progress (
  account_id uuid not null references identity.accounts (id) on delete cascade,
  lesson_id uuid not null references catalogue.lessons (id) on delete cascade,
  course_id uuid not null references catalogue.courses (id) on delete cascade,
  completed_at timestamptz,
  position_seconds int not null default 0 check (position_seconds >= 0),
  updated_at timestamptz not null default now(),
  primary key (account_id, lesson_id)
);

create index idx_lesson_progress_course on enrolment.lesson_progress (account_id, course_id);

create table enrolment.course_progress (
  account_id uuid not null references identity.accounts (id) on delete cascade,
  course_id uuid not null references catalogue.courses (id) on delete cascade,
  completed_lessons int not null default 0 check (completed_lessons >= 0),
  total_lessons int not null default 0 check (total_lessons >= 0),
  percent int not null default 0 check (percent between 0 and 100),
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (account_id, course_id)
);

-- Derived projection (SN-DBD-001 s6.4): always recomputable from lesson_progress.
create or replace function enrolment.refresh_course_progress(p_account uuid, p_course uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_total int;
  v_done int;
  v_percent int;
begin
  select count(*) into v_total
  from catalogue.lessons l
  where l.course_id = p_course and l.is_published;

  select count(*) into v_done
  from enrolment.lesson_progress lp
  where lp.account_id = p_account
    and lp.course_id = p_course
    and lp.completed_at is not null;

  v_total := coalesce(v_total, 0);
  v_done := coalesce(v_done, 0);
  v_percent := case when v_total = 0 then 0 else floor(v_done * 100.0 / v_total)::int end;

  insert into enrolment.course_progress
    (account_id, course_id, completed_lessons, total_lessons, percent, completed_at, updated_at)
  values
    (p_account, p_course, v_done, v_total, v_percent,
     case when v_total > 0 and v_done >= v_total then now() end, now())
  on conflict (account_id, course_id) do update
    set completed_lessons = excluded.completed_lessons,
        total_lessons = excluded.total_lessons,
        percent = excluded.percent,
        completed_at = case
          when excluded.percent = 100 then coalesce(enrolment.course_progress.completed_at, now())
          else enrolment.course_progress.completed_at
        end,
        updated_at = now();
end;
$$;

create or replace function enrolment.on_lesson_progress_change()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op in ('INSERT', 'UPDATE') then
    perform enrolment.refresh_course_progress(new.account_id, new.course_id);
  end if;
  if tg_op in ('UPDATE', 'DELETE') then
    perform enrolment.refresh_course_progress(old.account_id, old.course_id);
  end if;
  return null;
end;
$$;

create trigger trg_lesson_progress_course_progress
  after insert or update or delete on enrolment.lesson_progress
  for each row execute function enrolment.on_lesson_progress_change();

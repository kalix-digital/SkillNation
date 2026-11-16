-- 0001 foundation: schemas, shared trigger, enum types
-- Rollback: drop schemas identity, catalogue, enrolment, instructor, admin cascade.
-- Extensions live in 0000.

create schema if not exists identity;
create schema if not exists instructor;
create schema if not exists catalogue;
create schema if not exists enrolment;
create schema if not exists admin;

-- Shared updated_at maintenance (SN-DBD-001 s1)
create or replace function identity.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create type identity.account_status as enum ('active', 'suspended', 'deactivated');
create type identity.staff_role as enum ('moderator', 'course_manager', 'admin', 'finance', 'super_admin');

create type instructor.instructor_status as enum ('pending', 'approved', 'rejected', 'revoked');
create type instructor.application_state as enum ('submitted', 'changes_requested', 'approved', 'rejected');

create type catalogue.course_owner as enum ('platform', 'instructor');
create type catalogue.course_level as enum ('beginner', 'intermediate', 'advanced');
create type catalogue.course_access as enum ('free', 'free_referral', 'paid');
create type catalogue.lesson_navigation as enum ('free', 'sequential');
create type catalogue.course_lifecycle as enum ('draft', 'submitted', 'published', 'unpublished', 'archived');
create type catalogue.moderation_state as enum ('none', 'pending', 'approved', 'rejected', 'changes_requested');
create type catalogue.moderation_decision as enum ('approve', 'reject', 'request_changes');
create type catalogue.lesson_type as enum ('video', 'text', 'mixed', 'quiz', 'resource');

create type enrolment.enrolment_status as enum ('active', 'completed', 'cancelled');
create type enrolment.enrolment_source as enum ('free', 'purchase', 'referral', 'admin_grant');
create type enrolment.entitlement_source as enum ('free', 'purchase', 'referral', 'admin_grant');

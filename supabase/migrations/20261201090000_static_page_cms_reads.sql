-- 0036 staff reads for the static page CMS (P10-6 slice C, SN-SPC-001 §5.3, §5.6, SN-FR-150).
--
-- Slice B closed both `content` tables to clients and gave them five entry points. Two of the ones
-- the console needs were not among them: the list SN-API-115 answers and the page-with-draft-body
-- read SN-API-116 answers. Neither can be served from `public_page` (published and due only) and
-- neither can read the tables directly, so they join the guarded functions here rather than
-- widening a grant.
--
-- Both are `SECURITY DEFINER` and call `content.require_editor()`, so an anonymous caller, a learner
-- and a moderator are refused `42501` — never an empty list that could be mistaken for "no pages".

create or replace function content.list_pages()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := content.require_editor();
  v_result jsonb;
begin
  select coalesce(jsonb_agg(content.page_json(p) order by p.slug), '[]'::jsonb)
  into v_result
  from content.pages p;

  return v_result;
end;
$$;

-- The page as stored, whatever its status, so the console can edit and preview a draft. An unknown
-- slug is `P0002`, the same answer `public_page` gives for a page the caller may not see.
create or replace function content.staff_page(p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := content.require_editor();
  v_row content.pages;
begin
  select * into v_row from content.pages where slug = btrim(coalesce(p_slug, ''));

  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  return content.page_json(v_row);
end;
$$;

revoke all on function content.list_pages() from public;
revoke all on function content.list_pages() from anon;
revoke all on function content.list_pages() from authenticated;

revoke all on function content.staff_page(text) from public;
revoke all on function content.staff_page(text) from anon;
revoke all on function content.staff_page(text) from authenticated;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function content.list_pages() to authenticated';
    execute 'grant execute on function content.staff_page(text) to authenticated';
  end if;
end $$;

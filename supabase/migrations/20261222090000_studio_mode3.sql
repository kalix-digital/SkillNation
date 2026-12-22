-- P16-7 (SN-FS-STU-001 §4.3, F10/F11/F12; SN-DSS-001 §5; SN-API-001 §3.12 SN-API-177/180).
--
-- Mode 3 precision editing protection graph: owner-guarded save and read of
-- `studio.protected_regions` rows (normalised rect or polygon regions, optional mask asset,
-- and element class rows that attach a class to one document layer). Writes replace the
-- project's regions in one transaction and record the confirming owner in `confirmed_by`.
-- Protected wins over Optional and Editable when regions overlap; that rule is resolved in
-- the application. No table or column changes are needed.

create or replace function studio.list_regions(p_project uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := studio.require_user();
  v_out jsonb;
begin
  perform 1 from studio.projects
  where id = p_project and account_id = v_uid and status = 'active';
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  select jsonb_agg(jsonb_build_object(
    'id', r.id,
    'projectId', r.project_id,
    'assetId', r.asset_id,
    'elementId', r.element_id,
    'class', r.class,
    'shape', r.shape,
    'geometry', r.geometry,
    'maskAssetId', r.mask_asset_id,
    'confirmedBy', r.confirmed_by,
    'createdAt', r.created_at
  ) order by r.created_at asc, r.id asc) into v_out
  from studio.protected_regions r where r.project_id = p_project;
  return coalesce(v_out, '[]'::jsonb);
end;
$$;

create or replace function studio.save_regions(p_project uuid, p_regions jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := studio.require_user();
  v_project studio.projects%rowtype;
  v_layers jsonb := '[]'::jsonb;
  v_item jsonb;
  v_key text;
  v_class text;
  v_shape text;
  v_geom jsonb;
  v_x numeric;
  v_y numeric;
  v_w numeric;
  v_h numeric;
  v_points jsonb;
  v_point jsonb;
  v_n int;
  v_i int;
  v_norm jsonb;
  v_element uuid;
  v_asset uuid;
  v_mask uuid;
begin
  select * into v_project from studio.projects
  where id = p_project and account_id = v_uid and status = 'active'
  for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if p_regions is null or jsonb_typeof(p_regions) <> 'array' then
    raise exception 'Regions must be a JSON array.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_regions) > 100 then
    raise exception 'A project may hold at most 100 protection regions.' using errcode = '22023';
  end if;

  if v_project.current_version_id is not null then
    select document -> 'layers' into v_layers
    from studio.project_versions where id = v_project.current_version_id;
    v_layers := coalesce(v_layers, '[]'::jsonb);
  end if;

  delete from studio.protected_regions where project_id = p_project;

  for v_item in select value from jsonb_array_elements(p_regions) loop
    if jsonb_typeof(v_item) <> 'object' then
      raise exception 'Every region must be a JSON object.' using errcode = '22023';
    end if;
    select k into v_key from jsonb_object_keys(v_item) k
    where k not in ('assetId', 'elementId', 'class', 'shape', 'geometry', 'maskAssetId')
    limit 1;
    if v_key is not null then
      raise exception 'Unknown region field: %', v_key using errcode = '22023';
    end if;

    v_class := v_item ->> 'class';
    if v_class is null or v_class not in ('editable', 'protected', 'optional') then
      raise exception 'Region class must be editable, protected or optional.' using errcode = '22023';
    end if;

    v_element := null;
    if nullif(btrim(coalesce(v_item ->> 'elementId', '')), '') is not null then
      if (v_item ->> 'elementId') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
        raise exception 'Region elementId must be a layer UUID.' using errcode = '22023';
      end if;
      v_element := (v_item ->> 'elementId')::uuid;
      if not exists (
        select 1 from jsonb_array_elements(v_layers) l where l ->> 'id' = v_element::text
      ) then
        raise exception 'The region element is not in the current design.' using errcode = '22023';
      end if;
    end if;

    v_asset := null;
    if nullif(btrim(coalesce(v_item ->> 'assetId', '')), '') is not null then
      if (v_item ->> 'assetId') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
        raise exception 'Region assetId must be an image UUID.' using errcode = '22023';
      end if;
      v_asset := (v_item ->> 'assetId')::uuid;
      if not exists (
        select 1 from studio.assets a
        where a.id = v_asset and a.project_id = p_project and a.account_id = v_uid and a.deleted_at is null
      ) then
        raise exception 'The region image is not in this project.' using errcode = '22023';
      end if;
    end if;

    v_mask := null;
    if nullif(btrim(coalesce(v_item ->> 'maskAssetId', '')), '') is not null then
      if (v_item ->> 'maskAssetId') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
        raise exception 'Region maskAssetId must be an asset UUID.' using errcode = '22023';
      end if;
      v_mask := (v_item ->> 'maskAssetId')::uuid;
      if not exists (
        select 1 from studio.assets a
        where a.id = v_mask and a.project_id = p_project and a.account_id = v_uid and a.deleted_at is null
      ) then
        raise exception 'The region mask is not in this project.' using errcode = '22023';
      end if;
    end if;

    v_shape := coalesce(nullif(btrim(coalesce(v_item ->> 'shape', '')), ''), 'rect');
    if v_shape not in ('rect', 'polygon') then
      raise exception 'Region shape must be rect or polygon.' using errcode = '22023';
    end if;
    v_geom := v_item -> 'geometry';
    if v_geom is null and v_element is not null then
      v_geom := '{"x":0,"y":0,"width":1,"height":1}'::jsonb;
      v_shape := 'rect';
    end if;
    if v_geom is null or jsonb_typeof(v_geom) <> 'object' then
      raise exception 'Region geometry must be an object.' using errcode = '22023';
    end if;

    if v_shape = 'rect' then
      select k into v_key from jsonb_object_keys(v_geom) k
      where k not in ('x', 'y', 'width', 'height')
      limit 1;
      if v_key is not null then
        raise exception 'Unknown region geometry field: %', v_key using errcode = '22023';
      end if;
      if jsonb_typeof(v_geom -> 'x') is distinct from 'number'
         or jsonb_typeof(v_geom -> 'y') is distinct from 'number'
         or jsonb_typeof(v_geom -> 'width') is distinct from 'number'
         or jsonb_typeof(v_geom -> 'height') is distinct from 'number' then
        raise exception 'A rect region needs numeric x, y, width and height.' using errcode = '22023';
      end if;
      v_x := (v_geom ->> 'x')::numeric;
      v_y := (v_geom ->> 'y')::numeric;
      v_w := (v_geom ->> 'width')::numeric;
      v_h := (v_geom ->> 'height')::numeric;
      if v_x < 0 or v_y < 0 or v_w <= 0 or v_h <= 0
         or v_w > 1 or v_h > 1
         or v_x + v_w > 1.0001 or v_y + v_h > 1.0001 then
        raise exception 'Rect geometry must be normalised 0 to 1 and inside the canvas.' using errcode = '22023';
      end if;
      v_norm := jsonb_build_object('x', v_x, 'y', v_y, 'width', v_w, 'height', v_h);
    else
      select k into v_key from jsonb_object_keys(v_geom) k
      where k <> 'points'
      limit 1;
      if v_key is not null then
        raise exception 'Unknown region geometry field: %', v_key using errcode = '22023';
      end if;
      v_points := v_geom -> 'points';
      if v_points is null or jsonb_typeof(v_points) <> 'array' then
        raise exception 'A polygon region needs a points array.' using errcode = '22023';
      end if;
      v_n := jsonb_array_length(v_points);
      if v_n < 3 or v_n > 64 then
        raise exception 'A polygon region needs 3 to 64 points.' using errcode = '22023';
      end if;
      v_norm := jsonb_build_object('points', '[]'::jsonb);
      for v_i in 0 .. v_n - 1 loop
        v_point := v_points -> v_i;
        if jsonb_typeof(v_point) <> 'array' or jsonb_array_length(v_point) <> 2
           or jsonb_typeof(v_point -> 0) is distinct from 'number'
           or jsonb_typeof(v_point -> 1) is distinct from 'number' then
          raise exception 'Every polygon point must be an [x, y] pair of numbers.' using errcode = '22023';
        end if;
        v_x := (v_point ->> 0)::numeric;
        v_y := (v_point ->> 1)::numeric;
        if v_x < 0 or v_x > 1 or v_y < 0 or v_y > 1 then
          raise exception 'Polygon points must be normalised 0 to 1.' using errcode = '22023';
        end if;
        v_norm := jsonb_set(v_norm, '{points}', (v_norm -> 'points') || jsonb_build_array(jsonb_build_array(v_x, v_y)), true);
      end loop;
    end if;

    insert into studio.protected_regions (
      project_id, asset_id, element_id, class, shape, geometry, mask_asset_id, confirmed_by
    ) values (
      p_project, v_asset, v_element, v_class, v_shape, v_norm, v_mask, v_uid
    );
  end loop;

  return studio.list_regions(p_project);
end;
$$;

revoke all on function studio.list_regions(uuid) from public;
revoke all on function studio.save_regions(uuid, jsonb) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function studio.list_regions(uuid) to authenticated';
    execute 'grant execute on function studio.save_regions(uuid, jsonb) to authenticated';
  end if;
end $$;

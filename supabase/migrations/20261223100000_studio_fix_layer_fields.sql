-- P16-8 R7 review fix D1: accept the `strokeWidth` layer field that the editor adds to shape
-- layers (rectangle, ellipse, line). The renderer already reads `layer.strokeWidth`; the schema
-- validator in TS and in `studio.validate_document` now agree. No table or grant changes.

create or replace function studio.validate_document(p_document jsonb)
returns void
language plpgsql
immutable
set search_path = public, pg_temp
as $$
declare
  v_key text;
  v_layer jsonb;
  v_lkey text;
  v_text_total int := 0;
  v_text text;
  v_n int;
  v_w jsonb;
  v_h jsonb;
  v_title jsonb;
begin
  if p_document is null or jsonb_typeof(p_document) <> 'object' then
    raise exception 'The design document must be a JSON object.' using errcode = '22023';
  end if;
  if octet_length(p_document::text) > 2097152 then
    raise exception 'The design document exceeds 2 MB.' using errcode = '22023';
  end if;

  select k into v_key from jsonb_object_keys(p_document) k
  where k not in ('schemaVersion', 'id', 'title', 'designType', 'canvas', 'direction', 'palette', 'layers')
  limit 1;
  if v_key is not null then
    raise exception 'Unknown document field: %', v_key using errcode = '22023';
  end if;

  if jsonb_typeof(p_document->'schemaVersion') is distinct from 'number'
     or (p_document->>'schemaVersion')::numeric <> 1 then
    raise exception 'schemaVersion must be 1.' using errcode = '22023';
  end if;

  if p_document ? 'title' then
    v_title := p_document->'title';
    if jsonb_typeof(v_title) <> 'string' or char_length(v_title #>> '{}') > 200 then
      raise exception 'title must be a string of at most 200 characters.' using errcode = '22023';
    end if;
  end if;

  if p_document ? 'direction' and (p_document->>'direction') not in ('auto', 'ltr', 'rtl') then
    raise exception 'direction must be auto, ltr or rtl.' using errcode = '22023';
  end if;

  if p_document ? 'palette' then
    if jsonb_typeof(p_document->'palette') <> 'array' then
      raise exception 'palette must be an array.' using errcode = '22023';
    end if;
    if jsonb_array_length(p_document->'palette') > 24 then
      raise exception 'palette may hold at most 24 colours.' using errcode = '22023';
    end if;
  end if;

  if p_document->'canvas' is null or jsonb_typeof(p_document->'canvas') <> 'object' then
    raise exception 'canvas is required.' using errcode = '22023';
  end if;
  select k into v_key from jsonb_object_keys(p_document->'canvas') k
  where k not in ('width', 'height', 'background', 'bleed')
  limit 1;
  if v_key is not null then
    raise exception 'Unknown canvas field: %', v_key using errcode = '22023';
  end if;
  v_w := p_document->'canvas'->'width';
  v_h := p_document->'canvas'->'height';
  if jsonb_typeof(v_w) is distinct from 'number' or jsonb_typeof(v_h) is distinct from 'number'
     or (v_w #>> '{}')::numeric <> trunc((v_w #>> '{}')::numeric)
     or (v_h #>> '{}')::numeric <> trunc((v_h #>> '{}')::numeric) then
    raise exception 'Canvas width and height must be integer pixels.' using errcode = '22023';
  end if;
  if (v_w #>> '{}')::numeric < 64 or (v_w #>> '{}')::numeric > 6000
     or (v_h #>> '{}')::numeric < 64 or (v_h #>> '{}')::numeric > 6000 then
    raise exception 'Canvas width and height must be 64 to 6000 pixels.' using errcode = '22023';
  end if;
  if p_document->'canvas' ? 'background' then
    if jsonb_typeof(p_document->'canvas'->'background') <> 'string'
       or (p_document->'canvas'->>'background') !~* '^#[0-9a-f]{3}([0-9a-f]{3})?([0-9a-f]{2})?$' then
      raise exception 'Canvas background must be a hex colour.' using errcode = '22023';
    end if;
  end if;

  if p_document->'layers' is null or jsonb_typeof(p_document->'layers') <> 'array' then
    raise exception 'layers must be an array.' using errcode = '22023';
  end if;
  v_n := jsonb_array_length(p_document->'layers');
  if v_n > 300 then
    raise exception 'A design may hold at most 300 layers.' using errcode = '22023';
  end if;

  for v_layer in select value from jsonb_array_elements(p_document->'layers') loop
    if jsonb_typeof(v_layer) <> 'object' then
      raise exception 'Every layer must be an object.' using errcode = '22023';
    end if;
    select k into v_lkey from jsonb_object_keys(v_layer) k
    where k not in ('id', 'type', 'name', 'assetId', 'x', 'y', 'width', 'height', 'fit', 'crop',
      'opacity', 'radius', 'z', 'locked', 'hidden', 'protection', 'text', 'fontId', 'fontSize',
      'lineHeight', 'letterSpacing', 'color', 'align', 'direction', 'shape', 'fill', 'stroke', 'strokeWidth',
      'shadow', 'blur', 'path', 'points', 'children', 'rotation', 'runs')
    limit 1;
    if v_lkey is not null then
      raise exception 'Unknown layer field: %', v_lkey using errcode = '22023';
    end if;
    if (v_layer->>'type') is null
       or (v_layer->>'type') not in ('text', 'image', 'shape', 'group', 'background') then
      raise exception 'Layer type must be text, image, shape, group or background.' using errcode = '22023';
    end if;
    if (v_layer->>'id') is null
       or (v_layer->>'id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception 'Every layer needs a UUID id.' using errcode = '22023';
    end if;
    if (v_layer->>'protection') is null
       or (v_layer->>'protection') not in ('editable', 'protected', 'optional') then
      raise exception 'Every layer needs protection editable, protected or optional.' using errcode = '22023';
    end if;
    if (v_layer->>'type') = 'text' then
      if jsonb_typeof(v_layer->'text') is distinct from 'string' then
        raise exception 'A text layer needs a text string.' using errcode = '22023';
      end if;
      v_text := v_layer->>'text';
      v_text_total := v_text_total + char_length(v_text);
    end if;
    if (v_layer->>'type') = 'image' then
      if (v_layer->>'assetId') is null
         or (v_layer->>'assetId') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
        raise exception 'An image layer needs an assetId UUID.' using errcode = '22023';
      end if;
    end if;
  end loop;

  if v_text_total > 20000 then
    raise exception 'Total text in a design may be at most 20,000 characters.' using errcode = '22023';
  end if;

  if p_document::text ~* '<\s*script|javascript:' then
    raise exception 'Scripts and HTML are not allowed in a design document.' using errcode = '22023';
  end if;
  if p_document::text ~* '"(url|src|href)"\s*:' then
    raise exception 'Remote URLs are not allowed in a design document.' using errcode = '22023';
  end if;
end;
$$;

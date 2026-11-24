-- 0029 lesson resource size
--
-- SN-FS-CM-F06: a lesson's downloadable resource carries its name, its size and its access rule.
-- The name and path exist in `catalogue.lessons` since 0004; the size did not, so a learner could
-- not be told how large a download is before starting it.
--
-- The value is written by the authoring attach from the object the storage provider reported, never
-- from the author's declaration. An https link keeps a null size, because the platform cannot know
-- the size of a file it does not host — `null` is the honest answer there and the payload says so.

alter table catalogue.lessons
  add column resource_size_bytes bigint
  check (resource_size_bytes is null or resource_size_bytes > 0);

-- The asset a lesson's media came from, so the editor can re-send the same reference on the next
-- autosave instead of a path that only the server may write (SN-UPL-001 D3/D4). The path stays the
-- read-side truth; the reference is what a client is allowed to name.
alter table catalogue.lessons
  add column image_asset_id uuid references media.assets (id) on delete set null,
  add column resource_asset_id uuid references media.assets (id) on delete set null;

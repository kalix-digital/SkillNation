-- Follow-up to 20261227110000: the unique constraint on identity.device_bindings.device_hash is
-- named device_bindings_device_hash_key (not identity_device_bindings_device_hash_key), so the
-- earlier drop did not remove it. Drop it now so several accounts can share one device.
alter table identity.device_bindings
  drop constraint if exists device_bindings_device_hash_key;

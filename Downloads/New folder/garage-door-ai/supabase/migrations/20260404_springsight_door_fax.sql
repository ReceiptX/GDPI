alter table if exists springsight_devices
  add column if not exists door_fax_property_id text,
  add column if not exists door_fax_door_id text,
  add column if not exists door_fax_door_number text,
  add column if not exists door_fax_property_label text,
  add column if not exists door_fax_door_label text;

create index if not exists springsight_devices_door_fax_idx
  on springsight_devices (door_fax_door_id);

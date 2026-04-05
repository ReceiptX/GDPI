create table if not exists door_fax_properties (
  id text primary key,
  property_key text not null unique,
  property_label text not null,
  property_address text,
  city_state text,
  contact_name text,
  contact_email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists door_fax_properties_key_idx
  on door_fax_properties (property_key);

create table if not exists door_fax_doors (
  id text primary key,
  door_number text not null unique,
  property_id text not null references door_fax_properties(id) on delete cascade,
  canonical_key text not null unique,
  property_label text not null,
  door_label text not null,
  installer_company_id text,
  customer_name text,
  monitored_asset_label text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create index if not exists door_fax_doors_property_idx
  on door_fax_doors (property_id, door_label);

create index if not exists door_fax_doors_canonical_idx
  on door_fax_doors (canonical_key);

create table if not exists door_fax_events (
  id text primary key,
  door_id text not null references door_fax_doors(id) on delete cascade,
  property_id text not null references door_fax_properties(id) on delete cascade,
  source_type text not null,
  source_record_id text not null,
  title text not null,
  summary text not null,
  payload jsonb,
  created_at timestamptz not null default now()
);

create index if not exists door_fax_events_door_idx
  on door_fax_events (door_id, created_at desc);

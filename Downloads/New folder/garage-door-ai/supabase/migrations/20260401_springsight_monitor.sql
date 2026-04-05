create table if not exists springsight_devices (
  id text primary key,
  serial_number text not null unique,
  installer_company_id text not null,
  installer_company_name text not null,
  technician_name text not null,
  customer_name text not null,
  property_label text not null,
  property_address text not null,
  city_state text not null,
  homeowner_email text,
  monitored_asset_label text,
  notes text,
  source_type text not null default 'phase1_video',
  door_health_score integer not null default 100,
  callback_risk_score integer not null default 0,
  door_health_level text not null default 'low',
  callback_risk_level text not null default 'low',
  homeowner_status text not null default 'looks_normal',
  trend_direction text not null default 'stable',
  latest_alert_severity text not null default 'monitor',
  latest_alert_title text not null default 'Looks normal',
  latest_alert_at timestamptz,
  last_analysis_at timestamptz,
  recommended_action text not null default 'Keep monitoring the next operating cycles for changes.',
  unread_alert_count integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists springsight_devices_company_idx
  on springsight_devices (installer_company_id, latest_alert_at desc nulls last);

create table if not exists springsight_analyses (
  id text primary key,
  device_id text not null references springsight_devices(id) on delete cascade,
  installer_company_id text not null,
  source_type text not null,
  captured_at timestamptz not null,
  video_metrics jsonb not null,
  audio_metrics jsonb not null,
  fused_result jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists springsight_analyses_device_idx
  on springsight_analyses (device_id, captured_at desc);

create table if not exists springsight_alerts (
  id text primary key,
  device_id text not null references springsight_devices(id) on delete cascade,
  installer_company_id text not null,
  title text not null,
  detail text not null,
  severity text not null,
  recommended_action text not null,
  homeowner_status text not null,
  callback_risk_score integer not null,
  door_health_score integer not null,
  trend_direction text not null,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists springsight_alerts_company_idx
  on springsight_alerts (installer_company_id, created_at desc);

create index if not exists springsight_alerts_unread_idx
  on springsight_alerts (installer_company_id, read, severity, created_at desc);

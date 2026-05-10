-- Run in Supabase SQL editor or via CLI migrations

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  retell_call_id text not null unique,
  agent_id text,
  from_number text,
  to_number text,
  direction text,
  customer_name text,
  callback_number text,
  issue_summary text,
  location_address text,
  preferred_time_window text,
  transcript text,
  disconnection_reason text,
  raw_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists leads_created_at_idx on public.leads (created_at desc);

alter table public.leads enable row level security;

-- Service role bypasses RLS; no public policies (backend-only writes)

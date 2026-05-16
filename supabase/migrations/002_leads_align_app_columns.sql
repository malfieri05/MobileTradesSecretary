-- Align an existing `public.leads` table with what the Next.js app writes.
-- Run in Supabase SQL Editor if webhook saves fail (missing columns / retell_call_id).

-- Required for upserts and webhooks (must exist before the unique index below).
alter table public.leads add column if not exists retell_call_id text;

alter table public.leads add column if not exists agent_id text;
alter table public.leads add column if not exists from_number text;
alter table public.leads add column if not exists to_number text;
alter table public.leads add column if not exists direction text;
alter table public.leads add column if not exists customer_name text;
alter table public.leads add column if not exists callback_number text;
alter table public.leads add column if not exists issue_summary text;
alter table public.leads add column if not exists location_address text;
alter table public.leads add column if not exists preferred_time_window text;
alter table public.leads add column if not exists transcript text;
alter table public.leads add column if not exists disconnection_reason text;
alter table public.leads add column if not exists raw_payload jsonb not null default '{}'::jsonb;
alter table public.leads add column if not exists created_at timestamptz not null default now();
alter table public.leads add column if not exists updated_at timestamptz not null default now();

-- App returns `id` after insert; add if your table never had it.
alter table public.leads add column if not exists id uuid default gen_random_uuid();

-- Upsert (onConflict retell_call_id) needs uniqueness on that column.
-- If this errors due to duplicate retell_call_id values, fix or remove those rows first.
create unique index if not exists leads_retell_call_id_uidx on public.leads (retell_call_id);

create index if not exists leads_created_at_idx on public.leads (created_at desc);

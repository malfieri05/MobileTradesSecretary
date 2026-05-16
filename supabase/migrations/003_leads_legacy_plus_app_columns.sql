-- Your `leads` table was created with legacy columns (`call_id`, `caller_phone`, ...).
-- The Next.js app upserts using `retell_call_id`, `raw_payload`, and `001_leads.sql` fields.
-- Run this once in Supabase SQL Editor (production) so inserts succeed and legacy columns stay in sync.

-- App columns (safe if already added)
alter table public.leads add column if not exists retell_call_id text;
alter table public.leads add column if not exists agent_id text;
alter table public.leads add column if not exists from_number text;
alter table public.leads add column if not exists to_number text;
alter table public.leads add column if not exists direction text;
alter table public.leads add column if not exists issue_summary text;
alter table public.leads add column if not exists location_address text;
alter table public.leads add column if not exists preferred_time_window text;
alter table public.leads add column if not exists transcript text;
alter table public.leads add column if not exists disconnection_reason text;
alter table public.leads add column if not exists raw_payload jsonb not null default '{}'::jsonb;

-- Backfill from legacy names
update public.leads
set retell_call_id = call_id
where (retell_call_id is null or retell_call_id = '')
  and call_id is not null
  and call_id <> '';

update public.leads
set callback_number = caller_phone
where (callback_number is null or callback_number = '')
  and caller_phone is not null
  and caller_phone <> '';

-- Required for upsert(onConflict: retell_call_id)
create unique index if not exists leads_retell_call_id_uidx on public.leads (retell_call_id);

-- Keep legacy columns aligned whenever the app writes the canonical fields
create or replace function public.leads_mirror_legacy_columns()
returns trigger
language plpgsql
as $$
begin
  if new.retell_call_id is not null and new.retell_call_id <> '' then
    new.call_id := new.retell_call_id;
  end if;
  if new.callback_number is not null and new.callback_number <> '' then
    new.caller_phone := new.callback_number;
  end if;
  return new;
end;
$$;

drop trigger if exists leads_mirror_legacy_columns on public.leads;
create trigger leads_mirror_legacy_columns
before insert or update on public.leads
for each row
execute function public.leads_mirror_legacy_columns();

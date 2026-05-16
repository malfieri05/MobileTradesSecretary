-- Optional: relax NOT NULL on issue_description if you prefer NULL/empty instead of a placeholder string.
-- The app now always sends issue_description on upsert; run this only if you want DB-level leniency.

alter table public.leads alter column issue_description drop not null;
alter table public.leads alter column issue_description set default '';

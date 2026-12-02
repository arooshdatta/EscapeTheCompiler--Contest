alter table public.teams
  add column if not exists pin_hash text,
  add column if not exists failed_logins integer not null default 0,
  add column if not exists locked_until timestamptz;

alter table public.submissions
  add column if not exists language text not null default 'javascript';

alter table public.events
  add column if not exists join_code_hash text;

delete from public.teams where pin_hash is null;
notify pgrst, 'reload schema';
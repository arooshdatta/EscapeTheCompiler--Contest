alter table public.events
  add column if not exists organizer_failed_logins integer not null default 0,
  add column if not exists organizer_locked_until timestamptz;

update public.events
set join_code_hash = passcode_hash
where join_code_hash is null;

notify pgrst, 'reload schema';

-- Store event pause state while preserving the initial schema migration.
alter table public.events
    add column if not exists paused_at timestamptz,
    add column if not exists paused_seconds double precision not null default 0
        check (paused_seconds >= 0);

notify pgrst, 'reload schema';

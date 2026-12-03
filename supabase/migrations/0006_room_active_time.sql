alter table public.room_progress
    add column if not exists elapsed_seconds double precision not null default 0,
    add column if not exists active_since timestamptz;

update public.room_progress
set elapsed_seconds = greatest(0, extract(epoch from (solved_at - opened_at)))
where opened_at is not null and solved_at is not null;

update public.room_progress
set active_since = opened_at
where opened_at is not null and solved_at is null and not timed_out;

notify pgrst, 'reload schema';

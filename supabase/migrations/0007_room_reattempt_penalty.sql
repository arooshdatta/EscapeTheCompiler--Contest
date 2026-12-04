alter table public.teams
    add column if not exists reattempt_penalty integer not null default 0;

notify pgrst, 'reload schema';

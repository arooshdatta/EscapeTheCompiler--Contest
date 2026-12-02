-- Persist per-team final-lock cooldown state.
alter table public.teams
    add column if not exists final_last_attempt_at timestamptz;

notify pgrst, 'reload schema';

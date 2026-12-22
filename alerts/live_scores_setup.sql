-- =====================================================================
-- Hessle CC · Live scores (live_scores): one row per game, written by the automation, read by every visitor
-- Paste this whole file into Supabase: SQL Editor -> New query -> Run. Safe to run more than once. All or nothing.
-- Then run live_alert_snapshot.sql once.
--
-- The rules: anyone can read the scores (they're shown on the site). Only the automation, with the service key,
-- can write them: a visitor's public key can't add, change or delete a row, so nobody can put a fake score on the site.
-- =====================================================================
begin;

create table if not exists public.live_scores (
  game_key   text primary key,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);
create index if not exists live_scores_updated_at on public.live_scores (updated_at);

alter table public.live_scores enable row level security;
revoke all on table public.live_scores from anon, authenticated;
grant select on table public.live_scores to anon, authenticated;
drop policy if exists "anyone can read live scores" on public.live_scores;
create policy "anyone can read live scores" on public.live_scores for select to anon, authenticated using (true);

commit;

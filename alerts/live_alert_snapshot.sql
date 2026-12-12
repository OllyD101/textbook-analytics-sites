-- =====================================================================
-- Hessle CC · Live alerts — keep their own snapshot
-- Run after live_scores_setup.sql.
-- Paste this whole file into Supabase: SQL Editor -> New query -> Run.
-- Safe to run more than once.
-- =====================================================================

-- The score the alerts job last sent alerts for. The job compares each check with this
-- (falling back to `data` while it is empty), so a faster writer keeping `data` fresh
-- never makes alerts skip a wicket or a milestone.
alter table public.live_scores add column if not exists alerted jsonb;

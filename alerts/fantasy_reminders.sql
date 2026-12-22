-- =====================================================================
-- Hessle CC · Fantasy reminders: which reminders have gone out (fantasy_notices), so each is sent once
-- Paste into Supabase: SQL Editor -> New query -> Run, once. Safe to run again. All or nothing.
-- Only the automation (service key) reads or writes it; visitors can't.
-- =====================================================================
begin;

create table if not exists public.fantasy_notices (
  gw      date not null,
  kind    text not null,
  sent_at timestamptz not null default now(),
  primary key (gw, kind)
);

alter table public.fantasy_notices enable row level security;
revoke all on table public.fantasy_notices from anon, authenticated;

commit;

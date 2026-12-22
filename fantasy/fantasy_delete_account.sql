-- =====================================================================
-- Hessle CC · Fantasy: "Delete my account" (the button on the fantasy page's account panel)
-- Paste into Supabase: SQL Editor -> New query -> Run, once. Safe to run again.
--
-- A signed-in player deletes their own login. Their team, entries and points go with it (every fantasy table is
-- linked to the login "on delete cascade"), and so does any notification sign-up tied to their team.
-- =====================================================================
create or replace function public.fantasy_delete_my_account()
returns void language plpgsql security definer set search_path = public, auth as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in'; end if;
  begin
    delete from public.push_subscriptions where prefs->>'fantasy_user' = me::text;
  exception when undefined_table then null;   -- notifications not set up: nothing to remove
  end;
  delete from auth.users where id = me;
end $$;
revoke all on function public.fantasy_delete_my_account() from public, anon;
grant execute on function public.fantasy_delete_my_account() to authenticated;

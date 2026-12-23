-- =====================================================================
-- Hessle CC · Fantasy: someone asked to be taken off the site (pipeline/manual/PRIVACY.md, step 4)
-- Put their name and the label shown instead between the quotes on the two lines below, then paste the whole file into
-- Supabase: SQL Editor -> New query -> Run. It changes their name in saved teams, points and prices. All or nothing.
-- Don't save the filled-in copy to GitHub: that is public.
-- =====================================================================
begin;
create temp table removing on commit drop as select
  'PUT THEIR FULL NAME HERE'::text as old_name,
  'Player A'::text                 as new_name;

do $$ begin
  if not exists (select 1 from fantasy_players p join removing r on p.name = r.old_name)
     and not exists (select 1 from fantasy_points p join removing r on p.player = r.old_name) then
    raise exception 'Nobody by that name in the fantasy game. Check the spelling (nothing was changed).';
  end if;
end $$;

alter table public.fantasy_entries disable trigger user;   -- the deadline rules would refuse a change to a past week's team
insert into fantasy_players (name, position, price, xi, active, start_price)
  select r.new_name, p.position, p.price, p.xi, p.active, p.start_price from fantasy_players p join removing r on p.name = r.old_name
  on conflict (name) do nothing;
delete from fantasy_points p using removing r where p.player = r.old_name and exists (select 1 from fantasy_points q where q.player = r.new_name and q.gw = p.gw);
update fantasy_points p set player = r.new_name from removing r where p.player = r.old_name;
delete from fantasy_price_history p using removing r where p.player = r.old_name and exists (select 1 from fantasy_price_history q where q.player = r.new_name and q.gw = p.gw);
update fantasy_price_history p set player = r.new_name from removing r where p.player = r.old_name;
delete from fantasy_player_overrides p using removing r where p.player = r.old_name and exists (select 1 from fantasy_player_overrides q where q.player = r.new_name);
update fantasy_player_overrides p set player = r.new_name from removing r where p.player = r.old_name;
update fantasy_entries e set players = array_replace(e.players, r.old_name, r.new_name), bench = array_replace(e.bench, r.old_name, r.new_name),
    captain = case when e.captain = r.old_name then r.new_name else e.captain end,
    vice = case when e.vice = r.old_name then r.new_name else e.vice end
  from removing r where r.old_name = any(e.players || e.bench);
delete from fantasy_players p using removing r where p.name = r.old_name;
alter table public.fantasy_entries enable trigger user;
commit;

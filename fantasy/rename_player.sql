-- =====================================================================
-- Hessle CC · Fantasy and Cards: someone asked to be taken off the site (pipeline/manual/PRIVACY.md, step 4)
-- Put their name and the label shown instead between the quotes on the two lines below, then paste the whole file into
-- Supabase: SQL Editor -> New query -> Run. It changes their name in saved teams, points, prices,
-- card collections, gifts and joke cards. All or nothing.
-- Don't save the filled-in copy to GitHub: that is public.
-- =====================================================================
begin;
create temp table removing on commit drop as select
  'PUT THEIR FULL NAME HERE'::text as old_name,
  'Player A'::text                 as new_name;

do $$ begin
  if not exists (select 1 from fantasy_players p join removing r on p.name = r.old_name)
     and not exists (select 1 from fantasy_points p join removing r on p.player = r.old_name)
     and not exists (select 1 from cards_collections c, removing r where c.me = r.old_name or strpos(c.have::text, r.old_name) > 0)
     and not exists (select 1 from cards_jokes j, removing r where r.old_name in (j.p1, j.p2)) then
    raise exception 'Nobody by that name in the fantasy game or on a card. Check the spelling (nothing was changed).';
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

-- Cards. A card's id has the name in it ("S:Their Name:2026", or "...:One Name&Another:..." when two share a card).
create function pg_temp.new_id(id text) returns text language sql as $$
  select regexp_replace(id, '(^|[:&])' || regexp_replace(old_name, '([^[:alnum:] ])', '\\\1', 'g') || '(?=$|[:&])', '\1' || replace(new_name, '\', ''), 'g') from removing $$;
update cards_collections c set
    have = (select coalesce(jsonb_object_agg(id, n), '{}'::jsonb) from (select pg_temp.new_id(k.key) as id, sum((k.value #>> '{}')::numeric) as n from jsonb_each(c.have) k group by 1) x),
    me = case when c.me = r.old_name then r.new_name else c.me end
  from removing r where c.me = r.old_name or strpos(c.have::text, r.old_name) > 0;
update cards_gifts g set card_id = pg_temp.new_id(g.card_id), note = replace(g.note, r.old_name, r.new_name)
  from removing r where strpos(coalesce(g.card_id, '') || coalesce(g.note, ''), r.old_name) > 0;
update cards_jokes j set p1 = replace(j.p1, r.old_name, r.new_name), p2 = replace(j.p2, r.old_name, r.new_name),
    title = left(replace(j.title, r.old_name, r.new_name), 40), line = left(replace(j.line, r.old_name, r.new_name), 120)
  from removing r where strpos(concat_ws(' ', j.p1, j.p2, j.title, j.line), r.old_name) > 0;
commit;

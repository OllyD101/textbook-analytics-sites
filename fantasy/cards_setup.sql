-- =====================================================================
-- Hessle CC · The Hammers Collection (card game) — Supabase setup
-- Uses the same project and logins as Fantasy Cricket.
-- Paste this whole file into Supabase: SQL Editor -> New query -> Run.
-- Safe to run more than once.
-- =====================================================================

-- One row per player of the game: their cards, points and packs.
-- Anyone can look at anyone's collection; only you can change your own.
create table if not exists public.cards_collections (
  user_id       uuid primary key references auth.users(id) on delete cascade,
  display_name  text not null check (char_length(btrim(display_name)) between 1 and 40),
  have          jsonb not null default '{}'::jsonb,      -- card id -> how many copies
  cards         text[] not null default '{}'::text[],    -- the ids you own (for "who has this card?")
  pts           int not null default 0 check (pts >= 0),
  packs         int not null default 0 check (packs between 0 and 100),
  last_week     timestamptz,                             -- the Monday your free packs were last topped up
  starter       boolean not null default false,
  me            text,                                    -- the Hessle player you said you are, if any
  n_cards       int not null default 0,
  n_legend      int not null default 0,
  n_one         int not null default 0,
  n_sets        int not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists cards_collections_cards on public.cards_collections using gin (cards);
create index if not exists cards_collections_rank on public.cards_collections (n_cards desc);

-- 1 of 1 cards: whoever pulls one first owns it, and nobody else ever can.
create table if not exists public.cards_one_owners (
  card_id       text primary key,
  user_id       uuid not null references auth.users(id) on delete cascade,
  display_name  text,
  claimed_at    timestamptz not null default now()
);

alter table public.cards_collections enable row level security;
drop policy if exists "anyone can view collections" on public.cards_collections;
drop policy if exists "add your own collection"     on public.cards_collections;
drop policy if exists "update your own collection"  on public.cards_collections;
create policy "anyone can view collections" on public.cards_collections for select to anon, authenticated using (true);
create policy "add your own collection"     on public.cards_collections for insert to authenticated with check (user_id = auth.uid());
create policy "update your own collection"  on public.cards_collections for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select on public.cards_collections to anon, authenticated;
grant insert, update on public.cards_collections to authenticated;

alter table public.cards_one_owners enable row level security;
drop policy if exists "anyone can see 1 of 1 owners" on public.cards_one_owners;
drop policy if exists "claim a 1 of 1 for yourself"  on public.cards_one_owners;
create policy "anyone can see 1 of 1 owners" on public.cards_one_owners for select to anon, authenticated using (true);
create policy "claim a 1 of 1 for yourself"  on public.cards_one_owners for insert to authenticated with check (user_id = auth.uid());
grant select on public.cards_one_owners to anon, authenticated;
grant insert on public.cards_one_owners to authenticated;

-- What a collection can hold. The page does the opening of packs, so this can't tell a lucky pack from a made-up one. It does
-- keep the size sensible (live scores and alerts share this database), and works the leaderboard counts out from the cards
-- themselves, so nobody can claim more than they hold.
create or replace function public.cards_touch() returns trigger language plpgsql set search_path = public as $$
begin
  if jsonb_typeof(new.have) is distinct from 'object' or octet_length(new.have::text) > 400000 then
    raise exception 'That isn''t a card collection.';
  end if;
  if exists (select 1 from jsonb_each(new.have) c where char_length(c.key) > 120 or case when jsonb_typeof(c.value) = 'number'
             then (c.value #>> '{}')::numeric not between 1 and 1000000 or (c.value #>> '{}')::numeric % 1 <> 0 else true end) then
    raise exception 'That isn''t a card collection.';
  end if;
  new.cards    := array(select jsonb_object_keys(new.have) order by 1);
  if cardinality(new.cards) > 5000 then raise exception 'That isn''t a card collection.'; end if;
  new.n_cards  := cardinality(new.cards);
  new.n_legend := (select count(*) from unnest(new.cards) c where c like 'L:%');
  new.n_one    := (select count(*) from unnest(new.cards) c where c like 'R:%'     -- not one that somebody else owns
                    and not exists (select 1 from cards_one_owners o where o.card_id = c and o.user_id <> new.user_id));
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists cards_touch on public.cards_collections;
create trigger cards_touch before insert or update on public.cards_collections for each row execute function public.cards_touch();

-- "not valid": checked on every save from now on, without stopping at a row that was already there
alter table public.cards_collections drop constraint if exists cards_sensible;
alter table public.cards_collections add constraint cards_sensible
  check (pts <= 100000000 and n_sets between 0 and 1000 and coalesce(char_length(me), 0) <= 80) not valid;

-- The 1 of 1s there are (the 'R:' cards in docs/cards.html; a test checks the two lists agree)
alter table public.cards_one_owners drop constraint if exists cards_real_one;
alter table public.cards_one_owners add constraint cards_real_one check (coalesce(char_length(display_name), 0) <= 40 and card_id in (
  'R:hs', 'R:bb', 'R:runs', 'R:wk', 'R:g', 'R:motm', 'R:ducks', 'R:golden', 'R:sixes', 'R:long', 'R:leaky', 'R:miser', 'R:tail',
  'R:srun', 'R:swk', 'R:smotm', 'R:day1')) not valid;

-- To start the card game again from nothing (keeps Fantasy untouched):
--   truncate public.cards_collections, public.cards_one_owners;

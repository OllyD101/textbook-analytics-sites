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

-- Keep updated_at honest
create or replace function public.cards_touch() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists cards_touch on public.cards_collections;
create trigger cards_touch before update on public.cards_collections for each row execute function public.cards_touch();

-- To start the card game again from nothing (keeps Fantasy untouched):
--   truncate public.cards_collections, public.cards_one_owners;

-- =====================================================================
-- Hessle CC · The Hammers Collection — admin tools
-- Run AFTER cards_setup.sql. Paste into Supabase: SQL Editor -> New query -> Run.
-- Safe to run more than once. Admins are the same people as Fantasy admins (fantasy_admins).
-- =====================================================================

-- Extra columns: packs opened (for the activity numbers)
alter table public.cards_collections add column if not exists opened int not null default 0;

-- Admins can fix or remove anyone's collection
drop policy if exists "admins update any collection" on public.cards_collections;
drop policy if exists "admins delete collections"    on public.cards_collections;
create policy "admins update any collection" on public.cards_collections for update to authenticated using (public.fantasy_is_admin()) with check (true);
create policy "admins delete collections"    on public.cards_collections for delete to authenticated using (public.fantasy_is_admin());
grant delete on public.cards_collections to authenticated;

-- Admins can release a 1 of 1 back into the packs
drop policy if exists "admins release 1 of 1s" on public.cards_one_owners;
create policy "admins release 1 of 1s" on public.cards_one_owners for delete to authenticated using (public.fantasy_is_admin());
grant delete on public.cards_one_owners to authenticated;

-- Gifts: packs, points or a card from an admin, to one person or everyone.
-- The player's own page picks a gift up and adds it, so nothing an admin sends can be overwritten.
create table if not exists public.cards_gifts (
  id          bigint generated always as identity primary key,
  user_id     uuid references auth.users(id) on delete cascade,   -- null = everyone
  packs       int not null default 0 check (packs between 0 and 100),
  pts         int not null default 0 check (pts between 0 and 100000),
  card_id     text,
  kind        text not null default 'gift' check (kind in ('gift', 'reset', 'remove')),
  note        text,
  created_by  uuid default auth.uid(),
  created_at  timestamptz not null default now()
);
create table if not exists public.cards_gift_claims (
  gift_id     bigint not null references public.cards_gifts(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  claimed_at  timestamptz not null default now(),
  primary key (gift_id, user_id)
);
alter table public.cards_gifts enable row level security;
alter table public.cards_gift_claims enable row level security;
drop policy if exists "see your gifts"        on public.cards_gifts;
drop policy if exists "admins send gifts"     on public.cards_gifts;
drop policy if exists "admins delete gifts"   on public.cards_gifts;
create policy "see your gifts"      on public.cards_gifts for select to authenticated using (user_id = auth.uid() or user_id is null or public.fantasy_is_admin());
create policy "admins send gifts"   on public.cards_gifts for insert to authenticated with check (public.fantasy_is_admin());
create policy "admins delete gifts" on public.cards_gifts for delete to authenticated using (public.fantasy_is_admin());
grant select, insert, delete on public.cards_gifts to authenticated;
drop policy if exists "see your claims"   on public.cards_gift_claims;
drop policy if exists "claim your gifts"  on public.cards_gift_claims;
create policy "see your claims"  on public.cards_gift_claims for select to authenticated using (user_id = auth.uid() or public.fantasy_is_admin());
create policy "claim your gifts" on public.cards_gift_claims for insert to authenticated with check (user_id = auth.uid());
grant select, insert on public.cards_gift_claims to authenticated;

-- Settings the admin page can change (special edition dates)
create table if not exists public.cards_settings (
  key         text primary key,
  value       jsonb not null,
  updated_at  timestamptz not null default now()
);
alter table public.cards_settings enable row level security;
drop policy if exists "anyone reads settings"   on public.cards_settings;
drop policy if exists "admins change settings"  on public.cards_settings;
create policy "anyone reads settings"  on public.cards_settings for select to anon, authenticated using (true);
create policy "admins change settings" on public.cards_settings for all to authenticated using (public.fantasy_is_admin()) with check (public.fantasy_is_admin());
grant select on public.cards_settings to anon, authenticated;
grant insert, update, delete on public.cards_settings to authenticated;

-- Admins, managed from the card game's Admin tab (the same admins as Fantasy)
create or replace function public.cards_admins()
returns table (email text, added_at timestamptz) language plpgsql stable security definer set search_path = public as $$
begin
  if not public.fantasy_is_admin() then raise exception 'Admins only'; end if;
  return query select u.email::text, a.added_at from fantasy_admins a join auth.users u on u.id = a.user_id order by a.added_at;
end $$;
create or replace function public.cards_add_admin(p_email text)
returns boolean language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  if not public.fantasy_is_admin() then raise exception 'Admins only'; end if;
  select id into uid from auth.users where lower(email) = lower(btrim(p_email));
  if uid is null then return false; end if;
  insert into fantasy_admins (user_id) values (uid) on conflict (user_id) do nothing;
  return true;
end $$;
create or replace function public.cards_remove_admin(p_email text)
returns boolean language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  if not public.fantasy_is_admin() then raise exception 'Admins only'; end if;
  select id into uid from auth.users where lower(email) = lower(btrim(p_email));
  if uid is null then return false; end if;
  if uid = auth.uid() then raise exception 'You can’t remove yourself'; end if;
  delete from fantasy_admins where user_id = uid;
  return true;
end $$;
grant execute on function public.cards_admins(), public.cards_add_admin(text), public.cards_remove_admin(text) to authenticated;
grant execute on function public.fantasy_is_admin() to authenticated;

-- Dressing Room cards: joke cards written by admins (added in the Admin tab, switched on or off there)
create table if not exists public.cards_jokes (
  id          bigint generated always as identity primary key,
  title       text not null check (char_length(btrim(title)) between 1 and 40),
  line        text check (char_length(line) <= 120),
  p1          text not null,
  p2          text,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);
alter table public.cards_jokes enable row level security;
drop policy if exists "anyone sees live jokes" on public.cards_jokes;
drop policy if exists "admins manage jokes"    on public.cards_jokes;
create policy "anyone sees live jokes" on public.cards_jokes for select to anon, authenticated using (active or public.fantasy_is_admin());
create policy "admins manage jokes"    on public.cards_jokes for all to authenticated using (public.fantasy_is_admin()) with check (public.fantasy_is_admin());
grant select on public.cards_jokes to anon, authenticated;
grant insert, update, delete on public.cards_jokes to authenticated;
-- the first one
insert into public.cards_jokes (title, line, p1, p2)
select 'JORDAN''S LAPDOG', 'Where Jordan goes, Jonny follows.', 'Jonny Leighton', 'Jordan Callis'
where not exists (select 1 from public.cards_jokes where p1 = 'Jonny Leighton' and p2 = 'Jordan Callis');

-- =====================================================================
-- Hessle CC · Post maker (textbookanalytics.co.uk/posts.html): one person's page, and the player photos it uses
-- 1. Change the email on the line marked below to the one you sign in to Fantasy with.
-- 2. Paste it all into Supabase: SQL Editor -> New query -> Run. Safe to run more than once.
-- Fantasy admins can't open the post maker unless they're on this list too.
-- =====================================================================

create table if not exists public.post_maker_people (
  user_id   uuid primary key references auth.users(id) on delete cascade,
  added_at  timestamptz not null default now()
);
alter table public.post_maker_people enable row level security;
drop policy if exists "see yourself on the list" on public.post_maker_people;
create policy "see yourself on the list" on public.post_maker_people for select to authenticated using (user_id = auth.uid());
revoke all on public.post_maker_people from anon, authenticated;
grant select on public.post_maker_people to authenticated;

create or replace function public.post_maker_ok()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.post_maker_people where user_id = auth.uid());
$$;
revoke all on function public.post_maker_ok() from public, anon;
grant execute on function public.post_maker_ok() to authenticated;

-- Who each photo is of, and how he's lined up in it. The photos themselves are in the private store below.
create table if not exists public.post_photos (
  name        text primary key check (char_length(name) between 2 and 80),
  file        text not null unique check (file ~ '^[a-z0-9-]{1,80}\.(webp|png)$'),
  meta        jsonb not null,
  updated_at  timestamptz not null default now()
);
alter table public.post_photos enable row level security;
drop policy if exists "post maker reads photos"   on public.post_photos;
drop policy if exists "post maker adds photos"    on public.post_photos;
drop policy if exists "post maker changes photos" on public.post_photos;
drop policy if exists "post maker removes photos" on public.post_photos;
create policy "post maker reads photos"   on public.post_photos for select to authenticated using (public.post_maker_ok());
create policy "post maker adds photos"    on public.post_photos for insert to authenticated with check (public.post_maker_ok());
create policy "post maker changes photos" on public.post_photos for update to authenticated using (public.post_maker_ok()) with check (public.post_maker_ok());
create policy "post maker removes photos" on public.post_photos for delete to authenticated using (public.post_maker_ok());
revoke all on public.post_photos from anon, authenticated;
grant select, insert, update, delete on public.post_photos to authenticated;
grant all on public.post_photos to service_role;

-- The private store for the pictures: no public links, 8 MB a photo at most
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('post-photos', 'post-photos', false, 8388608, array['image/webp', 'image/png'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "post maker reads pictures"   on storage.objects;
drop policy if exists "post maker adds pictures"    on storage.objects;
drop policy if exists "post maker changes pictures" on storage.objects;
drop policy if exists "post maker removes pictures" on storage.objects;
create policy "post maker reads pictures"   on storage.objects for select to authenticated using (bucket_id = 'post-photos' and public.post_maker_ok());
create policy "post maker adds pictures"    on storage.objects for insert to authenticated with check (bucket_id = 'post-photos' and public.post_maker_ok());
create policy "post maker changes pictures" on storage.objects for update to authenticated using (bucket_id = 'post-photos' and public.post_maker_ok()) with check (bucket_id = 'post-photos' and public.post_maker_ok());
create policy "post maker removes pictures" on storage.objects for delete to authenticated using (bucket_id = 'post-photos' and public.post_maker_ok());

-- >>> CHANGE THIS EMAIL to the one you sign in to Fantasy with <<<
insert into public.post_maker_people (user_id)
select id from auth.users where lower(email) = lower('your.email@example.com')
on conflict (user_id) do nothing;

-- Check: this should show one row, with your email. No rows means the email above isn't a Fantasy account.
select u.email, p.added_at from public.post_maker_people p join auth.users u on u.id = p.user_id;

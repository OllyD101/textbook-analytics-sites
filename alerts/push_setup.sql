-- =====================================================================
-- Hessle CC · Notifications: the sign-up list (push_subscriptions) and the three functions the site calls
-- Paste this whole file into Supabase: SQL Editor -> New query -> Run. Safe to run more than once, and on a project
-- that already has these: it adds what's missing and resets the rules to the ones below. All or nothing.
--
-- The rules: a visitor (the public "anon" key every browser has) can't read or change the list directly. They can
-- only add their own phone, change its choices, or remove it, through the three functions, and only by knowing that
-- phone's push address (which only that phone has). The automation reads the list with the service key.
-- (This file replaces the earlier notification_choices.sql: the choices column is here.)
--
-- Made-up sign-ups: anyone can call the sign-up function, so a new phone is "waiting" until a notification has really
-- reached it (ok_at, set by pipeline/notify.py). Real phones never lose their place to made-up ones: when too many are
-- waiting, one of the waiting makes room, from whichever connection sent the most. A connection can add 60 new phones an hour.
-- Fantasy reminders: a phone is tied to a team (fantasy_user) only by the signed-in owner of that team.
-- =====================================================================
begin;

create table if not exists public.push_subscriptions (
  endpoint   text primary key,
  p256dh     text not null,
  auth       text not null,
  prefs      jsonb,
  created_at timestamptz not null default now(),
  last_seen  timestamptz not null default now()
);
alter table public.push_subscriptions add column if not exists prefs jsonb;
alter table public.push_subscriptions add column if not exists fails int not null default 0;   -- sends that failed in a row
alter table public.push_subscriptions add column if not exists created_at timestamptz not null default now();
alter table public.push_subscriptions add column if not exists last_seen timestamptz not null default now();
alter table public.push_subscriptions add column if not exists src text;   -- which connection a waiting phone signed up from, scrambled (push_source)
alter table public.push_subscriptions add column if not exists fantasy_user uuid references auth.users (id) on delete cascade;
do $$ begin   -- phones already here when this was added keep their place
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'push_subscriptions' and column_name = 'ok_at') then
    alter table public.push_subscriptions add column ok_at timestamptz;
    update public.push_subscriptions set ok_at = now();
  end if;
end $$;
create index if not exists push_subscriptions_waiting on public.push_subscriptions (src, created_at) where ok_at is null;
create unique index if not exists push_subscriptions_endpoint_key on public.push_subscriptions (endpoint);

alter table public.push_subscriptions enable row level security;
revoke all on table public.push_subscriptions from anon, authenticated;

-- The secret that scrambles connections, so the list never holds an internet address. Nobody but the functions below can read it.
create table if not exists public.push_salt (one boolean primary key default true check (one), salt text not null);
alter table public.push_salt enable row level security;
revoke all on table public.push_salt from anon, authenticated;
insert into public.push_salt (salt) values (gen_random_uuid()::text || gen_random_uuid()::text) on conflict do nothing;

-- The visitor's connection, scrambled; null when it isn't known. Cloudflare's own header first: a visitor can put anything in
-- the other. An IPv6 home or phone has billions of addresses, so its first half counts as one.
create or replace function public.push_source()
returns text language plpgsql stable security definer set search_path = public as $$
declare h json; a inet;
begin
  h := nullif(current_setting('request.headers', true), '')::json;
  a := nullif(trim(coalesce(h->>'cf-connecting-ip', split_part(h->>'x-forwarded-for', ',', 1))), '')::inet;
  if a is null then return null; end if;
  if family(a) = 6 then a := network(set_masklen(a, 64)); end if;
  return left(encode(sha256(convert_to((select salt from push_salt) || a::text, 'UTF8')), 'hex'), 24);
exception when others then return null;
end $$;
revoke all on function public.push_source() from public, anon, authenticated;

drop function if exists public.push_subscribe(text, text, text);
create function public.push_subscribe(p_endpoint text, p_p256dh text, p_auth text)
returns void language plpgsql security definer set search_path = public as $$
declare from_where text; busiest text;
begin
  if p_endpoint is null or p_endpoint !~ '^https://' or length(p_endpoint) > 1000
     or coalesce(length(p_p256dh), 0) not between 1 and 200 or coalesce(length(p_auth), 0) not between 1 and 100 then
    raise exception 'not a push address';
  end if;
  -- only the services that really deliver notifications (Google, Apple, Mozilla, Microsoft): pipeline/notify.py has the same list
  if p_endpoint !~ '^https://(fcm\.googleapis\.com|android\.googleapis\.com|jmt17\.google\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)/' then
    raise exception 'not a push address';
  end if;
  -- the keys every real browser makes: a 65-byte public key (starts with B) and a 16-byte secret, in base64
  if p_p256dh !~ '^B[A-Za-z0-9_+/-]{86}=?$' or p_auth !~ '^[A-Za-z0-9_+/-]{22}={0,2}$' then
    raise exception 'not a push address';
  end if;
  if not exists (select 1 from push_subscriptions where endpoint = p_endpoint) then
    perform pg_advisory_xact_lock(hashtext('push_subscribe'));
    from_where := push_source();
    if from_where is not null and (select count(*) from push_subscriptions where ok_at is null and src = from_where and created_at > now() - interval '1 hour') >= 60 then
      raise exception 'too many sign-ups just now, try again later';
    end if;
    update push_subscriptions set src = null where src is not null and created_at < now() - interval '30 days';
    -- 3,000 can wait at once: past that the oldest from the busiest connection makes room, never a phone that has had a notification
    if (select count(*) from push_subscriptions where ok_at is null) >= 3000 then
      select src into busiest from push_subscriptions where ok_at is null group by src order by count(*) desc limit 1;
      delete from push_subscriptions where endpoint = (select endpoint from push_subscriptions where ok_at is null and src is not distinct from busiest order by created_at limit 1);
    end if;
  end if;
  insert into push_subscriptions (endpoint, p256dh, auth, last_seen, src) values (p_endpoint, p_p256dh, p_auth, now(), from_where)
  on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, last_seen = now(), fails = 0;
end $$;

drop function if exists public.push_set_prefs(text, jsonb);
create function public.push_set_prefs(p_endpoint text, p_prefs jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if jsonb_typeof(p_prefs) is distinct from 'object' or pg_column_size(p_prefs) > 4000 then
    raise exception 'choices must be a small object';
  end if;
  -- only the choices the site has. Whose fantasy team a phone hears about is never taken from here: it's the signed-in
  -- player's own (auth.uid), kept while reminders stay on, and gone when they're turned off.
  update push_subscriptions set last_seen = now(),
    prefs = (select coalesce(jsonb_object_agg(key, value), '{}') from jsonb_each(p_prefs)
             where key in ('xis', 'gameday', 'results', 'stream', 'breaks', 'milestones', 'wickets', 'overs', 'news', 'fantasy')),
    fantasy_user = case when p_prefs->'fantasy' is distinct from 'true'::jsonb then null
                        when auth.uid() is not null and p_prefs->>'fantasy_user' = auth.uid()::text then auth.uid()
                        else fantasy_user end
  where endpoint = p_endpoint;
end $$;

drop function if exists public.push_unsubscribe(text);
create function public.push_unsubscribe(p_endpoint text)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from push_subscriptions where endpoint = p_endpoint;
end $$;

delete from public.push_subscriptions where endpoint !~ '^https://(fcm\.googleapis\.com|android\.googleapis\.com|jmt17\.google\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)/';

revoke all on function public.push_subscribe(text, text, text), public.push_set_prefs(text, jsonb), public.push_unsubscribe(text) from public;
grant execute on function public.push_subscribe(text, text, text), public.push_set_prefs(text, jsonb), public.push_unsubscribe(text) to anon, authenticated;

commit;

-- =====================================================================
-- Hessle CC · Notifications: the sign-up list (push_subscriptions) and the three functions the site calls
-- Paste this whole file into Supabase: SQL Editor -> New query -> Run. Safe to run more than once, and on a project
-- that already has these: it adds what's missing and resets the rules to the ones below. All or nothing.
--
-- The rules: a visitor (the public "anon" key every browser has) can't read or change the list directly. They can
-- only add their own phone, change its choices, or remove it, through the three functions, and only by knowing that
-- phone's push address (which only that phone has). The automation reads the list with the service key.
-- (This file replaces the earlier notification_choices.sql: the choices column is here.)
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
alter table public.push_subscriptions add column if not exists created_at timestamptz not null default now();
alter table public.push_subscriptions add column if not exists last_seen timestamptz not null default now();
create unique index if not exists push_subscriptions_endpoint_key on public.push_subscriptions (endpoint);

alter table public.push_subscriptions enable row level security;
revoke all on table public.push_subscriptions from anon, authenticated;

drop function if exists public.push_subscribe(text, text, text);
create function public.push_subscribe(p_endpoint text, p_p256dh text, p_auth text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_endpoint is null or p_endpoint !~ '^https://' or length(p_endpoint) > 1000
     or coalesce(length(p_p256dh), 0) not between 1 and 200 or coalesce(length(p_auth), 0) not between 1 and 100 then
    raise exception 'not a push address';
  end if;
  insert into push_subscriptions (endpoint, p256dh, auth, last_seen) values (p_endpoint, p_p256dh, p_auth, now())
  on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, last_seen = now();
end $$;

drop function if exists public.push_set_prefs(text, jsonb);
create function public.push_set_prefs(p_endpoint text, p_prefs jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if jsonb_typeof(p_prefs) is distinct from 'object' or pg_column_size(p_prefs) > 4000 then
    raise exception 'choices must be a small object';
  end if;
  update push_subscriptions set prefs = p_prefs, last_seen = now() where endpoint = p_endpoint;
end $$;

drop function if exists public.push_unsubscribe(text);
create function public.push_unsubscribe(p_endpoint text)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from push_subscriptions where endpoint = p_endpoint;
end $$;

revoke all on function public.push_subscribe(text, text, text), public.push_set_prefs(text, jsonb), public.push_unsubscribe(text) from public;
grant execute on function public.push_subscribe(text, text, text), public.push_set_prefs(text, jsonb), public.push_unsubscribe(text) to anon, authenticated;

commit;

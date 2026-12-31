-- Security check: read-only, changes nothing. Paste into Supabase > SQL editor and press Run.
-- One row per table the website can reach: is row security on, and what can the public key (anon, which every
-- visitor has) and a signed-in player (authenticated) do? Row security on + a policy is what actually decides; the
-- second result lists every policy so the two can be read together.
--
-- What it should show, once push_setup.sql and live_scores_setup.sql have been run:
--   * row_security_on = true on every table
--   * push_subscriptions: every anon_* and signed_in_* column false
--   * push_salt: every anon_* and signed_in_* column false, and nobody can run push_source
--   * live_scores: anon_read true, every other anon_* and signed_in_* false; one policy, "anyone can read live scores"
--   * the third result: push_subscribe, push_set_prefs, push_unsubscribe are "security definer" and anon can run them;
--     fantasy_delete_my_account is too, but only for signed-in players (anon_can_run false)
--
-- What to look for:
--   * row_security_on = false on any table  -> anyone could do whatever anon_* says, to every row
--   * anon_insert / anon_update / anon_delete = true on live_scores or push_subscriptions -> look at its policies:
--     only the pipeline (service key) should ever write these
select c.relname                                               as table_name,
       c.relrowsecurity                                        as row_security_on,
       has_table_privilege('anon', c.oid, 'SELECT')             as anon_read,
       has_table_privilege('anon', c.oid, 'INSERT')             as anon_insert,
       has_table_privilege('anon', c.oid, 'UPDATE')             as anon_update,
       has_table_privilege('anon', c.oid, 'DELETE')             as anon_delete,
       has_table_privilege('authenticated', c.oid, 'INSERT')    as signed_in_insert,
       has_table_privilege('authenticated', c.oid, 'UPDATE')    as signed_in_update,
       has_table_privilege('authenticated', c.oid, 'DELETE')    as signed_in_delete
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind in ('r', 'p')
order by 1;

select tablename, policyname, roles, cmd, qual as who_it_applies_to, with_check
from pg_policies where schemaname = 'public'
order by tablename, cmd, policyname;

select p.proname                                             as function_name,
       p.prosecdef                                           as security_definer,
       has_function_privilege('anon', p.oid, 'EXECUTE')         as anon_can_run,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') as signed_in_can_run,
       pg_get_function_identity_arguments(p.oid)             as arguments
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
order by 1;

-- The sign-up list in numbers. "waiting" phones haven't had a notification yet; "with_a_connection" should go up when a new phone
-- signs up (if it stays 0, the database can't see which connection a sign-up came from, and only the 3,000 limit applies).
select count(*) as phones, count(ok_at) as reached, count(*) - count(ok_at) as waiting, count(src) as with_a_connection,
       count(fantasy_user) as tied_to_a_fantasy_team
from public.push_subscriptions;

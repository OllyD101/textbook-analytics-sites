-- Security check: read-only, changes nothing. Paste into Supabase > SQL editor and press Run.
-- One row per table the website can reach: is row security on, and what can the public key (anon, which every
-- visitor has) and a signed-in player (authenticated) do? Row security on + a policy is what actually decides; the
-- second result lists every policy so the two can be read together.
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

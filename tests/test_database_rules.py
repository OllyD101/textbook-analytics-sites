"""The setup SQL run on a real, throwaway Postgres: what a visitor can and can't do, not just what the file says.
Skipped where Postgres isn't installed (GitHub's runners have it).

    python3 -m pytest tests/test_database_rules.py -q
"""
import glob
import os
import pathlib
import shutil
import subprocess
import tempfile

import pytest

ROOT = pathlib.Path(__file__).resolve().parents[1]
BIN = (sorted(glob.glob("/usr/lib/postgresql/*/bin")) or [os.path.dirname(shutil.which("initdb") or "")])[-1]
pytestmark = pytest.mark.skipif(not (BIN and os.path.exists(os.path.join(BIN, "initdb"))), reason="Postgres isn't installed")
SUPABASE = """create role anon; create role authenticated; create role service_role; create schema auth;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema public, auth to anon, authenticated;"""


@pytest.fixture(scope="module")
def db():
    d = tempfile.mkdtemp(prefix="pg")
    as_pg = []
    if os.geteuid() == 0:   # Postgres won't run as root
        shutil.chown(d, "postgres"); as_pg = ["runuser", "-u", "postgres", "--"]
    run = lambda *a: subprocess.run([*as_pg, os.path.join(BIN, a[0]), *a[1:]], check=True, capture_output=True, text=True, cwd=d)
    run("initdb", "-D", d + "/data", "-U", "postgres", "-A", "trust")
    run("pg_ctl", "-D", d + "/data", "-w", "-l", d + "/log", "-o", f"-k {d} -c listen_addresses=''", "start")

    def sql(text, role=None):
        text = f"set role {role};\n{text}" if role else text
        r = subprocess.run([*as_pg, os.path.join(BIN, "psql"), "-h", d, "-U", "postgres", "-qAtX", "-v", "ON_ERROR_STOP=1"], input=text, capture_output=True, text=True, cwd=d)
        return r.stdout.strip() if r.returncode == 0 else "ERROR " + r.stderr.strip()
    assert sql(SUPABASE) == ""
    for f in ("alerts/push_setup.sql", "fantasy/supabase_setup.sql"):
        for _ in range(2):   # "safe to run more than once"
            out = sql((ROOT / f).read_text(encoding="utf-8"))
            assert not out.startswith("ERROR"), (f, out)
    yield sql
    run("pg_ctl", "-D", d + "/data", "-m", "immediate", "stop")
    shutil.rmtree(d, ignore_errors=True)


GOOD = "https://fcm.googleapis.com/fcm/send/"
sub = lambda e: f"select push_subscribe('{e}', 'k', 'a')"


def test_a_visitor_can_add_a_phone_but_not_any_address(db):
    for e in (GOOD + "one", "https://web.push.apple.com/x", "https://updates.push.services.mozilla.com/wpush/v2/x", "https://wns2-par02p.notify.windows.com/w/?token=x"):
        assert db(sub(e), "anon") == "", e
    for e in ("https://slow.example/x", "https://fcm.googleapis.com.evil.example/x", "https://fcm.googleapis.com@evil.example/x", "http://fcm.googleapis.com/x", "https://evil.example/#https://web.push.apple.com/"):
        assert "not a push address" in db(sub(e), "anon"), e
    assert db("select count(*) from push_subscriptions") == "4"


def test_a_visitor_cannot_read_or_change_the_list(db):
    for q in ("select * from push_subscriptions", "delete from push_subscriptions", "update push_subscriptions set prefs = '{}'",
              "insert into push_subscriptions (endpoint, p256dh, auth) values ('https://x', 'k', 'a')"):
        for role in ("anon", "authenticated"):
            assert "permission denied" in db(q, role), (role, q)


def test_a_flood_of_sign_ups_is_stopped_and_the_phones_already_there_still_work(db):
    db("delete from push_subscriptions")
    assert db(sub(GOOD + "mine"), "anon") == ""
    db(f"insert into push_subscriptions (endpoint, p256dh, auth) select '{GOOD}f' || i, 'k', 'a' from generate_series(1, 299) i")
    assert "too many sign-ups" in db(sub(GOOD + "new"), "anon")
    db(f"update push_subscriptions set fails = 3 where endpoint = '{GOOD}mine'")
    assert db(sub(GOOD + "mine"), "anon") == "" and db(f"select fails from push_subscriptions where endpoint = '{GOOD}mine'") == "0"
    db("update push_subscriptions set created_at = now() - interval '2 hours'")
    assert db(sub(GOOD + "new"), "anon") == ""


def test_renaming_a_removed_player_reaches_every_table(db):
    u = "00000000-0000-0000-0000-000000000001"
    ready = db(f"""insert into auth.users values ('{u}');
      alter table fantasy_entries disable trigger user;
      insert into fantasy_gameweeks (gw, season, deadline) values ('2026-05-02', 2026, '2026-05-02 11:00+00');
      insert into fantasy_players (name, position, price, active, start_price) values ('Sam Example', 'BAT', 5, false, 5), ('Player A', 'BAT', 5, true, 5), ('Ann Other', 'WK', 5, true, 5);
      insert into fantasy_points (player, gw, points) values ('Sam Example', '2026-05-02', 40);
      insert into fantasy_price_history (player, gw, price) values ('Sam Example', '2026-05-02', 5), ('Player A', '2026-05-02', 5);
      insert into fantasy_player_overrides (player, position) values ('Sam Example', 'AR');
      insert into fantasy_managers (user_id, team_name, manager_name) values ('{u}', 'Team', 'Me');
      insert into fantasy_entries (user_id, gw, players, bench, captain, vice) values ('{u}', '2026-05-02', '{{Sam Example,Ann Other}}', '{{}}', 'Sam Example', 'Ann Other');
      alter table fantasy_entries enable trigger user;""")
    assert ready == "", ready
    f = (ROOT / "fantasy" / "rename_player.sql").read_text(encoding="utf-8")
    assert "Nobody by that name" in db(f)                                   # not filled in: nothing happens
    assert db(f.replace("PUT THEIR FULL NAME HERE", "Sam Example")) == ""
    dump = db("select string_agg(t::text, '|') from (select row_to_json(p) t from fantasy_players p union all select row_to_json(p) from fantasy_points p "
              "union all select row_to_json(p) from fantasy_price_history p union all select row_to_json(p) from fantasy_player_overrides p union all select row_to_json(p) from fantasy_entries p) x")
    assert "Sam Example" not in dump and dump.count("Player A") >= 5, dump
    assert db("select points from fantasy_points where player = 'Player A'") == "40"
    assert db("select tgenabled from pg_trigger where tgname = 'fantasy_check_entry'") == "O"   # the deadline rules are back on

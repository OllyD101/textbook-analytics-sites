"""The setup SQL run on a real, throwaway Postgres: what a visitor can and can't do, not just what the file says.
Skipped where Postgres isn't installed (GitHub's runners have it).

    python3 -m pytest tests/test_database_rules.py -q
"""
import glob
import os
import pathlib
import re
import shutil
import subprocess
import tempfile

import pytest

ROOT = pathlib.Path(__file__).resolve().parents[1]
BIN = (sorted(glob.glob("/usr/lib/postgresql/*/bin")) or [os.path.dirname(shutil.which("initdb") or "")])[-1]
pytestmark = pytest.mark.skipif(not (BIN and os.path.exists(os.path.join(BIN, "initdb"))), reason="Postgres isn't installed")
SUPABASE = """create role anon; create role authenticated; create role service_role; create schema auth;
create table auth.users (id uuid primary key, email text);
create function auth.role() returns text language sql stable as $$ select nullif(current_setting('request.jwt.claim.role', true), '') $$;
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
    for f in ("alerts/push_setup.sql", "fantasy/supabase_setup.sql", "fantasy/cards_setup.sql", "fantasy/cards_admin.sql"):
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


# ---- signed-in people: the website's requests carry who they are
BOSS, ANN, BOB = (f"00000000-0000-0000-0000-0000000000{n}" for n in ("a1", "a2", "a3"))


@pytest.fixture(scope="module")
def people(db):
    out = db(f"""insert into auth.users values ('{BOSS}', 'boss@x'), ('{ANN}', 'ann@x'), ('{BOB}', 'bob@x');
      insert into fantasy_admins (user_id) values ('{BOSS}');""")
    assert out == "", out

    def as_user(uid, q):
        return db(f"set request.jwt.claim.sub = '{uid}'; set request.jwt.claim.role = 'authenticated'; set role authenticated;\n{q}")
    return as_user


def collect(uid, have, **more):
    cols = {"user_id": f"'{uid}'", "display_name": "'Someone'", "have": f"'{have}'", **more}
    return f"insert into cards_collections ({', '.join(cols)}) values ({', '.join(str(v) for v in cols.values())})"


def test_only_admins_are_admins(db, people):
    assert [people(u, "select fantasy_is_admin()") for u in (BOSS, ANN)] == ["t", "f"]
    assert "ERROR" in people(ANN, f"insert into fantasy_admins (user_id) values ('{ANN}')")
    assert "Admins only" in people(ANN, "select cards_add_admin('ann@x')")
    assert "row-level security" in people(ANN, "insert into cards_gifts (packs) values (100)")
    assert people(BOSS, "insert into cards_gifts (packs) values (1)") == ""


def test_your_own_cards_and_nobody_elses(db, people):
    assert people(ANN, collect(ANN, '{"P:Ann": 1}')) == ""
    assert "row-level security" in people(BOB, collect(BOSS, "{}"))
    people(BOB, f"update cards_collections set have = '{{}}', pts = 0 where user_id = '{ANN}'")
    people(BOB, f"delete from cards_collections where user_id = '{ANN}'")
    assert db(f"select have from cards_collections where user_id = '{ANN}'") == '{"P:Ann": 1}'
    assert "ERROR" in db(f"set role anon; update cards_collections set pts = 1 where user_id = '{ANN}'")
    assert people(BOSS, f"update cards_collections set pts = 7 where user_id = '{ANN}'") == "" and db(f"select pts from cards_collections where user_id = '{ANN}'") == "7"


def test_a_collection_has_limits_and_honest_counts(db, people):
    up = lambda have, extra="": people(ANN, f"update cards_collections set have = {have}{extra} where user_id = '{ANN}'")
    assert up("""'{"P:Ann": 2, "L:Bob": 1}'""", ", n_cards = 9999, n_legend = 99, n_one = 17, cards = '{R:hs}'") == ""
    assert db(f"select n_cards, n_legend, n_one, cards from cards_collections where user_id = '{ANN}'") == "2|1|0|{L:Bob,P:Ann}"
    for bad in ("""'[1, 2]'""", """'{"P:Ann": "lots"}'""", """'{"P:Ann": -1}'""", """'{"P:Ann": 1.5}'""", """jsonb_build_object(repeat('x', 121), 1)""",
                "(select jsonb_object_agg('P:' || i, 1) from generate_series(1, 5001) i)", "jsonb_build_object('P:Ann', repeat('x', 500000))"):
        assert "a card collection" in up(bad), bad
    assert up("(select jsonb_object_agg('S:Some Long Player Name:' || i, 3) from generate_series(1, 4000) i)") == ""   # nearly three times every card there is
    for bad in ("pts = 100000001", "pts = -1", "packs = 101", "n_sets = 1001", "me = repeat('x', 81)", "display_name = repeat('x', 41)"):
        assert "violates check" in people(ANN, f"update cards_collections set {bad} where user_id = '{ANN}'"), bad


def test_a_one_of_one_has_one_owner(db, people):
    claim = lambda who, card, owner=None: people(who, f"insert into cards_one_owners (card_id, user_id, display_name) values ('{card}', '{owner or who}', 'x')")
    assert claim(ANN, "R:hs") == ""
    assert "duplicate key" in claim(BOB, "R:hs") and "row-level security" in claim(BOB, "R:bb", ANN)
    assert "cards_real_one" in claim(BOB, "R:made-up")
    people(BOB, "delete from cards_one_owners")
    assert db("select user_id from cards_one_owners where card_id = 'R:hs'") == ANN
    for who, n in ((ANN, "1"), (BOB, "0")):   # Bob saying he has it doesn't make it so
        people(who, f"insert into cards_collections (user_id, display_name, have) values ('{who}', 'x', '{{\"R:hs\": 1}}') on conflict (user_id) do update set have = excluded.have")
        assert db(f"select n_one from cards_collections where user_id = '{who}'") == n


def test_the_list_of_one_of_ones_matches_the_page():
    page = (ROOT / "docs" / "cards.html").read_text(encoding="utf-8")
    ids = set(re.findall(r"id: '(R:\w+)'", page)) | {"R:" + x for x in re.findall(r"addFun\('(\w+)'", page)}
    assert ids == set(re.findall(r"'(R:\w+)'", (ROOT / "fantasy" / "cards_setup.sql").read_text(encoding="utf-8"))) and len(ids) > 10


def test_fantasy_deadline_budget_and_whose_team_it_is(db, people):
    pos = ["BAT"] * 4 + ["BOWL"] * 4 + ["AR"] * 2 + ["WK"] + ["BAT", "BOWL", "AR"]
    db("delete from fantasy_entries; delete from fantasy_gameweeks; insert into fantasy_gameweeks (gw, season, deadline) values "
       "('2026-01-03', 2026, now() - interval '1 day'), ('2026-01-10', 2026, now() + interval '6 days'), ('2026-01-17', 2026, now() + interval '13 days');")
    for i, x in enumerate(pos):
        assert db(f"insert into fantasy_players (name, position, price, active, start_price) values ('Q{i}', '{x}', 7, true, 7)") == ""
    for u in (ANN, BOB):
        assert people(u, f"insert into fantasy_managers (user_id, team_name, manager_name) values ('{u}', 'Team', 'Me')") == ""
    team = "'{" + ",".join(f"Q{i}" for i in range(11)) + "}'"
    pick = lambda who, gw, owner=None, players=team: people(who, f"insert into fantasy_entries (user_id, gw, players, bench, captain, vice) values ('{owner or who}', '{gw}', {players}, '{{Q11,Q12,Q13}}', 'Q0', 'Q1')")
    assert "locked" in pick(ANN, "2026-01-03")                      # after the deadline
    assert "next gameweek" in pick(ANN, "2026-01-17")
    assert "only save your own" in pick(BOB, "2026-01-10", ANN)
    assert "Pick 11" in pick(ANN, "2026-01-10", players="'{Q0,Q1}'")
    db("update fantasy_players set price = 8 where name like 'Q%'")
    assert "Over budget" in pick(ANN, "2026-01-10")
    db("update fantasy_players set price = 7 where name like 'Q%'")
    assert pick(ANN, "2026-01-10") == ""
    assert people(BOB, "select count(*) from fantasy_entries") == "0"   # nobody sees it until the deadline
    assert "row-level security" in people(ANN, "update fantasy_players set price = 1") or db("select min(price) from fantasy_players where name like 'Q%'")[:1] == "7"
    db("update fantasy_gameweeks set deadline = now() - interval '1 minute' where gw = '2026-01-10'")
    assert people(BOB, "select count(*) from fantasy_entries") == "1"
    assert "locked" in people(ANN, "update fantasy_entries set captain = 'Q2' where gw = '2026-01-10'")

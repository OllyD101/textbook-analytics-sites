"""The setup SQL run on a real, throwaway Postgres: what a visitor can and can't do, not just what the file says.
Skipped where Postgres isn't installed (GitHub's runners have it).

    python3 -m pytest tests/test_database_rules.py -q
"""
import glob
import json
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
    for f in ("alerts/push_setup.sql", "fantasy/supabase_setup.sql", "fantasy/cards_setup.sql", "fantasy/cards_admin.sql", "fantasy/fantasy_delete_account.sql"):
        for _ in range(2):   # "safe to run more than once"
            out = sql((ROOT / f).read_text(encoding="utf-8"))
            assert not out.startswith("ERROR"), (f, out)
    yield sql
    run("pg_ctl", "-D", d + "/data", "-m", "immediate", "stop")
    shutil.rmtree(d, ignore_errors=True)


GOOD = "https://fcm.googleapis.com/fcm/send/"
KEY, AUTH = "B" + "x" * 86, "y" * 22
sub = lambda e: f"select push_subscribe('{e}', '{KEY}', '{AUTH}')"
frm = lambda ip, e, head="cf-connecting-ip": f"set request.headers = '{json.dumps({head: ip})}'; set role anon; {sub(e)}"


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


def test_keys_no_browser_makes_are_turned_away(db):
    for k, a in (("k", AUTH), (KEY, "a"), ("A" + KEY[1:], AUTH), (KEY + "xx", AUTH), (KEY[:-1] + "!", AUTH)):
        assert "not a push address" in db(f"select push_subscribe('{GOOD}bad', '{k}', '{a}')", "anon"), (k, a)
    assert db(f"select push_subscribe('{GOOD}pad', '{KEY}=', '{AUTH}==')", "anon") == ""


def test_one_connection_can_only_add_so_many(db):
    db("delete from push_subscriptions")
    for i in range(60):
        assert db(frm("203.0.113.7", f"{GOOD}c{i}")) == "", i
    assert "too many sign-ups" in db(frm("203.0.113.7", GOOD + "c60"))
    assert db(frm("203.0.113.7", GOOD + "c3")) == ""                                     # a phone already on the list is never turned away
    assert db(frm("198.51.100.4", GOOD + "other")) == ""                                 # nor is anyone else
    assert db("select count(distinct src) from push_subscriptions") == "2"
    assert "203.0" not in db("select string_agg(src, ' ') from push_subscriptions")      # scrambled, never the address
    db("update push_subscriptions set ok_at = now(), src = null")                        # once they've had a notification they don't count
    assert db(frm("203.0.113.7", GOOD + "c61")) == ""


def test_which_connection_it_was(db):
    src = lambda h: db(f"set request.headers = '{json.dumps(h)}'; select push_source()")
    a = src({"cf-connecting-ip": "203.0.113.7", "x-forwarded-for": "1.2.3.4"})
    assert len(a) == 24 and a == src({"cf-connecting-ip": "203.0.113.7", "x-forwarded-for": "9.9.9.9"})   # what a visitor writes in the other is ignored
    assert src({"x-forwarded-for": "203.0.113.7, 10.0.0.1"}) == a
    assert src({"cf-connecting-ip": "2001:db8:1:2:aaaa::1"}) == src({"cf-connecting-ip": "2001:db8:1:2:bbbb::9"}) != src({"cf-connecting-ip": "2001:db8:1:3::1"})
    assert src({}) == src({"x-forwarded-for": "rubbish"}) == "" and db("select push_source()") == ""
    for role in ("anon", "authenticated"):
        assert "permission denied" in db("select push_source()", role) and "permission denied" in db("select * from push_salt", role)


def test_a_flood_never_locks_real_phones_out(db):
    db("delete from push_subscriptions")
    db(f"insert into push_subscriptions (endpoint, p256dh, auth, ok_at) select '{GOOD}real' || i, 'k', 'a', now() from generate_series(1, 400) i")
    assert db(frm("198.51.100.4", GOOD + "early")) == ""
    db(f"insert into push_subscriptions (endpoint, p256dh, auth, src) select '{GOOD}f' || i, 'k', 'a', 'flood' from generate_series(1, 2999) i")
    for i in range(5):
        assert db(frm("198.51.100.9", f"{GOOD}late{i}")) == ""
    left = lambda like: db(f"select count(*) from push_subscriptions where endpoint like '{GOOD}{like}%'")
    assert [left(x) for x in ("real", "early", "late", "f")] == ["400", "1", "5", "2994"]   # room came from the flood, not from anyone else
    # a flood that hides where it comes from: nobody's refused, and a phone that has had a notification still keeps its place
    db(f"update push_subscriptions set src = md5(endpoint) where src = 'flood'")
    for i in range(5):
        assert db(frm(f"192.0.2.{i}", f"{GOOD}later{i}")) == ""
    assert left("real") == "400" and left("later") == "5" and db("select count(*) from push_subscriptions where ok_at is null") == "3000"
    db("delete from push_subscriptions")


def test_only_the_owner_ties_a_phone_to_a_fantasy_team(db):
    me, them = "00000000-0000-0000-0000-0000000000e1", "00000000-0000-0000-0000-0000000000e2"
    db(f"insert into auth.users values ('{me}', 'm@x'), ('{them}', 't@x')")
    e = GOOD + "fan"; assert db(sub(e), "anon") == ""
    say = lambda who, on=True, as_=None: db((f"set request.jwt.claim.sub = '{as_}'; set role authenticated; " if as_ else "set role anon; ")
                                           + f"select push_set_prefs('{e}', '{json.dumps({'xis': ['1st'], 'fantasy': on, 'fantasy_user': who, 'junk': 1})}')")
    tied = lambda: db(f"select fantasy_user from push_subscriptions where endpoint = '{e}'")
    assert say(them) == "" and tied() == ""                       # not signed in: the reminder is on, but tied to nobody
    assert say(them, as_=me) == "" and tied() == ""               # signed in as someone else
    assert say(me, as_=me) == "" and tied() == me
    assert say(them) == "" and tied() == me                       # the stats site saves its choices without signing in: the tie stays
    assert json.loads(db(f"select prefs from push_subscriptions where endpoint = '{e}'")) == {"xis": ["1st"], "fantasy": True}
    assert say(None, on=False) == "" and tied() == ""             # reminders off: forgotten
    say(me, as_=me); db(f"delete from auth.users where id = '{me}'")
    assert db(f"select count(*) from push_subscriptions where endpoint = '{e}'") == "0"


def test_phones_signed_up_before_the_change_keep_their_place(db):
    db("delete from push_subscriptions; alter table push_subscriptions drop column ok_at")
    db(f"insert into push_subscriptions (endpoint, p256dh, auth) values ('{GOOD}old', 'k', 'a')")
    text = (ROOT / "alerts/push_setup.sql").read_text(encoding="utf-8")
    assert db(text) == "" and db("select count(ok_at) from push_subscriptions") == "1"
    assert db(sub(GOOD + "new"), "anon") == "" and db(text) == ""                         # run again: a new phone still has to prove itself
    assert db("select count(ok_at) || '/' || count(*) from push_subscriptions") == "1/2"
    db("delete from push_subscriptions")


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
      alter table fantasy_entries enable trigger user;
      insert into cards_collections (user_id, display_name, me, have) values ('{u}', 'Me', 'Sam Example', '{{"P:Sam Example": 2, "P:Player A": 1, "S:Sam Example:2026": 1, "P:Sam Examples": 4, "X:e1:Ann Other&Sam Example:lab": 1, "L:Ann Other": 1}}');
      insert into cards_gifts (user_id, card_id, note) values ('{u}', 'L:Sam Example', 'Well played Sam Example');
      insert into cards_jokes (title, line, p1, p2) values ('A JOKE', 'Sam Example again.', 'Ann Other', 'Sam Example');""")
    assert ready == "", ready
    f = (ROOT / "fantasy" / "rename_player.sql").read_text(encoding="utf-8")
    assert "Nobody by that name" in db(f)                                   # not filled in: nothing happens
    assert db(f.replace("PUT THEIR FULL NAME HERE", "Sam Example")) == ""
    dump = db("select string_agg(t::text, '|') from (select row_to_json(p) t from fantasy_players p union all select row_to_json(p) from fantasy_points p "
              "union all select row_to_json(p) from fantasy_price_history p union all select row_to_json(p) from fantasy_player_overrides p union all select row_to_json(p) from fantasy_entries p) x")
    assert "Sam Example" not in dump and dump.count("Player A") >= 5, dump
    assert db("select points from fantasy_points where player = 'Player A'") == "40"
    cards = db("select string_agg(t::text, '|') from (select row_to_json(c) t from cards_collections c union all select row_to_json(g) from cards_gifts g union all select row_to_json(j) from cards_jokes j) x")
    assert "Sam Example" not in cards.replace("Sam Examples", "") and '"me":"Player A"' in cards, cards
    assert json.loads(db(f"select have from cards_collections where user_id = '{u}'")) == {"L:Ann Other": 1, "P:Player A": 3, "P:Sam Examples": 4, "S:Player A:2026": 1, "X:e1:Ann Other&Player A:lab": 1}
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


# ---- what a team scores and what its changes cost
def test_deleting_an_account_takes_its_alerts_with_it(db):
    u = "00000000-0000-0000-0000-0000000000d1"
    db(f"insert into auth.users values ('{u}', 'd@x'); insert into fantasy_managers (user_id, team_name, manager_name) values ('{u}', 'Gone', 'Me'); "
       f"insert into push_subscriptions (endpoint, p256dh, auth, prefs) values ('{GOOD}d1', 'k', 'a', '{{\"fantasy_user\": \"{u}\"}}'), ('{GOOD}d2', 'k', 'a', '{{}}')")
    assert db(f"set request.jwt.claim.sub = '{u}'; set request.jwt.claim.role = 'authenticated'; set role authenticated; select fantasy_delete_my_account()") == ""
    assert db(f"select (select count(*) from auth.users where id = '{u}') + (select count(*) from fantasy_managers where user_id = '{u}')") == "0"
    assert db(f"select endpoint from push_subscriptions where endpoint in ('{GOOD}d1', '{GOOD}d2')") == GOOD + "d2"


def test_a_gift_is_claimed_only_for_yourself(db, people):
    gift = db("insert into cards_gifts (packs) values (2) returning id")
    claim = lambda who, owner: people(who, f"insert into cards_gift_claims (gift_id, user_id) values ({gift}, '{owner}')")
    assert "row-level security" in claim(ANN, BOB) and claim(ANN, ANN) == ""


POS = ["BAT"] * 4 + ["BOWL"] * 4 + ["AR"] * 2 + ["WK"] + ["BAT", "BOWL", "AR"]
GWS = ("2025-05-03", "2025-05-10", "2025-05-17")


@pytest.fixture
def league(db, people):
    """Three weeks of a season, the first two played. Everyone in the starting team is Z0-Z10 and the subs Z11-Z13."""
    out = db("delete from fantasy_entries; delete from fantasy_points; delete from fantasy_gameweeks; delete from fantasy_managers; "
             f"insert into fantasy_gameweeks (gw, season, deadline) values ('{GWS[0]}', 2025, now() + interval '1 day'), ('{GWS[1]}', 2025, now() + interval '8 days'), ('{GWS[2]}', 2025, now() + interval '15 days');"
             + "".join(f"insert into fantasy_players (name, position, price, active, start_price) values ('Z{i}', '{x}', 5, true, 5) on conflict do nothing;" for i, x in enumerate(POS + POS))
             + f"insert into fantasy_managers (user_id, team_name, manager_name) values ('{ANN}', 'Team', 'Me')")
    assert out == "", out

    class L:
        play = staticmethod(lambda n: db(f"update fantasy_gameweeks set deadline = now() - interval '1 minute' where gw = '{GWS[n]}'"))
        scores = staticmethod(lambda n, pts: db("insert into fantasy_points (player, gw, points) values " + ", ".join(f"('Z{p}', '{GWS[n]}', {v})" for p, v in pts.items())))
        total = staticmethod(lambda n: db(f"select points || '|' || coalesce(doubled, '-') || '|' || hit from fantasy_gw_scores where gw = '{GWS[n]}'"))

        @staticmethod
        def pick(n, eleven=range(11), bench=(11, 12, 13), chip=None, wildcard=False, captain=0, vice=1):
            arr = lambda xs: "'{" + ",".join(f"Z{i}" for i in xs) + "}'"
            return people(ANN, f"insert into fantasy_entries (user_id, gw, players, bench, captain, vice, chip, wildcard, transfers, hit) values ('{ANN}', '{GWS[n]}', {arr(eleven)}, "
                               f"{arr(bench)}, 'Z{captain}', 'Z{vice}', {repr(chip) if chip else 'null'}, {str(wildcard).lower()}, 0, 0)")
    return L


ALL = {i: 10 for i in range(11)}


@pytest.mark.parametrize("what, extra, want", [
    ("captain doubles", {}, "120|Z0|0"),
    ("triple captain", {"chip": "triple"}, "130|Z0|0"),
    ("bench boost counts all 14", {"chip": "bench"}, "141|Z0|0"),
])
def test_what_a_team_scores(league, what, extra, want):
    assert league.pick(0, **extra) == ""
    league.play(0); league.scores(0, {**ALL, 11: 7, 12: 7, 13: 7})
    assert league.total(0) == want, what


def test_the_vice_captain_steps_in_and_so_do_the_subs(league):
    """Z0 (captain, a batter) and Z4 (a bowler) miss out: the first sub who bats and the first who bowls come in, never another position."""
    assert league.pick(0) == ""
    league.play(0); league.scores(0, {**{i: 10 for i in range(11) if i not in (0, 4)}, 1: 20, 11: 3, 13: 50})
    # nine starters: 8 x 10 + 20, the vice doubled (+20), Z11 for Z0 (+3); no bowler on the bench played, so nobody for Z4
    assert league.total(0) == "123|Z1|0"


def test_the_first_sub_who_fits_comes_in_first(league):
    assert league.pick(0, bench=(14, 11, 13)) == ""          # two batters on the bench, Z14 first
    league.play(0); league.scores(0, {**{i: 10 for i in range(1, 11)}, 14: 3, 11: 30})
    assert league.total(0) == "113|Z1|0"


def test_two_free_changes_then_four_points_each(league, db):
    assert league.pick(0) == ""
    league.play(0); league.scores(0, ALL)
    three = [14, 15, 16, *range(3, 11)]      # three new batters
    assert league.pick(1, three, captain=3, vice=4) == ""
    assert db(f"select transfers, hit from fantasy_entries where gw = '{GWS[1]}'") == "3|4"
    league.play(1); league.scores(1, {i: 10 for i in three})
    assert league.total(1) == "116|Z3|4"
    league.play(2); league.scores(2, {i: 10 for i in three})      # nothing changed: the team carries on, the cost doesn't
    assert league.total(2) == "120|Z3|0"


def test_two_changes_are_free_and_a_wildcard_makes_them_all_free(league, db):
    assert league.pick(0) == ""
    league.play(0)
    assert league.pick(1, [14, 15, *range(2, 11)], captain=3, vice=4) == ""
    assert db(f"select transfers, hit from fantasy_entries where gw = '{GWS[1]}'") == "2|0"
    db(f"delete from fantasy_entries where gw = '{GWS[1]}'")
    assert league.pick(1, [14, 15, 16, 17, *range(4, 11)], captain=4, vice=5, wildcard=True) == ""
    assert db(f"select transfers, hit from fantasy_entries where gw = '{GWS[1]}'") == "4|0"
    league.play(1)
    assert "already used your wildcard" in league.pick(2, wildcard=True)


def test_each_chip_once_a_season_and_one_at_a_time(league):
    assert league.pick(0, chip="triple") == ""
    league.play(0)
    assert "already used Triple Captain" in league.pick(1, chip="triple")
    assert "Only one chip" in league.pick(1, chip="bench", wildcard=True)
    assert league.pick(1, chip="bench") == ""


def test_a_chip_lasts_one_week(league):
    assert league.pick(0, chip="triple") == ""
    for n in (0, 1):
        league.play(n); league.scores(n, ALL)
    assert league.total(0) == "130|Z0|0" and league.total(1) == "120|Z0|0"

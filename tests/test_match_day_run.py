"""What the match-day rehearsal found: a whole pretend weekend, played through the real jobs (December 2026).

    python3 -m pytest tests/test_match_day_run.py -q
"""
import json
import os
import pathlib
import sys
from datetime import date, datetime, time, timezone

import yaml

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "pipeline"))
import fantasy_notify  # noqa: E402
import fixtures  # noqa: E402
import league_games  # noqa: E402
import run  # noqa: E402

SENDS = ("live_loop.py", "notify.py", "fantasy_notify.py")   # what sends notifications (live_loop.py runs livescore.py and youtube.py --live)


def test_every_step_that_sends_alerts_has_what_it_needs():
    """Live wickets, breaks and results were never sent: their step had no notification key, and nothing had installed the sender."""
    seen = set()
    for f in (ROOT / ".github" / "workflows").glob("*.yml"):
        for job in yaml.safe_load(f.read_text())["jobs"].values():
            for step in job["steps"]:
                cmd = step.get("run") or ""
                for s in SENDS:
                    if f"python pipeline/{s}" not in cmd or "--gate" in cmd:
                        continue
                    seen.add(s)
                    env = {**(job.get("env") or {}), **(step.get("env") or {})}
                    missing = {"SUPABASE_URL", "SUPABASE_SERVICE_KEY", "VAPID_PRIVATE_KEY", "SITE_URL"} - set(env)
                    assert not missing, (f.name, step.get("name"), missing)
                    assert "pip install" in cmd and cmd.index("pywebpush") < cmd.index("python pipeline/"), (f.name, step.get("name"))
    assert seen == set(SENDS)


def test_a_card_put_right_the_same_day_is_fetched_again():
    assert not run.settled("24/04/2027", "2027-04-24")      # fetched the day it changed: it may have changed since
    assert run.settled("24/04/2027", "2027-04-25")
    assert run.settled("24/04/2027", None) and run.settled("", "2027-04-24")
    day = date(2027, 4, 24)
    assert not league_games.settled("24/04/2027", "2027-04-24 17:11 UTC", day)
    assert not league_games.settled("24/04/2027", "2027-04-24 22:41 UTC", date(2027, 4, 25))
    assert league_games.settled("24/04/2027", "2027-04-25 12:11 UTC", date(2027, 4, 25))
    assert league_games.settled("13/09/2026", "2026-09-13 20:00 UTC", day)      # long ago: never again


def test_tables_are_fetched_for_a_while_after_our_last_game():
    known = {"1st": ["2027-04-24", "11"], "2nd": ["2027-04-10", "22"], "3rd": ["2027-04-18", "33"]}
    got = run.due_tables({"3rd": ("2027-04-25", "33")}, known, date(2027, 4, 26))
    assert got == {"1st": ("2027-04-24", "11"), "3rd": ("2027-04-25", "33")}


class NoGames:
    def matches(self, site, season):
        return [{"id": 1, "home_club_name": "Hessle CC", "home_team_name": "1st XI", "away_club_name": "Roos CC", "league_id": "9"}]

    def match_detail(self, i):
        return {"competition_type": "League", "competition_id": "5"}

    def result_summary(self, *a):
        return []


def test_before_the_first_result_the_league_job_does_not_fail(tmp_path):
    cfg = json.loads((ROOT / "pipeline" / "config.json").read_text())
    rep = league_games.run(NoGames(), cfg, ["2027"], "publish", str(tmp_path), 10, "1")
    assert rep["asked"] and league_games.exit_code(rep) == 0
    (tmp_path / "2027-1st.json").write_text(json.dumps({"season": "2027", "xi": "1st", "games": [{"id": 3, "inn": []}]}))
    rep = league_games.run(NoGames(), cfg, ["2027"], "publish", str(tmp_path), 10, "1")
    assert rep["failed"], "a division whose games have vanished is still a failure"


def _g(d, xi="1st", opp="Newland CC, Yorks"):
    return {"date": d, "xi": xi, "opponent": opp, "home": True, "time": time(13, 0)}


def test_the_fixtures_file_fills_itself_in(tmp_path):
    p, today = str(tmp_path / "fixtures.csv"), date(2027, 2, 1)
    open(p, "w").write("Date,XI,Opponent,Home/Away\n")
    games = [_g(date(2027, 4, 24)), _g(date(2027, 4, 25), "3rd"), _g(date(2027, 5, 1)), _g(date(2026, 9, 12))]
    assert fixtures.fill(games, today, p) and not fixtures.fill(games, today, p)
    got, problems = fixtures.load(p)
    assert not problems and [(g["date"].isoformat(), g["xi"], g["opponent"], g["venue"], g["time"]) for g in got][0] == ("2027-04-24", "1st", "Newland CC Yorks", "H", "13:00")
    assert len(got) == 3                                                    # last season isn't written
    moved = [_g(date(2027, 4, 26))] + games[1:]
    assert fixtures.fill(moved, today, p) and date(2027, 4, 26) in fixtures.game_days(p)
    assert not fixtures.fill([], today, p) and not fixtures.fill(games[:1], today, p)     # Play-Cricket having a bad day
    assert not fixtures.fill(games, date(2027, 9, 30), p)                   # season over: stays as it is


def test_a_typed_fixture_list_is_left_alone(tmp_path):
    p = str(tmp_path / "fixtures.csv")
    open(p, "w").write("Date,XI\n01/05/2027,1st\n")
    assert not fixtures.fill([_g(date(2027, 4, 24)), _g(date(2027, 5, 1))], date(2027, 2, 1), p)
    assert open(p).read() == "Date,XI\n01/05/2027,1st\n"


def _reminder(monkeypatch, entries, days):
    sent = {}
    def supa(method, path, body=None):
        if "gameweeks" in path:
            return [{"gw": "2027-04-24", "season": 2027, "deadline": "2027-04-24T12:00:00+01:00"}]
        return entries if "entries" in path else []
    monkeypatch.setattr(fantasy_notify, "_supabase", supa)
    monkeypatch.setattr(fixtures, "game_days", lambda path=None: days)
    monkeypatch.setattr(fixtures, "seasons", lambda path=None: {d.year for d in days})
    monkeypatch.setattr(fantasy_notify, "push_all", lambda *a, build=None, **k: sent.update({u: build({"fantasy": True, "fantasy_user": u}) for u in "abc"}) or "sent to 3 of 3 subscriber(s)")
    fantasy_notify.deadline(now=datetime(2027, 4, 24, 8, 15, tzinfo=timezone.utc))
    return sent


def test_the_fantasy_reminder_knows_who_has_no_team(monkeypatch):
    got = _reminder(monkeypatch, [{"user_id": "a", "gw": "2027-04-24"}, {"user_id": "b", "gw": "2027-04-17"}], {date(2027, 4, 24)})
    assert "saved" in got["a"][1] and "last week's team plays" in got["b"][1] and "haven't picked a team" in got["c"][1]


def test_no_fantasy_reminder_for_a_weekend_with_no_games(monkeypatch):
    assert not _reminder(monkeypatch, [], {date(2027, 5, 1)})
    assert _reminder(monkeypatch, [], {date(2027, 4, 26)}), "a Monday game counts"
    assert _reminder(monkeypatch, [], set()), "no fixtures known: remind as before"


def test_live_alert_wording():
    import livescore as ls
    assert ls.result_words({"result": "Hessle CC - 1st XI - Won"}) == "Hessle won"
    assert ls.result_words({"result": "Pelican CC - 2nd XI - Won"}) == "Pelican CC won"
    assert ls.result_words({"result": "Hessle CC - 1st XI - Conceded"}) == "Hessle conceded"
    assert ls.result_words({"result": "Abandoned"}) == "Abandoned" and ls.result_words({}) == "Match over"
    inn = lambda o, r, w: {"us": False, "side": "Roos CC", "runs": r, "wkts": w, "overs": o, "bowling": [], "card": [{"n": "A Smith", "r": 3, "b": 9, "out": w > 9, "how": "b Jones"}]}
    evs = dict(ls.events({"status": "live", "innings": [inn("9.2", 40, 9)]}, {"status": "live", "innings": [inn("11", 61, 10)]}))
    assert evs["wickets"].endswith("Roos CC 61 all out") and evs["overs"] == "After 11 overs: Roos CC 61/10"


def test_a_card_typed_in_after_the_game_sends_only_the_result():
    import livescore as ls
    inns = [{"us": u, "side": "Hessle" if u else "Roos CC", "runs": 150 + u, "wkts": 9, "overs": "40", "bowling": [], "card": [{"n": "A Smith", "r": 70, "b": 60, "out": True, "how": "b Jones"}]} for u in (0, 1)]
    evs = ls.events({"status": "not started", "innings": []}, {"status": "result", "result": "Hessle CC - 3rd XI - Won", "innings": inns})
    assert [k for k, _ in evs] == ["breaks"] and evs[0][1].startswith("Hessle won. Roos CC 150/9")


def test_nobody_moves_down_in_the_first_week_with_points():
    scores = [{"user_id": "a", "gw": "2027-04-24", "points": 143}, {"user_id": "b", "gw": "2027-04-24", "points": 119}]
    build, _ = fantasy_notify.roundup_messages(scores, "2027-04-24", 4, None)
    assert build({"fantasy": True, "fantasy_user": "b"})[1].startswith("You're 2nd. ")

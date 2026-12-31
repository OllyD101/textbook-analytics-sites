"""One mistyped scorecard is held back; every other result still goes up, and the game comes in once it's put right."""
import glob
import json
import os
import shutil
import sys

import pytest

sys.path.insert(0, os.path.dirname(__file__))
from test_pipeline import baseline, data, put, run, sandbox  # noqa: E402

DAY = "2026-04-25"


def match_file(tmp, team):
    for f in glob.glob(os.path.join(tmp, "tests", "fixtures", "match_*.json")):
        m = json.load(open(f))["match_details"][0]
        if m["match_date"] == "25/04/2026" and any("Hessle" in m[s + "_club_name"] and m[s + "_team_name"] == team for s in ("home", "away")):
            return f
    raise AssertionError(team)


def change(f, fn):
    d = json.load(open(f)); fn(d["match_details"][0]); json.dump(d, open(f, "w"))


@pytest.fixture
def tmp():
    t = sandbox()
    d = baseline()
    for ds, rows in d.items():   # the site before that Saturday's results
        if isinstance(rows, list):
            d[ds] = [r for r in rows if r.get("Date") != DAY]
    put(t, d)
    yield t
    shutil.rmtree(t)


games = lambda t: sorted(m["Team"] for m in data(t)["matches"] if m["Date"] == DAY)
held = lambda t: open(os.path.join(t, "pipeline", "held.txt")).read()


def bad_overs(m): m["innings"][0]["overs"] = "38.7"
def unreadable(m): m["innings"] = [5, 5]


def ours(m):
    """Hessle's innings, and the other side's."""
    home = "Hessle" in m["home_club_name"]
    us = m["home_team_id"] if home else m["away_team_id"]
    mine = next(i for i in m["innings"] if i["team_batting_id"] == us)
    return mine, next(i for i in m["innings"] if i is not mine)


def too_many_runs(m): next(b for b in ours(m)[0]["bat"] if b["runs"] not in ("", None))["runs"] = "500"      # tidy, readable and impossible
def too_many_wickets(m): ours(m)[1]["bowl"][0]["wickets"] = "11"


@pytest.mark.parametrize("spoil", [bad_overs, unreadable, too_many_runs, too_many_wickets])
def test_the_rest_go_up_and_the_bad_one_follows_when_fixed(tmp, spoil):
    f = match_file(tmp, "1st XI"); good = open(f).read()
    change(f, spoil)
    run(tmp)
    assert "1st" not in games(tmp) and "2nd" in games(tmp)
    assert "25/04/2026" in held(tmp) or DAY in held(tmp)
    assert not [r for ds in ("batting", "bowling", "motm") for r in data(tmp)[ds] if r["Date"] == DAY and r["Team"] == "1st"]
    alerts = json.dumps(json.load(open(os.path.join(tmp, "pipeline", "new_results.json"))))
    assert f"{DAY} 1st" not in alerts
    run(tmp)                                    # still wrong: still held, nothing breaks
    assert "1st" not in games(tmp) and held(tmp)
    open(f, "w").write(good)
    run(tmp)
    assert "1st" in games(tmp) and held(tmp) == ""


def test_a_game_already_on_the_site_keeps_its_good_version(tmp):
    run(tmp)
    want = [r for r in data(tmp)["batting"] if r["Date"] == DAY and r["Team"] == "1st"]
    motm = [r for r in data(tmp)["motm"] if r["Date"] == DAY and r["Team"] == "1st"]
    f = match_file(tmp, "1st XI")
    change(f, lambda m: (bad_overs(m), m.update(last_updated="26/04/2026")))
    for lp in glob.glob(os.path.join(tmp, "tests", "fixtures", "matches_*.json")):   # Play-Cricket says it changed
        d = json.load(open(lp))
        for m in d["matches"]:
            if m["match_date"] == "25/04/2026":
                m["last_updated"] = "26/04/2026"
        json.dump(d, open(lp, "w"))
    run(tmp)
    assert held(tmp)
    assert [r for r in data(tmp)["batting"] if r["Date"] == DAY and r["Team"] == "1st"] == want and want
    assert [r for r in data(tmp)["motm"] if r["Date"] == DAY and r["Team"] == "1st"] == motm


def play_cricket_says_it_changed(tmp):
    for lp in glob.glob(os.path.join(tmp, "tests", "fixtures", "matches_*.json")):
        d = json.load(open(lp))
        for m in d["matches"]:
            if m["match_date"] == "25/04/2026":
                m["last_updated"] = "26/04/2026"
        json.dump(d, open(lp, "w"))


def test_a_card_that_comes_back_without_its_batters_does_not_wipe_them(tmp):
    run(tmp)
    rows = lambda: [r for r in data(tmp)["batting"] if r["Date"] == DAY and r["Team"] == "1st"]
    want = rows(); assert len(want) >= 8
    change(match_file(tmp, "1st XI"), lambda m: (ours(m)[0].update(bat=[]), m.update(last_updated="26/04/2026")))
    play_cricket_says_it_changed(tmp)
    run(tmp)
    assert rows() == want and "batting card has gone from" in held(tmp)


def test_an_odd_card_someone_has_checked_goes_up(tmp):
    change(match_file(tmp, "1st XI"), too_many_runs)
    with open(os.path.join(tmp, "pipeline", "manual", "accepted_cards.csv"), "a") as f:
        f.write(f"{DAY},1st,checked against the book\n")
    run(tmp)
    assert "1st" in games(tmp) and held(tmp) == ""


def test_a_problem_already_on_the_site_still_stops_the_update(tmp):
    d = data(tmp); next(m for m in d["matches"] if m["Date"] < DAY)["Overs Batted"] = 38.7
    put(tmp, d)
    p = run(tmp, ok=False)
    assert p.returncode != 0 and "nothing was published" in p.stderr


def test_abandoned_then_given_a_result(tmp):
    d = data(tmp); d["abandoned"] = d.get("abandoned", []) + [{"Date": DAY, "Team": "1st", "Opponent": "Walkington", "Home/Away": "Home"}]
    d["appearances"] = d.get("appearances", []) + [{"Date": DAY, "Team": "1st", "Opponent": "Walkington", "Home/Away": "Home", "Player": "Jordan Callis"}]
    put(tmp, d)
    run(tmp)
    assert "1st" in games(tmp) and held(tmp) == "" and not [r for r in data(tmp)["abandoned"] if r["Date"] == DAY]

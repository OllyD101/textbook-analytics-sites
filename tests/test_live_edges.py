"""Live alerts and WinCast at the lines they turn on: exactly 50, exactly five wickets, all out, 30 balls left, the winning run.

    python3 -m pytest tests/test_live_edges.py -q
"""
import json
import os
import sys

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "pipeline"))
import livescore as ls  # noqa: E402
import wincast as wc  # noqa: E402

CFG = json.load(open(os.path.join(os.path.dirname(ls.__file__), "config.json"), encoding="utf-8"))


def game(runs=0, wkts=0, us=True, chase=None):
    side = "Hessle" if us else "Welton"
    return {"status": "live", "opponent": "Welton", "chase": chase, "innings": [{"us": us, "side": side, "runs": 120, "wkts": 3, "overs": "25.1",
            "card": [{"n": "Star", "r": runs, "b": 61, "out": False, "how": ""}], "bowling": [{"n": "Quick", "w": wkts, "r": 20}]}]}


said = lambda a, b, kind: [t for k, t in ls.events(a, b) if k == kind]


@pytest.mark.parametrize("a, b, want", [(49, 50, ["50"]), (48, 49, []), (50, 51, []), (99, 100, ["100"]), (46, 101, ["50", "100"]), (149, 150, ["150"]), (0, 0, [])])
def test_a_milestone_is_reached_not_passed(a, b, want):
    assert [t.split(" for ")[0] for t in said(game(runs=a), game(runs=b), "milestones")] == want


@pytest.mark.parametrize("a, b, want", [(4, 5, 1), (3, 4, 0), (5, 6, 0), (3, 6, 1)])
def test_five_wickets(a, b, want):
    got = said(game(wkts=a, us=False), game(wkts=b, us=False), "milestones")
    assert len(got) == want and all(f"Five wickets for Quick ({b}/20)" in t for t in got)


def test_a_tight_finish_is_said_once():
    """30 balls left, or 15 runs to get"""
    ch = lambda need, balls: game(chase={"target": 200, "need": need, "balls_left": balls, "batting": "Hessle"})
    far, tight = ch(60, 31), ch(59, 30)
    assert said(ch(61, 36), far, "breaks") == [] and said(far, tight, "breaks") == ["Tight finish: Hessle need 59 from 30 balls"]
    assert said(tight, ch(50, 24), "breaks") == []
    assert said(ch(16, 80), ch(15, 79), "breaks") == ["Tight finish: Hessle need 15 from 79 balls"] and said(ch(18, 80), ch(16, 79), "breaks") == []


def card(wickets, overs, second=None, declared=False):
    inn = lambda team, r, w, o: {"team_batting_id": team, "team_batting_name": "x", "runs": str(r), "wickets": str(w), "overs": o, "declared": declared, "bat": [], "bowl": []}
    return {"id": 1, "match_date": "24/04/2027", "home_team_id": "1", "away_team_id": "2", "home_club_name": "Hessle CC", "away_club_name": "Welton CC", "home_team_name": "1st XI", "away_team_name": "1st XI", "no_of_overs": "45",
            "innings": [inn("1", 150, wickets, overs)] + ([inn("2", *second)] if second else []), "players": []}


def test_when_an_innings_is_over():
    see = lambda *a, **k: ls.summarise(card(*a, **k), {"no_of_overs": "45"}, CFG)
    assert [see(w, o)["status"] for w, o in ((10, "38.2"), (9, "38.2"), (6, "45"), (6, "44.5"))] == ["innings break", "live", "innings break", "live"]
    assert see(4, "30", declared=True)["status"] == "innings break"
    g = see(10, "38.2", second=(100, 3, "20.3"))
    assert g["status"] == "live" and g["chase"] == {"target": 151, "need": 51, "balls_left": 147, "batting": "Welton CC"}


def test_wincast_at_the_winning_run():
    m = {"par": 170, "beta": 0.03}
    at = lambda r, w=3, o="40": wc.chance(m, 45, [{"r": 180, "w": 10, "o": "44"}, {"r": r, "w": w, "o": o}])
    assert at(181) == at(184) == 0.0                                                                     # they've got there
    assert 0 < at(180) < 0.2 and at(179, 10) == 1.0 and at(180, 10) == 0.5                                # one to win; all out short; all out level


def test_wincast_needs_150_games_of_its_own(tmp_path):
    """A division with fewer uses every XI's games. Here the 1sts' own games are all high scoring, the 2nds' low."""
    def league(n):
        def games(base, k):
            return [{"res": "A - 1st XI - Won", "inn": [{"r": base + i % 60}, {"r": base + i % 60 + (5 if i % 60 < 30 else -5)}]} for i in range(k)]
        files = {"a.json": ("1st", games(220, n)), "b.json": ("2nd", games(100, 400))}
        for f, (_, g) in files.items():
            (tmp_path / f).write_text(json.dumps({"season": "2026", "games": g}))
        (tmp_path / "index.json").write_text(json.dumps({"files": [{"file": f, "xi": x, "season": "2026"} for f, (x, _) in files.items()]}))
        return wc.model(str(tmp_path), "1st")
    own, shared = league(150), league(149)
    assert own["n"] == 150 and shared["n"] == 549 and own["par"] > 230 > 200 > shared["par"]

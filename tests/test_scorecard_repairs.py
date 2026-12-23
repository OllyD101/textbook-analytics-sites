"""Repairs made to the site's data at every publish (pipeline/run.py).

    python3 -m pytest tests/test_scorecard_repairs.py -q
"""
import copy
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "pipeline"))
import run  # noqa: E402

KEY = {"Date": "2020-07-26", "Team": "3rd", "Opponent": "Brandesburton CC"}


def _game(how="Not Out", lost=0):
    return {"matches": [dict(KEY, **{"Runs Scored": 200, "Wickets Lost": lost, "Overs Bowled": 40})], "bowling": [], "partnerships": [],
            "batting": [dict(KEY, Batter="John Marrow", Pos=1, Runs=39, Dismissal="Not Out"), dict(KEY, Batter="Luke Picken", Pos=2, Runs=140, Dismissal=how),
                        dict(KEY, Batter="Joe Broadley", Pos=3, Runs=None, Dismissal="DNB")]}


def test_an_unbroken_opening_stand_is_the_whole_total():
    d = _game()
    assert run.add_unbroken_stands(d) == 1
    assert d["partnerships"] == [dict(KEY, Wicket=1, Runs=200, Batter1="John Marrow", Batter2="Luke Picken", Unbroken=True)]
    assert run.add_unbroken_stands(d) == 0                                          # once is enough
    assert run.prune_partnerships(d, {"warnings": []}) == 0                         # and the regular check agrees


def test_no_stand_is_made_up():
    for d in (_game(how="Retired Hurt"), _game(lost=1), dict(_game(), batting=[])):
        assert run.add_unbroken_stands(d) == 0 and d["partnerships"] == []


def _bowl(*rows):
    return [dict(KEY, Bowler=f"B{i}", Overs=o, Maidens=m, Runs=r, Wickets=w, Balls=0, **{"Economy": 0, "Strike Rate": 0, "Opp Overs": 0}) for i, (o, m, r, w) in enumerate(rows)]


def test_overs_typed_as_maidens_are_moved_across():
    d = _game(); d["matches"][0]["Overs Bowled"] = 0
    d["bowling"] = _bowl((0, 7, 32, 1), (0, 9, 79, 0), (0, 11, 38, 2))
    rep = {"warnings": []}
    assert run.fix_overs_in_the_maidens_column(d, rep) == 1 and len(rep["warnings"]) == 1
    assert [(r["Overs"], r["Maidens"], r["Balls"], r["Economy"], r["Strike Rate"]) for r in d["bowling"]] == [(7, 0, 42, 4.57, 42.0), (9, 0, 54, 8.78, 0), (11, 0, 66, 3.45, 33.0)]
    assert d["matches"][0]["Overs Bowled"] == 27 and all(r["Opp Overs"] == 27 for r in d["bowling"])
    assert run.fix_overs_in_the_maidens_column(d, rep) == 0


def test_an_ordinary_card_is_left_alone():
    for rows in ([(8, 2, 20, 1), (8, 8, 0, 3), (4, 0, 9, 0)], [(0, 0, 20, 1), (0, 0, 10, 0), (0, 2, 5, 0)], [(0, 3, 5, 0)]):
        d = _game(); d["bowling"] = _bowl(*rows); was = copy.deepcopy(d)
        assert run.fix_overs_in_the_maidens_column(d, {"warnings": []}) == 0 and d == was

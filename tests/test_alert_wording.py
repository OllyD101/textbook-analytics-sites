"""Live alert wording, design A: the score in the title, what happened underneath, without repeating the score.

    python3 -m pytest tests/test_alert_wording.py -q
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "pipeline"))
import livescore as ls  # noqa: E402


def inn(side, runs, wkts, overs, us=False, card=None):
    return {"side": side, "us": us, "runs": runs, "wkts": wkts, "overs": overs, "card": card or [], "bowling": []}


def game(status, innings, result=None):
    return {"status": status, "opponent": "Beverley Town", "innings": innings, "result": result, "chase": None}


def test_a_finished_innings_reads_all_out_in_the_title():
    assert ls.score_line(game("innings break", [inn("Beverley Town", 133, 10, "44.1")])) == "133 all out"
    assert ls.score_line(game("live", [inn("Beverley Town", 41, 3, "14.2")])) == "41/3 (14.2)"


def test_a_wicket_names_the_batter_then_the_score():
    walker = {"n": "P Walker", "how": "b Smith", "r": 12, "out": False}
    prev = game("live", [inn("Beverley Town", 40, 2, "14.1", card=[walker])])
    cur = game("live", [inn("Beverley Town", 41, 3, "14.2", card=[dict(walker, out=True)])])
    assert ("wickets", "Wicket: P Walker b Smith 12. Beverley Town 41/3") in ls.events(prev, cur)


def test_the_innings_break_says_the_target_once():
    prev = game("live", [inn("Beverley Town", 130, 9, "43.5")])
    cur = game("innings break", [inn("Beverley Town", 133, 10, "44.1")])
    assert ("breaks", "Innings break: Hessle need 134 to win") in ls.events(prev, cur)


def test_the_result_gives_both_scores():
    two = [inn("Beverley Town", 133, 10, "44.1"), inn("Hessle", 134, 5, "38.2", us=True)]
    prev = game("live", [two[0], inn("Hessle", 130, 5, "37.5", us=True)])
    cur = game("result", two, result="Hessle won by 5 wickets")
    assert ("breaks", "Hessle won by 5 wickets. Beverley Town 133, Hessle 134/5 (38.2)") in ls.events(prev, cur)

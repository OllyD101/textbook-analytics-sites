"""Fantasy scoring in the pipeline: what a player's game is worth, and what a team makes of it. Worked out by hand.
The database works a team's score out too (tests/test_database_rules.py), with the same answers.

    python3 -m pytest tests/test_fantasy_scoring.py -q
"""
import os
import re
import sys

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "pipeline"))
import fantasy  # noqa: E402

POS = {f"Z{i}": p for i, p in enumerate(["BAT"] * 4 + ["BOWL"] * 4 + ["AR"] * 2 + ["WK"] + ["BAT", "BOWL", "AR"])}
TEAM = {"players": [f"Z{i}" for i in range(11)], "bench": ["Z11", "Z12", "Z13"], "captain": "Z0", "vice": "Z1"}
gw = lambda pts: {f"Z{i}": {"total": v} for i, v in pts.items()}
ALL = {i: 10 for i in range(11)}


@pytest.mark.parametrize("chip, want", [(None, 120), ("triple", 130), ("bench", 141)])
def test_captain_and_chips(chip, want):
    assert fantasy.team_gameweek_points_chip(TEAM, gw({**ALL, 11: 7, 12: 7, 13: 7}), POS, chip) == (want, "Z0")


def test_the_vice_captain_and_the_subs():
    pts = {**{i: 10 for i in range(11) if i not in (0, 4)}, 1: 20, 11: 3, 13: 50}
    assert fantasy.team_gameweek_points_chip(TEAM, gw(pts), POS) == (123, "Z1")


def test_the_first_sub_who_fits_comes_in_first():
    team = dict(TEAM, bench=["Z14", "Z11", "Z13"])
    assert fantasy.team_gameweek_points_chip(team, gw({**{i: 10 for i in range(1, 11)}, 14: 3, 11: 30}), {**POS, "Z14": "BAT"}) == (113, "Z1")


def one(**rows):
    """One Hessle game in 2027, with nobody rated high enough to matter but the player asked about."""
    d = {"matches": [{"Date": "2027-06-05", "Team": "1st", "Opponent": "X", "Result": "L"}], "batting": [], "bowling": [], "fielding": [], "keeping": [], "motm": []}
    for ds, rs in rows.items():
        d[ds] = [{"Date": "2027-06-05", "Team": "1st", **r} for r in rs]
    return fantasy.match_points(d, "2027-06-05", "1st")


CARD = {"hundred": dict(batting=[{"Batter": "A", "Runs": 100, "Balls": 90, "6s": 2, "Dismissal": "Caught"}]),
        "fifty": dict(batting=[{"Batter": "A", "Runs": 50, "Balls": 60, "6s": 0, "Dismissal": "Not Out"}]),
        "duck": dict(batting=[{"Batter": "A", "Runs": 0, "Balls": 3, "Dismissal": "Bowled"}]),
        "nought not out": dict(batting=[{"Batter": "A", "Runs": 0, "Balls": 3, "Dismissal": "Not Out"}]),
        "four": dict(bowling=[{"Bowler": "A", "Overs": 8, "Maidens": 1, "Runs": 20, "Wickets": 4}]),
        "five": dict(bowling=[{"Bowler": "A", "Overs": 8, "Maidens": 0, "Runs": 20, "Wickets": 5}]),
        "field": dict(fielding=[{"Fielder": "A", "Dismissal": "Caught"}] * 3 + [{"Fielder": "A", "Dismissal": "Run Out"}]),
        "keeper": dict(keeping=[{"Keeper": "A", "Dismissal": "Caught"}, {"Keeper": "A", "Dismissal": "Stumping"}])}


def rules():
    """The Rules page's own numbers: {'Each run': 1, 'Hundred': 20 ...}"""
    with open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "docs", "fantasy.html"), encoding="utf-8") as f:
        return {k: int(v) for k, v in re.findall(r"\['([^']+)', '?([+-]?\d+)'?\]", f.read())}


def test_the_scoring_is_what_the_rules_page_says():
    R = rules(); got = {k: {a: b for a, b in one(**c)["A"]["parts"].items() if a != "bonus"} for k, c in CARD.items()}
    assert got["hundred"] == {"runs": 100 * R["Each run"], "sixes": 2 * R["Each six"], "hundred": R["Hundred"]}
    assert got["fifty"] == {"runs": 50 * R["Each run"], "fifty": R["Fifty"]}
    assert got["duck"] == {"duck": R["Duck"]} and got["nought not out"] == {}
    assert got["four"] == {"wickets": 4 * R["Each wicket"], "maidens": R["Maiden"], "four_wkts": R["4-wicket haul"]}
    assert got["five"] == {"wickets": 5 * R["Each wicket"], "five_wkts": R["5-wicket haul"]}
    assert got["field"] == {"catches": 3 * R["Catch"], "run_outs": R["Run-out"], "three_catches": R["3+ catches in a match"]}
    assert got["keeper"] == {"catches": R["Catch"], "stumpings": R["Stumping"]}


def test_man_of_the_match_and_a_win():
    d = {"matches": [{"Date": "2027-06-05", "Team": "1st", "Opponent": "X", "Result": "W"}], "bowling": [], "fielding": [], "keeping": [],
         "batting": [{"Date": "2027-06-05", "Team": "1st", "Batter": n, "Runs": r, "Balls": 20, "Dismissal": "Caught"} for n, r in (("A", 20), ("B", 10))],
         "motm": [{"Date": "2027-06-05", "Team": "1st", "MOTM": "A"}]}
    p, R = fantasy.match_points(d, "2027-06-05", "1st"), rules()
    assert p["A"]["parts"]["motm"] == R["Man of the Match"] and "motm" not in p["B"]["parts"]
    assert p["A"]["parts"]["win"] == p["B"]["parts"]["win"] == R["On the winning team"]


# ---- picking a team, and prices
SATS = ("2027-05-01", "2027-05-08", "2027-05-15")


def test_a_team_costs_100_at_most():
    cost = lambda each: fantasy.check_team(TEAM, {p: {"position": q, "price": each} for p, q in POS.items()})
    assert cost(100 / 14) == [] and cost(100.5 / 14) == ["Over budget: £100.5m of £100m."]
    assert "Pick 3 subs." in fantasy.check_team(dict(TEAM, bench=["Z11"]), {p: {"position": q, "price": 5} for p, q in POS.items()})


def season(year, scores):
    """scores: {player: runs in each of three Saturday games, None = didn't play}. One 1st XI game a week."""
    d = {"matches": [], "bowling": [], "fielding": [], "keeping": [], "motm": []}
    d["batting"] = [{"Date": s.replace("2027", str(year)), "Team": "1st", "Batter": p, "Runs": r[i], "Balls": 40, "Dismissal": "Caught", "Pos": 4} for p, r in scores.items() for i, s in enumerate(SATS) if r[i] is not None]
    d["matches"] = [{"Date": s.replace("2027", str(year)), "Team": "1st", "Opponent": "X", "Result": "L"} for s in SATS]
    return d


def test_starting_prices_run_from_dearest_to_cheapest():
    d = season(2026, {f"P{i}": (i, i, i) for i in range(1, 12)})
    prices, _ = fantasy.auto_prices(d, 2027, [f"P{i}" for i in range(1, 12)])
    assert (prices["P1"], prices["P11"]) == (3.5, 10.5) and list(prices.values()) == sorted(prices.values())


def test_prices_follow_form_after_three_weekends():
    """Well above what the price expects goes up, half of it or two weeks missed goes down, the rest stay."""
    players = [{"name": n, "price": p, "expected": e} for n, p, e in (("Hot", 6.0, 20), ("Warm", 6.0, 20), ("Level", 6.0, 20), ("Cold", 6.0, 20), ("Away", 6.0, 20), ("Cheap", 4.0, 10))]
    d = season(2027, {"Hot": (45, 45, 45), "Warm": (26, 26, 26), "Level": (20, 20, 20), "Cold": (5, 5, 5), "Away": (40, None, None), "Cheap": (10, 10, 10)})
    history, now = fantasy.price_changes(d, 2027, players)
    assert now == {"Hot": 6.0 + fantasy.PRICE_STEP_UP_BIG, "Warm": 6.0 + fantasy.PRICE_STEP_UP, "Level": 6.0, "Cold": 6.0 - fantasy.PRICE_STEP_DOWN, "Away": 6.0 - fantasy.PRICE_STEP_DOWN, "Cheap": 4.0}
    assert [p for _, p in history["Hot"]][:2] == [6.0, 6.0]                                              # nothing moves before the third
    assert fantasy.PRICE_STEP_UP_BIG > fantasy.PRICE_STEP_UP > 0 and fantasy.PRICE_STEP_DOWN > 0


def test_who_counts_as_a_keeper():
    """Three games behind the stumps and a third of his games"""
    d = season(2026, {"Keeps": (10, 10, 10), "Twice": (10, 10, 10), "Bats": (10, 10, 10)})
    d["keeping"] = [{"Date": s.replace("2027", "2026"), "Team": "1st", "Keeper": p, "Dismissal": "Caught"} for p, n in (("Keeps", 3), ("Twice", 2)) for s in SATS[:n]]
    assert fantasy.auto_positions(d, 2027) == {"Keeps": "WK", "Twice": "BAT", "Bats": "BAT"}

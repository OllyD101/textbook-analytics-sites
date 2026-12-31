"""Words and numbers that go out as they are: the margin in an alert, and the league table read from Play-Cricket.

    python3 -m pytest tests/test_margins_and_tables.py -q
"""
import os
import sys

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "pipeline"))
import run  # noqa: E402
from ratings import game_ratings  # noqa: E402


@pytest.mark.parametrize("res, first, us, wl, them, wt, want", [
    ("W", "Bat", 200, 6, 177, 10, "by 23 runs"), ("W", "Bat", 178, 6, 177, 10, "by 1 run"), ("W", "Field", 151, 5, 150, 10, "by 5 wickets"), ("W", "Field", 151, 9, 150, 10, "by 1 wicket"),
    ("L", "Field", 150, 10, 200, 4, "by 50 runs"), ("L", "Bat", 150, 10, 151, 3, "by 7 wickets"), ("D", "Bat", 150, 5, 150, 5, ""), ("W", "Bat", 27, 10, 30, 5, ""), ("W", "Field", 151, 10, 150, 10, "")])
def test_the_margin_in_an_alert(res, first, us, wl, them, wt, want):
    m = {"Result": res, "Bat/Field First": first, "Runs Scored": us, "Wickets Lost": wl, "Runs Conceded": them, "Wickets Taken": wt}
    assert run._margin(m) == want


def test_a_league_table_is_read_by_its_headings():
    """The columns come in any order, and each goes in its own place"""
    lt = {"division_name": "Div 1", "headings": {"column_1": "Team", "column_2": "P", "column_3": "L", "column_4": "T", "column_5": "W", "column_6": "NRR", "column_7": "Pts"},
          "values": [{"position": "1", "team_id": "9", "column_1": "Cottingham CC - 1st XI", "column_2": "22", "column_3": "2", "column_4": "1", "column_5": "17", "column_6": "1.234", "column_7": "189"},
                     {"position": "2", "team_id": "8", "column_1": "Hessle CC - 2nd XI", "column_2": "22", "column_3": "5", "column_4": "0", "column_5": "15", "column_6": "-", "column_7": "158"}]}
    out = run.parse_league(lt, "2nd")
    a, h = out["rows"]
    assert (a["pos"], a["P"], a["W"], a["L"], a["T"], a["pts"], a["nrr"], a["isHessle"]) == (1, 22, 17, 2, 1, 189, 1.23, False) and a["short"] == "Cottingham"
    assert (h["pos"], h["W"], h["L"], h["T"], h["pts"], h["nrr"], h["isHessle"], h["team"], h["xi"]) == (2, 15, 5, 0, 158, 0, True, "Hessle CC 2nd XI", "2nd XI")
    assert out["columns_missing"] == [] and run.parse_league({"headings": {"a": "Team"}, "values": []}, "1st")["columns_missing"] == ["P", "W", "L", "pts"]


def rate(**r):
    g = {"batting": [], "bowling": [], "fielding": [], "keeping": [], **r}
    return round(game_ratings(g)["A"]["score"], 6)


def test_every_part_of_a_rating():
    """The points on the About page, one at a time"""
    bat = lambda runs, balls=0, how="Bowled": rate(batting=[{"Batter": "A", "Runs": runs, "Balls": balls, "Dismissal": how}])
    bowl = lambda o, r, w: rate(bowling=[{"Bowler": "A", "Overs": o, "Runs": r, "Wickets": w}])
    assert (bat(49), bat(50), bat(100)) == (49, 60, 110)                                   # a fifty is worth 10, once
    assert bat(30, 40) == 30 and bat(30, 20) == 36 and bat(10, 200) == 0                  # strike rate 75 is par, and slow scoring costs 10 at most
    assert (bowl(10, 45, 4), bowl(10, 45, 5), bowl(10, 45, 0)) == (88, 125, 0)             # 22 a wicket, 15 for five
    assert bowl(10, 65, 0) == -24 and bowl(10, 20, 0) == 0                                 # dear overs cost, tight ones aren't a bonus
    assert rate(fielding=[{"Fielder": "A", "Dismissal": "Caught"}, {"Fielder": "A", "Dismissal": "Run Out"}], keeping=[{"Keeper": "A", "Dismissal": "Stumped"}]) == 24


def test_level_ratings_go_to_the_wicket_taker():
    from ratings import best
    r = {n: {"score": 66.0, "w": w, "runs": runs} for n, w, runs in (("Bat", 0, 66), ("Bowl", 3, 0), ("Both", 3, 1))}
    assert best(r) == ["Both", "Bowl", "Bat"]


def test_a_total_with_too_few_wickets_uses_the_scorecards_count():
    rep = {"warnings": []}
    rows = {"match": {"Wickets Taken": 3, "Wickets Lost": 9}, "bowling": [{"Wickets": 2}, {"Wickets": 3}], "fielding": [{"Dismissal": "Run Out"}, {"Dismissal": "Caught"}],
            "batting": [{"Dismissal": x} for x in ("Bowled", "Not Out", "DNB", "Absent", "Caught")]}
    run.fix_totals(rows, rep, "a game")
    assert rows["match"] == {"Wickets Taken": 6, "Wickets Lost": 9} and len(rep["warnings"]) == 1         # never lowered


def test_overs_we_already_had_are_kept_when_play_cricket_has_none():
    m = lambda b, w: {"Date": "2026-05-02", "Team": "1st", "Opponent": "X", "Overs Batted": b, "Overs Bowled": w}
    new = {"match": m(0, 38.2), "batting": []}
    run.keep_site_detail(new, {"matches": [m(45.0, 40.0)], "batting": []})
    assert (new["match"]["Overs Batted"], new["match"]["Overs Bowled"]) == (45.0, 38.2)


def test_the_checker_spots_what_cannot_be_right(tmp_path):
    """One made-up game with six things wrong with it"""
    import json
    import subprocess
    g = {"Date": "2030-05-04", "Team": "1st", "Opponent": "X"}
    d = {"matches": [{**g, "Result": "W", "Bat/Field First": "Bat", "Runs Scored": 134, "Wickets Lost": 1, "Runs Conceded": 100, "Wickets Taken": 10, "Overs Batted": 45, "Overs Bowled": 30.7}],
         "batting": [{**g, "Innings": 1, "Batter": "A", "Runs": 500, "Balls": 60, "Dismissal": "Bowled", "Pos": 1, "4s": 1, "6s": 1}], "fielding": [], "keeping": [], "potm": [], "abandoned": [], "appearances": [],
         "bowling": [{**g, "Innings": 2, "Bowler": "B", "Overs": 4.7, "Balls": 31, "Runs": 10, "Wickets": 11, "Maidens": 0}], "motm": [{**g, "MOTM": "Nobody"}]}
    f = tmp_path / "d.json"; f.write_text(json.dumps(d))
    out = subprocess.run([sys.executable, os.path.join(os.path.dirname(run.__file__), "check_data.py"), str(f)], capture_output=True, text=True); out = out.stdout + out.stderr
    for what in ("Invalid overs", "More than 10 wickets", "Runs impossible for balls", "batters 500 > team 134", "MoTM winner not in that match"):
        assert what in out, (what, out[-1500:])

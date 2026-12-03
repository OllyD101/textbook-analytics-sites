"""Awards from the match ratings (config awards.method = "ratings", the default).

    python -m pytest tests/test_ratings_awards.py
"""
import json
import os
import shutil
import sys
from datetime import date

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_pipeline import REPO, sandbox, data, add_2027_match, run_seasons   # noqa: E402
sys.path.insert(0, os.path.join(REPO, "pipeline"))
from ratings import rating, game_ratings, best   # noqa: E402
from awards import award_by_ratings  # noqa: E402


def test_rating_scale():
    assert rating(0) == 5.5
    assert rating(50) == 7.5
    assert rating(87.5) == 9.0                       # where the easing starts
    assert 9.2 < rating(97.1) < 9.4                  # Owen Waterson v Beverley Town (4/39, 1 catch, 1* off 1)
    assert rating(400) == 10.0 and rating(160) < 10.0
    assert rating(-500) == 3.0


def _game(bat=(), bowl=(), fld=(), keep=()):
    return {"batting": list(bat), "bowling": list(bowl), "fielding": list(fld), "keeping": list(keep)}


def test_one_game():
    g = _game(
        bat=[{"Batter": "A", "Runs": 60, "Balls": 60, "Dismissal": "Caught", "Pos": 1},
             {"Batter": "B", "Runs": 12, "Balls": "-", "Dismissal": "Bowled", "Pos": 2},     # no balls recorded: runs only
             {"Batter": "C", "Runs": None, "Dismissal": "DNB", "Pos": 11},
             {"Batter": "Unsure", "Runs": 99, "Balls": 50, "Dismissal": "Caught", "Pos": 3}],
        bowl=[{"Bowler": "C", "Overs": 10, "Runs": 30, "Wickets": 3}],
        fld=[{"Fielder": "B", "Dismissal": "Caught"}, {"Fielder": "B", "Dismissal": "Run Out"}],
        keep=[{"Keeper": "D", "Dismissal": "Stumping"}])
    r = game_ratings(g)
    assert "Unsure" not in r
    assert r["A"]["score"] == 60 + 10 + (100 - 75) * 60 / 250
    assert r["B"]["score"] == 12 + 16 and r["B"]["balls"] == 0
    assert r["C"]["score"] == 66
    assert r["D"]["score"] == 8 and r["D"]["st"] == 1
    assert best(r)[0] == "A"


def test_awards_follow_the_ratings_and_settle():
    tmp = sandbox(); dt = add_2027_match(tmp)                 # Sat 1 May 2027: Owen Waterson 7/53
    run_seasons(tmp, today="2027-06-10")
    d = data(tmp)
    game = next(r for r in d["motm"] if r["Date"] == dt and r["Team"] == "1st")
    assert game["MOTM"] == "Owen Waterson" and game["Source"] == "Rating"
    assert any("May 2027" in r["months"] for r in d["potm"])
    # every rated game's award is its top-rated player
    from ratings import index_by_game
    ix = index_by_game(d)
    for r in d["motm"]:
        if r.get("Source") == "Rating":
            assert best(game_ratings(ix[(r["Date"], r["Team"])]))[0] == r["MOTM"]
    # a second run changes nothing
    before = json.dumps(d["motm"], sort_keys=True) + json.dumps(d["potm"], sort_keys=True)
    run_seasons(tmp, today="2027-06-10")
    d2 = data(tmp)
    assert json.dumps(d2["motm"], sort_keys=True) + json.dumps(d2["potm"], sort_keys=True) == before
    shutil.rmtree(tmp)


def test_captain_override_still_wins():
    tmp = sandbox(); dt = add_2027_match(tmp)
    with open(os.path.join(tmp, "pipeline", "manual", "motm.csv"), "a", encoding="utf-8") as f:
        f.write(f"{dt},1st,Joel Connell\n")
    run_seasons(tmp, today="2027-06-10")
    game = next(r for r in data(tmp)["motm"] if r["Date"] == dt and r["Team"] == "1st")
    assert game["MOTM"] == "Joel Connell" and game["Source"] == "Captain"
    shutil.rmtree(tmp)


def test_month_not_awarded_until_over():
    d = {"matches": [{"Date": "2027-05-01", "Team": "1st", "Opponent": "X"}, {"Date": "2027-05-08", "Team": "1st", "Opponent": "Y"}],
         "batting": [{"Date": dt, "Team": "1st", "Batter": "A", "Runs": 40, "Balls": 40, "Dismissal": "Caught"} for dt in ("2027-05-01", "2027-05-08")]
         + [{"Date": "2027-05-01", "Team": "1st", "Batter": "B", "Runs": 90, "Balls": 60, "Dismissal": "Caught"}],
         "bowling": [], "fielding": [], "keeping": [], "motm": [], "potm": []}
    rep = {"warnings": [], "errors": []}
    award_by_ratings(d, {"potm_grace_days": 3}, rep, today=date(2027, 6, 2))
    assert d["potm"] == []                                     # month over, but still in the grace days
    award_by_ratings(d, {"potm_grace_days": 3}, rep, today=date(2027, 6, 4))
    assert d["potm"] == [{"player": "A", "wins": 1, "months": ["May 2027"]}]   # B was better once, but A played twice


def test_fantasy_rating_bonus_from_2027():
    import fantasy
    rows = lambda d: {
        "matches": [{"Date": d, "Team": "1st", "Opponent": "X", "Result": "L"}],
        "batting": [{"Date": d, "Team": "1st", "Batter": n, "Runs": r, "Balls": b, "Dismissal": "Caught"} for n, r, b in (("A", 80, 60), ("B", 40, 40), ("C", 20, 30), ("D", 5, 10))],
        "bowling": [], "fielding": [], "keeping": [], "motm": []}
    old = fantasy.match_points(rows("2026-06-06"), "2026-06-06", "1st")
    assert not any("bonus" in v["parts"] for v in old.values())          # finished seasons unchanged
    new = fantasy.match_points(rows("2027-06-05"), "2027-06-05", "1st")
    assert [new[n]["parts"].get("bonus") for n in "ABCD"] == [3, 2, 1, None]


def test_fantasy_form_file():
    from ratings import fantasy_form
    d = {"matches": [{"Date": "2026-05-02", "Team": "1st", "Opponent": "Kirkella CC"}, {"Date": "2026-05-09", "Team": "1st", "Opponent": "Kirkella CC"}],
         "batting": [{"Date": dt, "Team": "1st", "Batter": "A", "Runs": 30, "Balls": 30, "Dismissal": "Not Out"} for dt in ("2026-05-02", "2026-05-09")],
         "bowling": [{"Date": "2026-05-09", "Team": "1st", "Bowler": "A", "Overs": 5, "Runs": 20, "Wickets": 2}], "fielding": [], "keeping": []}
    f = fantasy_form(d)["players"]["A"]
    assert f["g"][-1][4] == "30* (30) · 2/20" and f["vs"]["Kirkella CC"][:3] == [2, 60, 2] and f["season"][0] == 2026


def test_fantasy_notification_wording():
    sys.path.insert(0, os.path.join(REPO, "pipeline"))
    from fantasy_notify import deadline_message, roundup_messages
    assert deadline_message(5, "12:00", True)[0] == "Fantasy: Gameweek 5 locks at 12:00"
    assert "last week's team plays" in deadline_message(5, "12:00", False)[1]
    scores = [{"user_id": "u1", "gw": "2027-05-01", "points": 50}, {"user_id": "u2", "gw": "2027-05-01", "points": 70},
              {"user_id": "u1", "gw": "2027-05-08", "points": 64}, {"user_id": "u2", "gw": "2027-05-08", "points": 30}]
    build, general = roundup_messages(scores, "2027-05-08", 2, ("Owen Waterson", 61))
    t, b = build({"fantasy": True, "fantasy_user": "u1"})
    assert t == "Fantasy: you scored 64 in Gameweek 2" and b.startswith("You're 1st, up 1.") and "Owen Waterson (61 pts, 122 as captain)" in b
    assert build({"fantasy": False}) is None and build({"fantasy": True, "fantasy_user": None}) == general

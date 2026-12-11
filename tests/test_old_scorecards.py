"""Older Play-Cricket games (2006-2010): team sheets with no individual scores, abandoned games, and the odd old format.

    python tests/make_fixtures.py tests/baseline_data.json tests/fixtures   # once
    python -m pytest tests/test_old_scorecards.py -q

A team sheet with no scores counts as an appearance for everyone on it, with the result and totals, but gives nobody
batting, bowling or fielding figures. An abandoned game is listed (with appearances if there's a team sheet) but is never a
result: it isn't in the matches list that records and win percentages read. Cancelled and conceded games stay out.
"""
import copy
import json
import os
import shutil
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_pipeline import REPO, sandbox, data, sig, DS   # noqa: E402

sys.path.insert(0, os.path.join(REPO, "pipeline"))
from transform import Names, convert   # noqa: E402
from run import blocking_checks   # noqa: E402

TEAMS = {"1st XI": "1st", "2nd XI": "2nd", "3rd XI": "3rd"}
SHEET = ["Al Ant", "Bo Bee", "Cy Cat", "Di Dog", "Ed Eel", "Fi Fox", "Gus Gnu", "Hal Hen", "Ivo Ibis", "Jo Jay", "Ken Kite"]


def names():
    return Names(["Testers CC"], set(SHEET), {"opponents": {}, "players": {}}, {})


def bat(pos, name, how="", runs="", **kw):
    return dict({"position": str(pos), "batsman_name": name, "batsman_id": f"p{pos}", "how_out": how, "runs": str(runs),
                 "fielder_name": "", "fielder_id": "", "bowler_name": "", "bowler_id": "", "balls": "", "fours": "", "sixes": ""}, **kw)


def bowl(name, overs, runs="20", wkts="1", bid="o1"):
    return {"bowler_name": name, "bowler_id": bid, "overs": str(overs), "maidens": "0", "runs": str(runs), "wickets": str(wkts), "wides": "0", "no_balls": "0"}


def md(result="W", h_bat=None, h_bowl_by_opp=None, o_bat=None, our_bowling=None, h_runs="128", o_runs="100", h_overs="45", o_overs="40",
       sheet=SHEET, opp_club="Testers CC", innings=True, fow=None):
    """A Play-Cricket scorecard, Hessle (team 1) at home, batting first."""
    h = {"team_batting_id": "1", "runs": h_runs, "wickets": "6", "overs": h_overs, "total_extras": "",
         "bat": h_bat if h_bat is not None else [bat(i + 1, n) for i, n in enumerate(sheet)],
         "fow": fow or [], "bowl": h_bowl_by_opp or []}
    o = {"team_batting_id": "2", "runs": o_runs, "wickets": "10", "overs": o_overs, "total_extras": "",
         "bat": o_bat or [], "fow": [], "bowl": our_bowling or []}
    return {"id": 1, "match_date": "05/05/2007", "home_club_name": "Hessle CC", "home_team_name": "1st XI", "home_team_id": "1",
            "away_club_name": opp_club, "away_team_name": "1st XI", "away_team_id": "2", "batted_first": "1",
            "toss_won_by_team_id": "1", "result": result, "result_applied_to": "1" if result == "W" else "", "result_description": result,
            "players": [{"home_team": [{"player_name": n, "player_id": f"p{i + 1}", "wicket_keeper": False} for i, n in enumerate(sheet)]},
                        {"away_team": []}],
            "innings": [h, o] if innings else []}


def conv(m):
    return convert(m, names(), "Hessle", TEAMS)


# ---------------------------------------------------------------- converting one scorecard
def test_team_sheet_only_counts_appearances_not_figures():
    rows, issues = conv(md())
    assert rows["match"]["Result"] == "W" and rows["match"]["Runs Scored"] == 128 and rows["match"]["Runs Conceded"] == 100
    assert rows["batting"] == [] and rows["bowling"] == [] and rows["fielding"] == [] and rows["keeping"] == []
    assert sorted(r["Player"] for r in rows["appearances"]) == sorted(SHEET)
    assert all((r["Date"], r["Team"], r["Opponent"]) == ("2007-05-05", "1st", "Testers CC") for r in rows["appearances"])
    assert not any("batters' runs" in i or "wicketkeeper" in i for i in issues), issues
    assert any("no individual scores" in i for i in issues), issues


def test_full_scorecard_has_no_appearance_rows():
    h = [bat(1, "Al Ant", "b", 60, bowler_name="Opp One", bowler_id="o1"), bat(2, "Bo Bee", "no", 68)] + [bat(i + 3, n, "dnb") for i, n in enumerate(SHEET[2:])]
    rows, issues = conv(md(h_bat=h, our_bowling=[bowl("Cy Cat", 20, 50, 5, "p3"), bowl("Di Dog", 20, 50, 5, "p4")]))
    assert len(rows["batting"]) == 11 and len(rows["bowling"]) == 2
    assert rows["appearances"] == []


def test_abandoned_game_is_listed_with_its_team_sheet():
    rows, issues = conv(md(result="A", innings=False))
    assert rows["match"] is None
    assert rows["abandoned"] == {"Date": "2007-05-05", "Team": "1st", "Opponent": "Testers CC", "Home/Away": "Home"}
    assert sorted(r["Player"] for r in rows["appearances"]) == sorted(SHEET)
    for ds in ("batting", "bowling", "fielding", "keeping", "opp_batting", "opp_bowling", "dismissals", "partnerships"):
        assert rows.get(ds, []) == [], ds


def test_partly_played_abandoned_game_keeps_no_figures():
    h = [bat(1, "Al Ant", "no", 33), bat(2, "Bo Bee", "no", 12)]
    rows, _ = conv(md(result="A", h_bat=h, h_runs="50", o_runs="0"))
    assert rows["match"] is None and rows["batting"] == [] and rows["abandoned"]["Team"] == "1st"
    assert sorted(r["Player"] for r in rows["appearances"]) == sorted(SHEET)


def test_abandoned_without_team_sheet_lists_the_fixture_only():
    rows, _ = conv(md(result="A", innings=False, sheet=[]))
    assert rows["abandoned"]["Opponent"] == "Testers CC" and rows["appearances"] == []


def test_cancelled_and_conceded_still_skipped():
    for res in ("C", "CON"):
        rows, issues = conv(md(result=res, innings=False))
        assert rows is None and "skipped" in issues[0], (res, issues)


def test_handled_ball_is_a_known_dismissal():
    h = [bat(1, "Al Ant", "handled ball", 10, bowler_name="", bowler_id=""), bat(2, "Bo Bee", "no", 118)]
    rows, issues = conv(md(h_bat=h, our_bowling=[bowl("Cy Cat", 40, 100, 10, "p3")]))
    assert rows["batting"][0]["Dismissal"] == "Handled Ball"
    assert not any("unrecognised dismissal" in i for i in issues), issues


def test_missing_innings_length_comes_from_the_bowlers():
    h = [bat(1, "Al Ant", "no", 70), bat(2, "Bo Bee", "no", 58)]
    rows, issues = conv(md(h_bat=h, h_overs="0", o_overs="", our_bowling=[bowl("Cy Cat", 20.3, 50, 5, "p3"), bowl("Di Dog", 18, 50, 5, "p4")],
                           h_bowl_by_opp=[bowl("Opp One", 25, 60, 3, "o1"), bowl("Opp Two", 20, 68, 3, "o2")]))
    assert rows["match"]["Overs Bowled"] == 38.3 and rows["match"]["Overs Batted"] == 45
    assert all(r["Opp Overs"] == 38.3 for r in rows["bowling"])
    assert set(rows["filled"]) == {"Overs Bowled", "Overs Batted"}
    assert not any("innings lasted" in i for i in issues), issues


def test_blank_fall_of_wickets_scores_are_not_recorded_not_a_new_format():
    blank = [{"batsman_in_id": "", "batsman_in_name": "", "batsman_in_runs": "", "batsman_out_id": "", "batsman_out_name": "", "runs": "", "wickets": str(i)} for i in range(1, 4)]
    h = [bat(1, "Al Ant", "b", 60, bowler_name="Opp One", bowler_id="o1"), bat(2, "Bo Bee", "no", 68)]
    rows, issues = conv(md(h_bat=h, fow=blank, our_bowling=[bowl("Cy Cat", 40, 100, 10, "p3")]))
    assert not any("fall of wickets has fields" in i for i in issues), issues


def test_missing_opponent_name_is_flagged_not_blank():
    rows, issues = conv(md(opp_club=""))
    assert rows["match"]["Opponent"] == "Unknown opponent"
    assert any("no opponent name" in i for i in issues), issues


# ---------------------------------------------------------------- a backfill run
def add_2007_fixtures(tmp):
    """Three 2007 games built from real 2026-shaped scorecards: a team sheet with no scores, an abandoned game, a cancelled one."""
    fx = os.path.join(tmp, "tests", "fixtures")
    listing = json.load(open(os.path.join(fx, "matches_2026.json")))["matches"]
    ours = [m for m in listing if m.get("home_team_name") == "1st XI" and "Hessle" in (m.get("home_club_name") or "")
            and os.path.exists(os.path.join(fx, f"match_{m['id']}.json"))][:3]
    out = []
    for i, (m, res) in enumerate(zip(ours, ("sheet", "A", "C"))):
        d = copy.deepcopy(json.load(open(os.path.join(fx, f"match_{m['id']}.json")))["match_details"][0])
        d["id"] = 700000 + i
        dd, mo, _ = d["match_date"].split("/"); d["match_date"] = f"{dd}/{mo}/2007"
        hid = str(d["home_team_id"])
        if res == "sheet":   # keep the team sheet and totals, drop every individual figure
            for inn in d["innings"]:
                inn["fow"] = []
                for b in inn.get("bat") or []:
                    b.update({"how_out": "", "runs": "", "balls": "", "fours": "", "sixes": "", "bowler_name": "", "bowler_id": "", "fielder_name": "", "fielder_id": ""})
                inn["bowl"] = []
        else:
            d["result"], d["result_description"] = res, {"A": "Abandoned", "C": "Cancelled"}[res]
            d["innings"] = []
        json.dump({"match_details": [d]}, open(os.path.join(fx, f"match_{d['id']}.json"), "w"))
        out.append(dict(m, id=d["id"], match_date=d["match_date"], result=d["result"]))
        assert str(d["home_team_id"]) == hid
    json.dump({"matches": out}, open(os.path.join(fx, "matches_2007.json"), "w"))
    return out


def run(tmp, mode, season):
    p = subprocess.run([sys.executable, "pipeline/run.py", "--mode", mode, "--fixtures", "tests/fixtures", "--seasons", season], cwd=tmp,
                       capture_output=True, text=True, env=dict(os.environ, PIPELINE_TODAY="2026-10-21"))
    assert p.returncode == 0, p.stdout + p.stderr
    return open(os.path.join(tmp, "pipeline", "last_report.md"), encoding="utf-8").read()


def test_backfill_adds_team_sheet_and_abandoned_games():
    tmp = sandbox()
    try:
        games = add_2007_fixtures(tmp)
        run(tmp, "publish", "2026")
        before = data(tmp)
        dry = run(tmp, "dry_run", "2007")
        assert "(abandoned)" in dry and "Cancelled" in dry, dry
        rep = run(tmp, "publish", "2007")
        after = data(tmp)
        assert "Man of the Match yet" not in "\n".join(l for l in rep.splitlines() if "2007" in l), rep   # no award to chase for a team sheet
        sheet_m = [m for m in after["matches"] if m["Date"].startswith("2007")]
        assert len(sheet_m) == 1, sheet_m                                          # the team-sheet game is a result
        assert not any(r["Date"].startswith("2007") for ds in ("batting", "bowling", "fielding", "keeping") for r in after[ds])
        ab = [r for r in after.get("abandoned", []) if r["Date"].startswith("2007")]
        assert len(ab) == 1                                                         # the abandoned game is listed, not a result
        assert not any(m["Date"] == ab[0]["Date"] and m["Team"] == ab[0]["Team"] for m in after["matches"])
        apps = [r for r in after.get("appearances", []) if r["Date"] == sheet_m[0]["Date"]]
        assert len(apps) >= 11, apps
        assert blocking_checks(after) == []
        # nothing that was already on the site changed
        assert {ds: sorted(map(sig, before[ds]), key=repr) for ds in DS} == \
               {ds: sorted((sig(r) for r in after[ds] if not r["Date"].startswith("2007")), key=repr) for ds in DS}
        # a second run changes nothing
        snap = open(os.path.join(tmp, "docs", "data.json")).read()
        run(tmp, "publish", "2007")
        assert open(os.path.join(tmp, "docs", "data.json")).read() == snap
    finally:
        shutil.rmtree(tmp)


def test_appearance_rows_need_a_game():
    d = {"matches": [], "batting": [], "bowling": [], "fielding": [], "keeping": [], "abandoned": [],
         "appearances": [{"Date": "2007-05-05", "Team": "1st", "Opponent": "Testers CC", "Player": "Al Ant"}]}
    assert any("appearances" in e for e in blocking_checks(d))

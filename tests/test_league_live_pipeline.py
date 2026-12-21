"""League live scores: today's games in Hessle's divisions, from the league's fixture list and each game's scorecard."""
import json
import os
import sys

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(REPO, "pipeline"))
import league_live as ll  # noqa: E402
import pc_api  # noqa: E402

CFG = json.load(open(os.path.join(REPO, "pipeline", "config.json")))
DAY = "2027-05-08"


def _w(folder, name, obj):
    json.dump(obj, open(os.path.join(str(folder), name), "w"))


def _fx(mid, h, a, div="134459", time="13:00", date="08/05/2027"):
    return {"id": mid, "match_date": date, "match_time": time, "competition_id": div, "competition_name": "Division 1", "no_of_overs": "45",
            "home_club_name": h[0], "home_team_name": h[1], "home_team_id": h[2], "away_club_name": a[0], "away_team_name": a[1], "away_team_id": a[2]}


def _inn(t, runs, wkts, overs, bats):
    return {"team_batting_id": t, "runs": str(runs), "wickets": str(wkts), "overs": overs, "total_extras": "0",
            "bat": [{"batsman_name": n, "batsman_id": str(i), "runs": str(r), "balls": str(b), "how_out": how, "bowler_name": "B Bowler"} for i, (n, r, b, how) in enumerate(bats)],
            "bowl": [{"bowler_name": "B Bowler", "bowler_id": "99", "overs": "8", "maidens": "1", "runs": "30", "wickets": "1"}]}


def _setup(tmp_path):
    fx = tmp_path / "fx"; fx.mkdir()
    lg = tmp_path / "league"; lg.mkdir()
    _w(lg, "index.json", {"files": [{"season": "2027", "xi": "1st", "file": "2027-1st.json"}]})
    _w(lg, "2027-1st.json", {"season": "2027", "xi": "1st", "league_id": "8240", "division_id": "134459", "division_name": "Division 1 Holderness", "teams": {}, "games": []})
    CO, BT, HE, WE, OT = ("Cottingham CC", "1st XI", "11"), ("Beverley Town CC", "1st XI", "12"), ("Hessle CC", "1st XI", "13"), ("Welton CC", "1st XI", "14"), ("Other CC", "1st XI", "15")
    _w(fx, "matches_2027.json", {"matches": [
        _fx(1, CO, BT), _fx(2, HE, WE), _fx(3, OT, WE, div="999"),            # game 3: another division
        _fx(4, CO, HE, date="01/05/2027"), _fx(5, WE, OT, time="17:30")]})      # game 4: last week; game 5: not started
    _w(fx, "match_1.json", {"match_details": [{"id": 1, "result_description": "", "innings": [
        _inn("11", 212, 4, "40", [("A One", 100, 90, "ct"), ("A Two", 112, 100, "not out")]),
        _inn("12", 96, 3, "21.4", [("B One", 40, 50, "b"), ("B Two", 38, 44, "not out"), ("B Three", 18, 20, "not out")])]}]})
    _w(fx, "match_2.json", {"match_details": [{"id": 2, "result_description": "Hessle CC - 1st XI - Won", "innings": [
        _inn("14", 150, 10, "44", [("W One", 150, 200, "b")]), _inn("13", 151, 2, "30", [("H One", 151, 150, "not out")])]}]})
    _w(fx, "match_5.json", {"match_details": [{"id": 5, "result_description": "", "innings": [{"team_batting_id": "14", "runs": None, "bat": []}]}]})
    return fx, lg


class Counting(pc_api.FixtureClient):
    def __init__(self, folder):
        super().__init__(str(folder)); self.details = []

    def match_detail(self, mid):
        self.details.append(mid); return super().match_detail(mid)


def test_todays_games_in_our_divisions(tmp_path):
    fx, lg = _setup(tmp_path)
    rows = ll.collect(Counting(fx), CFG, DAY, str(lg), {}, {})
    assert sorted(r["id"] for r in rows) == [1, 2, 5]
    assert all(r["key"] == f"L|{r['id']}" and r["xi"] == "1st" and r["div"] == "Division 1 Holderness" for r in rows)


def test_live_game_state(tmp_path):
    fx, lg = _setup(tmp_path)
    g = {r["id"]: r for r in ll.collect(Counting(fx), CFG, DAY, str(lg), {}, {})}[1]
    assert g["status"] == "live" and g["teams"] == {"11": "Cottingham CC – 1st XI", "12": "Beverley Town CC – 1st XI"}
    assert g["h"] == "11" and g["a"] == "12" and g["start"] == "13:00" and g["max_overs"] == 45
    assert g["chase"] == {"need": 117, "balls_left": 140, "batting": "12"}
    assert [i["r"] for i in g["inn"]] == [212, 96]


def test_finished_and_not_started(tmp_path):
    fx, lg = _setup(tmp_path)
    g = {r["id"]: r for r in ll.collect(Counting(fx), CFG, DAY, str(lg), {}, {})}
    assert g[2]["status"] == "result" and g[2]["res"] == "Hessle CC - 1st XI - Won" and g[2]["chase"] is None
    assert g[5]["status"] == "not started" and g[5]["inn"] == []


def test_finished_games_not_fetched_again(tmp_path):
    fx, lg = _setup(tmp_path)
    first = ll.collect(Counting(fx), CFG, DAY, str(lg), {}, {})
    prev = {r["key"]: r for r in first}
    c = Counting(fx)
    again = ll.collect(c, CFG, DAY, str(lg), prev, {})
    assert 2 not in c.details and sorted(r["id"] for r in again) == [1, 2, 5]


def test_divisions_from_next_season_step_before_files_exist(tmp_path):
    fx, lg = _setup(tmp_path)
    _w(lg, "index.json", {"files": [{"season": "2026", "xi": "1st", "file": "2026-1st.json"}]})
    _w(lg, "2026-1st.json", {"season": "2026", "xi": "1st", "league_id": "8240", "division_id": "1", "division_name": "Old", "teams": {}, "games": []})
    os.remove(os.path.join(str(lg), "2027-1st.json"))
    state = {"upcoming_league": {"divisions": {"2027": {"1st": "134459"}}}}
    rows = ll.collect(Counting(fx), CFG, DAY, str(lg), {}, state)
    assert sorted(r["id"] for r in rows) == [1, 2, 5] and rows[0]["div"] == "Division 1"


def test_changed_rows_only(tmp_path):
    fx, lg = _setup(tmp_path)
    first = ll.collect(Counting(fx), CFG, DAY, str(lg), {}, {})
    prev = {r["key"]: dict(r, updated="2027-05-08T15:00:00Z") for r in first}
    assert ll.changed(ll.collect(Counting(fx), CFG, DAY, str(lg), prev, {}), prev) == []


def test_names_have_no_markup(tmp_path):
    fx, lg = _setup(tmp_path)
    d = json.load(open(os.path.join(str(fx), "match_1.json")))
    d["match_details"][0]["innings"][0]["bat"][0]["batsman_name"] = "<b>Bold</b>"
    _w(fx, "match_1.json", d)
    g = {r["id"]: r for r in ll.collect(Counting(fx), CFG, DAY, str(lg), {}, {})}[1]
    assert "<" not in json.dumps(g)


class Failing(Counting):
    def match_detail(self, mid):
        if mid == 5:
            raise pc_api.PlayCricketError("match_detail.json refused (HTTP 500)")
        return super().match_detail(mid)


def test_one_failed_scorecard_keeps_the_rest(tmp_path):
    """Review: one broken card mustn't throw away every game; the last check's row is kept for it."""
    fx, lg = _setup(tmp_path)
    prev = {"L|5": {"key": "L|5", "id": 5, "status": "not started"}}
    rows = {r["id"]: r for r in ll.collect(Failing(fx), CFG, DAY, str(lg), prev, {})}
    assert sorted(rows) == [1, 2, 5] and rows[5] == prev["L|5"]
    assert sorted(r["id"] for r in ll.collect(Failing(fx), CFG, DAY, str(lg), {}, {})) == [1, 2]


def test_missing_xi_filled_from_next_season_divisions(tmp_path):
    """Review: the 1st XI has a file but the 3rd XI doesn't yet: its division still comes from state.json."""
    fx, lg = _setup(tmp_path)
    d = json.load(open(os.path.join(str(fx), "matches_2027.json")))
    d["matches"][2]["competition_id"] = "777"           # game 3 (Other v Welton) is in the 3rd XI's division
    _w(fx, "matches_2027.json", d)
    _w(fx, "match_3.json", {"match_details": [{"id": 3, "innings": []}]})
    rows = ll.collect(Counting(fx), CFG, DAY, str(lg), {}, {"upcoming_league": {"divisions": {"2027": {"1st": "134459", "3rd": "777"}}}})
    assert {r["id"]: r["xi"] for r in rows}[3] == "3rd"


def test_declared_first_innings_is_a_break(tmp_path):
    fx, lg = _setup(tmp_path)
    d = json.load(open(os.path.join(str(fx), "match_5.json")))
    d["match_details"][0]["innings"] = [dict(_inn("14", 200, 6, "40", [("X", 200, 150, "not out")]), declared=True)]
    _w(fx, "match_5.json", d)
    assert {r["id"]: r for r in ll.collect(Counting(fx), CFG, DAY, str(lg), {}, {})}[5]["status"] == "innings break"


def _model_dir(lg):
    """Enough finished games in the league folder for WinCast to fit a curve."""
    games = [{"id": i, "d": "2026-06-01", "h": "1", "a": "2", "res": "x - Won",
              "inn": [{"t": "1", "r": t, "w": 10, "o": "45"}, {"t": "2", "r": t + (5 if t < 170 else -20), "w": 5, "o": "40"}]} for i, t in enumerate(range(80, 280, 2))]
    json.dump({"season": "2026", "xi": "1st", "league_id": "8240", "division_id": "1", "games": games}, open(os.path.join(str(lg), "2026-1st.json"), "w"))
    idx = json.load(open(os.path.join(str(lg), "index.json")))
    idx["files"].append({"season": "2026", "xi": "1st", "file": "2026-1st.json"})
    json.dump(idx, open(os.path.join(str(lg), "index.json"), "w"))


def test_wincast_on_live_games(tmp_path):
    fx, lg = _setup(tmp_path)
    _model_dir(lg)
    g = {r["id"]: r for r in ll.collect(Counting(fx), CFG, DAY, str(lg), {}, {})}
    live = g[1]                                   # Cottingham 212/4, Beverley 96/3 after 21.4 chasing
    assert live["wc"]["11"] + live["wc"]["12"] == 100 and live["wc"]["11"] > 50
    assert live["wch"] == [[370, live["wc"]["11"]]] and live["wcn"] == 100
    assert "wc" not in g[5] or g[5]["wc"] is None   # not started: nothing to show


def test_wincast_history_grows_with_each_change(tmp_path):
    fx, lg = _setup(tmp_path)
    _model_dir(lg)
    first = {r["key"]: r for r in ll.collect(Counting(fx), CFG, DAY, str(lg), {}, {})}
    first["L|1"]["wch"] = [[300, 60]]
    again = {r["id"]: r for r in ll.collect(Counting(fx), CFG, DAY, str(lg), first, {})}
    assert again[1]["wch"][0] == [300, 60] and again[1]["wch"][-1][0] == 370 and len(again[1]["wch"]) == 2

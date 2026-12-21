"""League data: every game in each Hessle division, kept up to date, one file per season and XI."""
import json
import os
import sys

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(REPO, "pipeline"))
import league_games as lg  # noqa: E402
import pc_api  # noqa: E402

CFG = json.load(open(os.path.join(REPO, "pipeline", "config.json")))


def _w(folder, name, obj):
    json.dump(obj, open(os.path.join(str(folder), name), "w"))


def _row(mid, lu="01/06/2026", home=("Cottingham CC", "1st XI", "11"), away=("Welton CC", "1st XI", "12"), date="01/06/2026"):
    return {"id": mid, "last_updated": lu, "match_date": date, "competition_name": "Premier Division",
            "home_club_name": home[0], "home_team_name": home[1], "home_team_id": home[2],
            "away_club_name": away[0], "away_team_name": away[1], "away_team_id": away[2], "result_description": f"Game {mid} result"}


def _md(mid, home_id="11", away_id="12", extras="5", runs=None, name="Bat"):
    bat = [{"batsman_name": f"{name} {i}", "batsman_id": str(100 + i), "how_out": "ct", "bowler_name": "Bowler A", "runs": "10", "balls": "12" if i else ""} for i in range(3)]
    total = runs if runs is not None else str(30 + int(extras or 0))
    bowl = [{"bowler_name": "Bowler A", "bowler_id": "200", "overs": "4.2", "maidens": "1", "runs": "20", "wickets": "2"}]
    inn = lambda t: {"team_batting_id": t, "runs": total, "wickets": "3", "overs": "20.0", "total_extras": extras, "bat": bat, "bowl": bowl}
    return {"match_details": [{"id": mid, "innings": [inn(home_id), inn(away_id)]}]}


class Counting(pc_api.FixtureClient):
    def __init__(self, folder):
        super().__init__(str(folder)); self.details = []

    def match_detail(self, match_id):
        self.details.append(match_id); return super().match_detail(match_id)


def _division(folder, rows, mds=None):
    _w(folder, "result_summary_134459_2026.json", {"result_summary": rows})
    for r in rows:
        _w(folder, f"match_{r['id']}.json", (mds or {}).get(r["id"]) or _md(r["id"], r["home_team_id"], r["away_team_id"]))


def _upd(client, existing=None, budget=100):
    return lg.update_division(client, existing, "2026", "1st", "77", "134459", {"left": budget})


def test_new_division_fetches_every_game(tmp_path):
    _division(tmp_path, [_row(i, date=f"0{i}/06/2026") for i in range(1, 5)])
    f, ch = _upd(Counting(tmp_path))
    assert (ch["added"], ch["updated"], ch["removed"], ch["waiting"]) == (4, 0, 0, 0)
    assert (f["season"], f["xi"], f["league_id"], f["division_id"], f["division_name"]) == ("2026", "1st", "77", "134459", "Premier Division")
    assert f["teams"] == {"11": "Cottingham CC – 1st XI", "12": "Welton CC – 1st XI"}
    g = f["games"][0]
    assert [x["d"] for x in f["games"]] == ["2026-06-04", "2026-06-03", "2026-06-02", "2026-06-01"]
    assert (g["id"], g["h"], g["a"], g["res"], g["lu"]) == (4, "11", "12", "Game 4 result", "01/06/2026")
    i = g["inn"][0]
    assert (i["t"], i["r"], i["w"], i["o"], i["x"]) == ("11", 35, 3, "20.0", 5)
    assert i["bat"][0] == ["Bat 0", "100", 10, None, "ct", "Bowler A"] and i["bat"][1][3] == 12
    assert i["bowl"][0] == ["Bowler A", "200", "4.2", 1, 20, 2]


def test_incremental_only_changed(tmp_path):
    rows = [_row(i) for i in range(1, 5)]
    _division(tmp_path, rows)
    f, _ = _upd(Counting(tmp_path))
    rows[2]["last_updated"] = "02/06/2026"
    _division(tmp_path, rows)
    c = Counting(tmp_path)
    f2, ch = _upd(c, f)
    assert c.details == [3] and (ch["added"], ch["updated"]) == (0, 1)
    assert len(f2["games"]) == 4


def test_removed_game_dropped(tmp_path):
    rows = [_row(i) for i in range(1, 5)]
    _division(tmp_path, rows)
    f, _ = _upd(Counting(tmp_path))
    _division(tmp_path, rows[:3])
    f2, ch = _upd(Counting(tmp_path), f)
    assert ch["removed"] == 1 and sorted(g["id"] for g in f2["games"]) == [1, 2, 3]


def test_budget_stops_and_resumes(tmp_path):
    _division(tmp_path, [_row(i) for i in range(1, 5)])
    f, ch = _upd(Counting(tmp_path), budget=2)
    assert ch["waiting"] == 2 and sum(1 for g in f["games"] if g["inn"]) == 2 and len(f["games"]) == 4
    json.loads(json.dumps(f))                           # still a valid file
    c = Counting(tmp_path)
    f2, ch2 = _upd(c, f, budget=5)
    assert len(c.details) == 2 and ch2["waiting"] == 0 and all(g["inn"] for g in f2["games"])


def test_totals_check_flags_mismatch(tmp_path):
    rows = [_row(1), _row(2)]
    _division(tmp_path, rows, {2: _md(2, runs="99")})
    f, ch = _upd(Counting(tmp_path))
    assert len(ch["checks"]) == 1 and "2" in ch["checks"][0]     # one line for game 2 (both innings off)
    assert len(f["games"]) == 2
    assert lg.check_game(next(g for g in f["games"] if g["id"] == 1)) is None


def test_names_have_no_markup(tmp_path):
    _division(tmp_path, [_row(1)], {1: _md(1, name="<b>Bad")})
    f, _ = _upd(Counting(tmp_path))
    assert f["games"][0]["inn"][0]["bat"][0][0] == "bBad 0"


def test_hessle_games_included(tmp_path):
    _division(tmp_path, [_row(1, home=("Hessle CC", "1st XI", "1001")), _row(2)])
    f, ch = _upd(Counting(tmp_path))
    assert ch["added"] == 2 and f["teams"]["1001"] == "Hessle CC – 1st XI"


def test_changed_game_waiting_is_fetched_next_time(tmp_path):
    rows = [_row(1)]
    _division(tmp_path, rows)
    f, _ = _upd(Counting(tmp_path))
    rows[0]["last_updated"] = "05/06/2026"
    _division(tmp_path, rows, {1: _md(1, extras="9")})
    f2, ch = _upd(Counting(tmp_path), f, budget=0)          # no requests left this run: the old scorecard stays for now
    assert ch["waiting"] == 1 and f2["games"][0]["inn"][0]["x"] == 5
    c = Counting(tmp_path)
    f3, _ = _upd(c, f2, budget=5)                           # next run fetches the changed scorecard
    assert c.details == [1] and f3["games"][0]["inn"][0]["x"] == 9

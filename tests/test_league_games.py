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


# ── Task 2: run it, files and the Action

XI_TEAM = {"1st": "1st XI", "2nd": "2nd XI", "3rd": "3rd XI"}


def _season(folder, season, divs, refused=(), games=3):
    """Saved answers for one season: Hessle's listing, one league scorecard per XI, and each division's results."""
    listing = []
    for n, xi in enumerate(divs):
        mid = int(season) * 10 + n
        listing.append({"id": mid, "competition_type": "League", "league_id": "77", "home_club_name": "Hessle CC",
                        "home_team_name": XI_TEAM[xi], "away_club_name": "Welton CC", "away_team_name": "1st XI"})
        _w(folder, f"match_{mid}.json", {"match_details": [{"id": mid, "competition_type": "League", "competition_id": divs[xi], "league_id": "77",
                                                             "home_club_name": "Hessle CC", "home_team_name": XI_TEAM[xi], "innings": []}]})
        if xi in refused:
            _w(folder, f"result_summary_{divs[xi]}_{season}.json", {"_status": 403}); continue
        rows = [_row(int(divs[xi]) * 100 + i, date=f"0{i + 1}/06/{season}") for i in range(games)]
        _w(folder, f"result_summary_{divs[xi]}_{season}.json", {"result_summary": rows})
        for r in rows:
            _w(folder, f"match_{r['id']}.json", _md(r["id"]))
    _w(folder, f"matches_{season}.json", {"matches": listing})


def _run(folder, out, seasons, mode="publish", cap=100):
    return lg.run(pc_api.FixtureClient(str(folder)), CFG, seasons, mode, str(out), cap, "3349")


def test_dry_run_writes_nothing(tmp_path):
    src, out = tmp_path / "pc", tmp_path / "league"; src.mkdir()
    _season(src, "2026", {"1st": "501", "2nd": "502", "3rd": "503"})
    rep = _run(src, out, ["2026"], mode="dry_run")
    assert not out.exists() or not any(out.iterdir())
    assert any("1st XI" in l and "3 added" in l for l in rep["lines"])


def test_publish_writes_files_and_index(tmp_path):
    src, out = tmp_path / "pc", tmp_path / "league"; src.mkdir()
    _season(src, "2026", {"1st": "501", "2nd": "502", "3rd": "503"}, games=4)
    _season(src, "2025", {"1st": "401", "2nd": "402", "3rd": "403"})
    _run(src, out, ["2025", "2026"])
    names = sorted(os.listdir(out))
    assert names == ["2025-1st.json", "2025-2nd.json", "2025-3rd.json", "2026-1st.json", "2026-2nd.json", "2026-3rd.json", "index.json"]
    idx = json.load(open(out / "index.json"))
    first = idx["files"][0]
    assert (first["season"], first["xi"], first["file"], first["division_id"], first["division_name"], first["games"]) == ("2026", "1st", "2026-1st.json", "501", "Premier Division", 4)
    assert [f["season"] for f in idx["files"]] == ["2026"] * 3 + ["2025"] * 3
    assert json.load(open(out / "2025-2nd.json"))["division_id"] == "402"


def test_default_seasons_fill_history(tmp_path):
    out = tmp_path / "league"; out.mkdir()
    _w(out, "2026-1st.json", {}); _w(out, "2024-1st.json", {}); _w(out, "2024-2nd.json", {}); _w(out, "2024-3rd.json", {})
    cfg = dict(CFG, league=dict(CFG["league"], first_season=2022))   # the test fixes its own start; config.json now starts in 2006
    assert lg.default_seasons(cfg, str(out), 2026) == ["2022", "2023", "2025", "2026"]
    assert lg.default_seasons(CFG, str(out), 2026)[0] == "2006"


def test_one_division_failing_doesnt_stop_others(tmp_path):
    src, out = tmp_path / "pc", tmp_path / "league"; src.mkdir()
    _season(src, "2026", {"1st": "501", "2nd": "502", "3rd": "503"}, refused=("2nd",))
    rep = _run(src, out, ["2026"])
    assert sorted(os.listdir(out)) == ["2026-1st.json", "2026-3rd.json", "index.json"]
    assert any("2nd XI" in l and "HTTP 403" in l for l in rep["lines"])
    assert rep["failed"] == 1 and rep["asked"] == 3 and lg.exit_code(rep) == 0
    everything = tmp_path / "pc2"; everything.mkdir()
    _season(everything, "2026", {"1st": "501", "2nd": "502", "3rd": "503"}, refused=("1st", "2nd", "3rd"))
    assert lg.exit_code(_run(everything, tmp_path / "l2", ["2026"])) == 1


def test_no_league_match_season(tmp_path):
    src, out = tmp_path / "pc", tmp_path / "league"; src.mkdir()
    _season(src, "2026", {"1st": "501", "2nd": "502"})                       # no 3rd XI that season
    rep = _run(src, out, ["2026"])
    assert "2026-3rd.json" not in os.listdir(out)
    assert any(l.startswith("2026 3rd XI: no league division found") for l in rep["lines"])
    assert lg.exit_code(rep) == 0


def test_workflow_commits_only_docs_league_and_uses_env_inputs():
    wf = open(os.path.join(REPO, ".github", "workflows", "update-league.yml")).read()
    adds = [l.strip() for l in wf.splitlines() if "git add" in l]
    assert adds == ["git add docs/league"]
    run_blocks, inside = [], False
    for l in wf.splitlines():
        if l.strip().startswith("run:"):
            inside = True; run_blocks.append(l); continue
        if inside and (l.startswith("      - ") or (l.strip() and not l.startswith("          "))):
            inside = False
        if inside:
            run_blocks.append(l)
    assert run_blocks and not any("${{" in l for l in run_blocks)
    assert "Update dashboard from Play-Cricket" in wf and "workflow_dispatch" in wf


def test_nothing_new_changes_no_file(tmp_path):
    src, out = tmp_path / "pc", tmp_path / "league"; src.mkdir()
    _season(src, "2026", {"1st": "501", "2nd": "502", "3rd": "503"})
    _run(src, out, ["2026"])
    idx = json.load(open(out / "index.json")); idx["updated"] = "earlier"; _w(out, "index.json", idx)
    before = {n: open(out / n).read() for n in os.listdir(out)}
    _run(src, out, ["2026"])
    assert {n: open(out / n).read() for n in os.listdir(out)} == before


# ── Final review fixes

def test_abandoned_game_is_quiet_and_season_done(tmp_path):
    src, out = tmp_path / "pc", tmp_path / "league"; src.mkdir()
    _season(src, "2024", {"1st": "401", "2nd": "402", "3rd": "403"})
    _w(src, "match_40100.json", {"match_details": [{"id": 40100, "innings": []}]})         # rained off: no scorecard ever
    _run(src, out, ["2024"])
    idx = json.load(open(out / "index.json")); idx["updated"] = "earlier"; _w(out, "index.json", idx)
    before = {n: open(out / n).read() for n in os.listdir(out)}
    c = Counting(src)
    lg.run(c, CFG, ["2024"], "publish", str(out), 100, "3349")
    assert {n: open(out / n).read() for n in os.listdir(out)} == before
    assert 40100 not in c.details
    assert "2024" not in lg.default_seasons(CFG, str(out), 2026)


def test_empty_answer_keeps_saved_games(tmp_path):
    src, out = tmp_path / "pc", tmp_path / "league"; src.mkdir()
    _season(src, "2026", {"1st": "501", "2nd": "502", "3rd": "503"})
    _run(src, out, ["2026"])
    _w(src, "result_summary_502_2026.json", {"result_summary": []})
    rep = _run(src, out, ["2026"])
    assert len(json.load(open(out / "2026-2nd.json"))["games"]) == 3
    assert any("2026 2nd XI" in l and "no games" in l for l in rep["lines"])
    fresh_src, fresh_out = tmp_path / "pc2", tmp_path / "l2"; fresh_src.mkdir()
    _season(fresh_src, "2024", {"1st": "401", "2nd": "402", "3rd": "403"})
    _w(fresh_src, "result_summary_402_2024.json", {"result_summary": []})
    _run(fresh_src, fresh_out, ["2024"])
    assert "2024-2nd.json" not in os.listdir(fresh_out)          # never an empty file that would mark the season done


def test_time_limit_stops_fetching(tmp_path):
    src, out = tmp_path / "pc", tmp_path / "league"; src.mkdir()
    _season(src, "2026", {"1st": "501", "2nd": "502", "3rd": "503"})
    c = Counting(src)
    rep = lg.run(c, CFG, ["2026"], "publish", str(out), 100, "3349", time_limit=0)
    assert not [d for d in c.details if d > 50000]                          # no other-club scorecard fetched
    assert all(not g["inn"] for g in json.load(open(out / "2026-1st.json"))["games"])
    assert any("time limit" in l for l in rep["lines"])


def test_current_season_first(tmp_path):
    src, out = tmp_path / "pc", tmp_path / "league"; src.mkdir()
    _season(src, "2025", {"1st": "401", "2nd": "402", "3rd": "403"})
    _season(src, "2026", {"1st": "501", "2nd": "502", "3rd": "503"})
    _run(src, out, ["2025", "2026"], cap=9)
    assert all(g["inn"] for xi in ("1st", "2nd", "3rd") for g in json.load(open(out / f"2026-{xi}.json"))["games"])


def test_t20_league_game_not_used_for_division(tmp_path):
    folder = tmp_path
    listing = [{"id": 1, "competition_type": "League", "league_id": "77", "home_club_name": "Hessle CC", "home_team_name": "1st XI",
                "away_club_name": "Welton CC", "away_team_name": "1st XI", "competition_name": "T20 League"},
               {"id": 2, "competition_type": "League", "league_id": "77", "home_club_name": "Hessle CC", "home_team_name": "1st XI",
                "away_club_name": "Welton CC", "away_team_name": "1st XI", "competition_name": "Premier Division"}]
    _w(folder, "matches_2026.json", {"matches": listing})
    _w(folder, "match_1.json", {"match_details": [{"id": 1, "competition_type": "League", "competition_id": "999", "competition_name": "T20 League"}]})
    _w(folder, "match_2.json", {"match_details": [{"id": 2, "competition_type": "League", "competition_id": "501", "competition_name": "Premier Division"}]})
    assert lg.find_divisions(pc_api.FixtureClient(str(folder)), CFG, "2026", "3349")["1st"]["division_id"] == "501"

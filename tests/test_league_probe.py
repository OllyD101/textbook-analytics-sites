"""League access probe: can Hessle's Play-Cricket key read the league's division games, and what do they hold?"""
import json
import os
import subprocess
import sys
import urllib.error

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(REPO, "pipeline"))
import league_probe  # noqa: E402
import pc_api  # noqa: E402

CFG = json.load(open(os.path.join(REPO, "pipeline", "config.json")))
LEAGUE, DIV = {"1st": "901", "2nd": "902", "3rd": "903"}, {"1st": "7001", "2nd": "7002", "3rd": "7003"}
TEAM = {"1st": "1st XI", "2nd": "2nd XI", "3rd": "3rd XI"}


def _listing(mid, xi, comp="League", league_id="77"):
    return {"id": mid, "match_date": "01/06/2026", "competition_type": comp, "league_id": league_id,
            "home_club_name": "Hessle CC", "home_team_name": TEAM[xi], "away_club_name": "Welton CC", "away_team_name": "1st XI"}


def _detail(mid, xi, comp="League", league_id="77", div=None, hessle=True, batters=11, balls_on=9, bowlers=6):
    bat = [{"batsman_name": f"P{i}", "batsman_id": str(i), "runs": "5", "balls": str(10 if i < balls_on else 0)} for i in range(batters)]
    bowl = [{"bowler_name": f"B{i}", "bowler_id": str(i), "overs": "4", "runs": "20", "wickets": "1"} for i in range(bowlers)]
    home = ("Hessle CC", TEAM[xi]) if hessle else ("Cottingham CC", "1st XI")
    return {"match_details": [{"id": mid, "competition_type": comp, "competition_id": div or DIV[xi], "league_id": league_id,
                               "home_club_name": home[0], "home_team_name": home[1], "away_club_name": "Welton CC", "away_team_name": "1st XI",
                               "innings": [{"bat": bat, "bowl": bowl}, {"bat": bat[:6], "bowl": bowl[:5]}]}]}


def _summary_row(mid, hessle):
    return {"id": mid, "home_club_name": "Hessle CC" if hessle else "Cottingham CC", "home_team_name": "1st XI",
            "away_club_name": "Welton CC", "away_team_name": "1st XI"}


def _write(folder, name, obj):
    json.dump(obj, open(os.path.join(folder, name), "w"))


def _world(tmp, friendly_first=False, refused=None, only_hessle=False, listing_league=True, detail_league=True):
    """Saved Play-Cricket answers for season 2026: Hessle's listing, scorecards and each division's results."""
    tmp = str(tmp); rows = []; mid = 1000
    for xi in ("1st", "2nd", "3rd"):
        if friendly_first:
            mid += 1; rows.append(_listing(mid, xi, comp="Friendly")); _write(tmp, f"match_{mid}.json", _detail(mid, xi, comp="Friendly"))
        mid += 1
        rows.append(_listing(mid, xi, league_id="77" if listing_league else ""))
        _write(tmp, f"match_{mid}.json", _detail(mid, xi, league_id="77" if detail_league else ""))
        if refused == xi:
            _write(tmp, f"result_summary_{DIV[xi]}_2026.json", {"_status": 403})
            continue
        res = [_summary_row(5000 + i, hessle=(i == 0 or only_hessle)) for i in range(12)]
        _write(tmp, f"result_summary_{DIV[xi]}_2026.json", {"result_summary": res})
        for r in res:
            if not r["home_club_name"].startswith("Hessle"):
                _write(tmp, f"match_{r['id']}.json", _detail(r["id"], xi, hessle=False))
    _write(tmp, "matches_2026.json", {"matches": rows})
    return pc_api.FixtureClient(tmp)


def test_probe_reads_a_division(tmp_path):
    r = league_probe.probe(_world(tmp_path), CFG, "2026")
    x = r["xis"]["1st"]
    assert (x["league_id"], x["division_id"], x["results"], x["error"]) == ("77", DIV["1st"], 12, None)
    assert x["sample"] == {"match_id": 5001, "innings": 2, "batters": 17, "balls_share": round(15 / 17, 2), "bowlers": 11}
    lines = league_probe.report_lines(r)
    assert any(l.startswith("1st XI: division 7001 — 12 results") for l in lines)
    assert lines[-1] == "Answer: the key CAN read league games"


def test_refused(tmp_path):
    r = league_probe.probe(_world(tmp_path, refused="1st"), CFG, "2026")
    assert "HTTP 403" in r["xis"]["1st"]["error"] and r["xis"]["1st"]["results"] is None
    lines = league_probe.report_lines(r)
    assert any("1st XI: league site refused (HTTP 403)" == l for l in lines)


def test_refused_everywhere_says_cannot(tmp_path):
    folder = str(tmp_path); _world(tmp_path)
    for xi in DIV:
        _write(folder, f"result_summary_{DIV[xi]}_2026.json", {"_status": 403})
    r = league_probe.probe(pc_api.FixtureClient(folder), CFG, "2026")
    assert league_probe.report_lines(r)[-1] == "Answer: the key CANNOT read league games"


def test_skips_friendlies(tmp_path):
    r = league_probe.probe(_world(tmp_path, friendly_first=True), CFG, "2026")
    assert r["xis"]["2nd"]["division_id"] == DIV["2nd"]


def test_league_id_from_scorecard(tmp_path):
    r = league_probe.probe(_world(tmp_path, listing_league=False), CFG, "2026")
    assert r["xis"]["3rd"]["league_id"] == "77"
    other = tmp_path / "b"; other.mkdir()
    r2 = league_probe.probe(_world(other, listing_league=False, detail_league=False), CFG, "2026")
    assert r2["xis"]["3rd"]["note"] == "no league id" and r2["xis"]["3rd"]["results"] is None


def test_only_hessle_games(tmp_path):
    r = league_probe.probe(_world(tmp_path, only_hessle=True), CFG, "2026")
    x = r["xis"]["1st"]
    assert x["note"] == "no other club's game to open" and x["error"] is None and x["sample"] is None
    assert league_probe.report_lines(r)[-1] == "Answer: the key CAN read league games"


def test_no_token_exits_1():
    env = {k: v for k, v in os.environ.items() if k != "PLAY_CRICKET_API_TOKEN"}
    p = subprocess.run([sys.executable, os.path.join(REPO, "pipeline", "league_probe.py"), "--season", "2026"], capture_output=True, text=True, env=env)
    assert p.returncode == 1
    assert (p.stdout + p.stderr).strip().splitlines()[-1] == "PLAY_CRICKET_API_TOKEN is not set"


def test_http_status_in_error_never_url(monkeypatch):
    def boom(req, timeout=60):
        raise urllib.error.HTTPError(req.full_url, 403, "Forbidden", {}, None)
    monkeypatch.setattr(pc_api.urllib.request, "urlopen", boom)
    monkeypatch.setattr(pc_api.time, "sleep", lambda s: None)
    c = pc_api.PlayCricketClient("SECRETKEY", pause_seconds=0)
    try:
        c.result_summary("77", "2026", "7001")
        assert False, "should raise"
    except pc_api.PlayCricketError as e:
        assert "HTTP 403" in str(e) and "api_token" not in str(e) and "SECRETKEY" not in str(e)


# ── Final review fixes

class _Flaky(pc_api.FixtureClient):
    """Saved answers, except the scorecards and divisions named here fail as Play-Cricket would."""
    def __init__(self, folder, fail_detail=(), fail_summary=None):
        super().__init__(folder); self.fail_detail, self.fail_summary = set(fail_detail), fail_summary

    def match_detail(self, match_id):
        if match_id in self.fail_detail:
            raise pc_api.PlayCricketError("match_detail.json refused (HTTP 404)" if match_id < 5000 else "match_detail.json refused (HTTP 403)")
        return super().match_detail(match_id)

    def result_summary(self, site_id, season, division_id):
        if self.fail_summary:
            raise pc_api.PlayCricketError(self.fail_summary)
        return super().result_summary(site_id, season, division_id)


def test_hessle_scorecard_error_is_not_a_league_refusal(tmp_path):
    _world(tmp_path, listing_league=False, detail_league=False)
    rows = json.load(open(tmp_path / "matches_2026.json"))["matches"]
    r = league_probe.probe(_Flaky(str(tmp_path), fail_detail={rows[0]["id"]}), CFG, "2026")
    lines = league_probe.report_lines(r)
    assert not any("refused" in l and l.startswith("1st XI: league site") for l in lines)
    assert "CANNOT" not in lines[-1]


def test_outage_is_not_cannot(tmp_path):
    _world(tmp_path)
    r = league_probe.probe(_Flaky(str(tmp_path), fail_summary="result_summary.json failed after 3 attempts: URLError"), CFG, "2026")
    lines = league_probe.report_lines(r)
    assert any(l.startswith("1st XI: couldn't reach the league site") for l in lines)
    assert "CANNOT" not in lines[-1] and "CAN read" not in lines[-1]


def test_zero_results_is_not_can(tmp_path):
    folder = str(tmp_path); _world(tmp_path)
    for xi in DIV:
        _write(folder, f"result_summary_{DIV[xi]}_2026.json", {"result_summary": []})
    lines = league_probe.report_lines(league_probe.probe(pc_api.FixtureClient(folder), CFG, "2026"))
    assert any("returned no results" in l for l in lines)
    assert "CAN read" not in lines[-1] and "UNCLEAR" in lines[-1]


def test_scorecards_refused_is_partly(tmp_path):
    _world(tmp_path)
    others = {5000 + i for i in range(1, 12)}
    lines = league_probe.report_lines(league_probe.probe(_Flaky(str(tmp_path), fail_detail=others), CFG, "2026"))
    assert lines[-1].startswith("Answer: PARTLY")


def test_429_is_retried(monkeypatch):
    calls = []
    class R:
        def __enter__(self): return self
        def __exit__(self, *a): return False
        def read(self): return b'{"result_summary": [{"id": 1}]}'
    def flaky(req, timeout=60):
        calls.append(1)
        if len(calls) == 1:
            raise urllib.error.HTTPError(req.full_url, 429, "Too Many Requests", {}, None)
        return R()
    monkeypatch.setattr(pc_api.urllib.request, "urlopen", flaky)
    monkeypatch.setattr(pc_api.time, "sleep", lambda s: None)
    assert pc_api.PlayCricketClient("K", pause_seconds=0).result_summary("77", "2026", "7001") == [{"id": 1}]
    assert len(calls) == 2


def test_season_input_never_pasted_into_the_command():
    wf = open(os.path.join(REPO, ".github", "workflows", "league-probe.yml")).read()
    run_lines = [l for l in wf.splitlines() if "league_probe.py" in l]
    assert run_lines and all("${{" not in l for l in run_lines)
    assert "SEASON: ${{ inputs.season }}" in wf

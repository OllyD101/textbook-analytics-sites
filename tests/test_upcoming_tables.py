"""Next season's league tables, brought in before any game is played (competitions + competition_teams + league_table)."""
import json
import os
import sys

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(REPO, "pipeline"))
import run  # noqa: E402
import pc_api  # noqa: E402

CFG = json.load(open(os.path.join(REPO, "pipeline", "config.json")))


def _w(folder, name, obj):
    json.dump(obj, open(os.path.join(str(folder), name), "w"))


def _table(div, hessle_team="1st XI"):
    return {"league_table": [{"id": div, "name": f"Division {div}", "headings": {"column_1": "Team", "column_2": "P", "column_3": "W", "column_4": "L", "column_5": "PTS"},
            "values": [{"position": "1", "column_1": "Cottingham CC - 1st XI", "column_2": "0", "column_3": "0", "column_4": "0", "column_5": "0"},
                       {"position": "2", "column_1": f"Hessle CC - {hessle_team}", "column_2": "0", "column_3": "0", "column_4": "0", "column_5": "0"}]}]}


class Counting(pc_api.FixtureClient):
    def __init__(self, folder):
        super().__init__(str(folder)); self.calls = []

    def competitions(self, league_id, season):
        self.calls.append(("competitions", league_id, season)); return super().competitions(league_id, season)

    def competition_teams(self, division_id):
        self.calls.append(("teams", division_id)); return super().competition_teams(division_id)

    def league_table(self, division_id):
        self.calls.append(("table", division_id)); return super().league_table(division_id)


def _setup(tmp_path):
    fx = tmp_path / "fx"; fx.mkdir()
    lg_dir = tmp_path / "league"; lg_dir.mkdir()
    _w(lg_dir, "index.json", {"files": [{"season": "2026", "xi": "1st", "file": "2026-1st.json"}]})
    _w(lg_dir, "2026-1st.json", {"season": "2026", "xi": "1st", "league_id": "8240", "games": []})
    _w(fx, "competitions_8240_2027.json", {"competitions": [{"id": 501, "name": "Division 1"}, {"id": 502, "name": "Division 2"}, {"id": 503, "name": "Division 3"}]})
    _w(fx, "competition_teams_501.json", {"competition_teams": [{"club_name": "Cottingham CC", "team_name": "1st XI"}, {"club_name": "Hessle CC", "team_name": "1st XI"}]})
    _w(fx, "competition_teams_502.json", {"competition_teams": [{"club_name": "Welton CC", "team_name": "2nd XI"}]})
    _w(fx, "competition_teams_503.json", {"competition_teams": [{"club_name": "Hessle CC", "team_name": "2nd XI"}]})
    _w(fx, "league_501.json", _table(501))
    _w(fx, "league_503.json", _table(503, "2nd XI"))
    data = {"matches": [{"Date": "2026-09-12", "Team": "1st"}]}
    return fx, lg_dir, data


def test_next_season_tables_saved_in_history(tmp_path):
    fx, lg_dir, data = _setup(tmp_path)
    league, report, mem = {"tables": {}, "history": {}}, {"league_history": [], "warnings": []}, {}
    run.upcoming_tables(Counting(fx), CFG, league, report, data, "2026-12-21", str(lg_dir), mem)
    assert set(league["history"]["2027"]) == {"1st", "2nd"}
    assert league["history"]["2027"]["1st"]["rows"][1]["isHessle"] and league["history"]["2027"]["1st"]["rows"][1]["P"] == 0
    assert mem["divisions"]["2027"] == {"1st": "501", "2nd": "503"} and "upcoming_divisions" not in league
    assert any("2027 1st XI" in s for s in report["league_history"])
    assert "2026" not in league["history"]          # the current season is left to the normal update


def test_known_divisions_fetch_only_tables(tmp_path):
    fx, lg_dir, data = _setup(tmp_path)
    league, report, mem = {"tables": {}, "history": {}}, {"league_history": [], "warnings": []}, {}
    run.upcoming_tables(Counting(fx), CFG, league, report, data, "2026-12-21", str(lg_dir), mem)
    c = Counting(fx)
    run.upcoming_tables(c, CFG, league, report, data, "2026-12-22", str(lg_dir), mem)   # the 3rd XI is still missing, but it was looked for this week
    assert [x[0] for x in c.calls] == ["table", "table"]


def test_missing_xi_looked_for_again_after_a_week(tmp_path):
    fx, lg_dir, data = _setup(tmp_path)
    league, report, mem = {"tables": {}, "history": {}}, {"league_history": [], "warnings": []}, {}
    run.upcoming_tables(Counting(fx), CFG, league, report, data, "2026-12-21", str(lg_dir), mem)
    c = Counting(fx)
    run.upcoming_tables(c, CFG, league, report, data, "2026-12-29", str(lg_dir), mem)
    assert ("competitions", "8240", "2027") in c.calls


def test_nothing_published_yet_is_a_note_not_an_error(tmp_path):
    fx, lg_dir, data = _setup(tmp_path)
    os.remove(os.path.join(str(fx), "competitions_8240_2027.json"))
    league, report, mem = {"tables": {}, "history": {}}, {"league_history": [], "warnings": []}, {}
    run.upcoming_tables(Counting(fx), CFG, league, report, data, "2026-12-21", str(lg_dir), mem)
    assert "2027" not in league["history"] and any("2027" in s for s in report["league_history"])


def test_in_january_this_year_is_upcoming_too(tmp_path):
    fx, lg_dir, data = _setup(tmp_path)
    league, report, mem = {"tables": {}, "history": {}}, {"league_history": [], "warnings": []}, {}
    run.upcoming_tables(Counting(fx), CFG, league, report, data, "2027-01-10", str(lg_dir), mem)
    assert "2027" in league["history"]


def test_reports_whether_tables_changed(tmp_path):
    """The run writes league.json only when a table changed (review: off-season runs never saved them)."""
    fx, lg_dir, data = _setup(tmp_path)
    league, report, mem = {"tables": {}, "history": {}}, {"league_history": [], "warnings": []}, {}
    assert run.upcoming_tables(Counting(fx), CFG, league, report, data, "2026-12-21", str(lg_dir), mem) is True
    assert run.upcoming_tables(Counting(fx), CFG, league, report, data, "2026-12-22", str(lg_dir), mem) is False


def test_bad_answer_is_a_warning_not_a_crash(tmp_path):
    fx, lg_dir, data = _setup(tmp_path)
    _w(fx, "competitions_8240_2027.json", {"competitions": ["not a division"]})
    league, report, mem = {"tables": {}, "history": {}}, {"league_history": [], "warnings": []}, {}
    run.upcoming_tables(Counting(fx), CFG, league, report, data, "2026-12-21", str(lg_dir), mem)
    assert report["warnings"] and "2027" not in league["history"]


def test_preseason_entry_does_not_block_the_final_table():
    """An XI that never played its season keeps an all-zero entry; league_history must still fetch the real one."""
    zero = {"rows": [{"P": 0, "isHessle": True}]}
    assert run._preseason(zero) and not run._preseason({"rows": [{"P": 3, "isHessle": True}]})


def test_table_rows_keep_which_xi_each_team_is():
    """Olly: Beverley's 3rd XI went up and their 4th XI came into our division. A row has to say which XI it is."""
    lt = {"headings": {"column_1": "Team", "column_2": "P", "column_3": "W", "column_4": "L", "column_5": "PTS"},
          "values": [{"position": "1", "team_id": "77", "column_1": "Beverley Town CC - 4th XI", "column_2": "0", "column_3": "0", "column_4": "0", "column_5": "0"},
                     {"position": "2", "column_1": "Cottingham CC - Sunday XI", "column_2": "0", "column_3": "0", "column_4": "0", "column_5": "0"},
                     {"position": "3", "column_1": "Hessle CC - 2nd XI", "column_2": "0", "column_3": "0", "column_4": "0", "column_5": "0"},
                     {"position": "4", "column_1": "Welton CC", "column_2": "0", "column_3": "0", "column_4": "0", "column_5": "0"}]}
    rows = run.parse_league(lt, "2nd")["rows"]
    assert [(r["team"], r["xi"]) for r in rows] == [("Beverley Town CC", "4th XI"), ("Cottingham CC", "Sunday XI"), ("Hessle CC 2nd XI", "2nd XI"), ("Welton CC", "")]
    assert rows[0]["tid"] == "77" and "tid" not in rows[1]


def test_next_season_tables_carry_the_division_name(tmp_path):
    """Olly: the preview said '1st XI · the 1st XI division'. The league's own division name comes with the division list."""
    fx, lg_dir, data = _setup(tmp_path)
    league, report, mem = {"tables": {}, "history": {}}, {"league_history": [], "warnings": []}, {}
    run.upcoming_tables(Counting(fx), CFG, league, report, data, "2026-12-21", str(lg_dir), mem)
    assert league["history"]["2027"]["1st"]["division_name"] == "Division 1"
    assert league["history"]["2027"]["2nd"]["division_name"] == "Division 3"


def test_divisions_found_before_names_were_kept_get_them_once(tmp_path):
    fx, lg_dir, data = _setup(tmp_path)
    league, report = {"tables": {}, "history": {}}, {"league_history": [], "warnings": []}
    mem = {"divisions": {"2027": {"1st": "501", "2nd": "503"}}, "checked": {"2027": "2026-12-21"}}   # saved by the earlier version
    c = Counting(fx)
    run.upcoming_tables(c, CFG, league, report, data, "2026-12-22", str(lg_dir), mem)
    assert league["history"]["2027"]["1st"]["division_name"] == "Division 1"
    assert [x[0] for x in c.calls].count("competitions") == 1
    c2 = Counting(fx)
    run.upcoming_tables(c2, CFG, league, report, data, "2026-12-23", str(lg_dir), mem)
    assert [x[0] for x in c2.calls] == ["table", "table"]


def test_tables_without_a_name_take_it_from_the_league_files(tmp_path):
    lg_dir = tmp_path / "league"; lg_dir.mkdir()
    _w(lg_dir, "index.json", {"files": [{"season": "2026", "xi": "1st", "file": "2026-1st.json", "division_name": "Division 1 Holderness"},
                                        {"season": "2026", "xi": "3rd", "file": "2026-3rd.json", "division_name": "Sunday Humber Division 2"}]})
    league = {"tables": {"1st": {"division_name": None, "rows": []}, "3rd": {"division_name": None, "rows": []}},
              "history": {"2026": {"1st": {"division_name": None, "rows": []}}, "2027": {"1st": {"division_name": "Division 1", "rows": []}}}}
    assert run.fill_division_names(league, str(lg_dir), "2026") is True
    assert league["tables"]["1st"]["division_name"] == "Division 1 Holderness" and league["tables"]["3rd"]["division_name"] == "Sunday Humber Division 2"
    assert league["history"]["2026"]["1st"]["division_name"] == "Division 1 Holderness"
    assert league["history"]["2027"]["1st"]["division_name"] == "Division 1"            # a name it already has stays
    assert run.fill_division_names(league, str(lg_dir), "2026") is False

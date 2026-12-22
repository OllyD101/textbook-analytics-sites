"""pipeline/health.py: the daily check that says when something has quietly stopped.

    python3 -m pytest tests/test_health_check.py -q
"""
import os
import sys
from datetime import date

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "pipeline"))
import health  # noqa: E402

FIX = [{"date": date(2027, 5, 1), "xi": "1st", "opponent": "Welton CC"},
       {"date": date(2027, 5, 2), "xi": "3rd", "opponent": "Swanland CC"},
       {"date": date(2027, 5, 8), "xi": "1st", "opponent": "Kirkella CC"}]


def test_a_game_with_no_result_after_three_days_is_flagged():
    matches = [{"Date": "2027-05-01", "Team": "1st"}]
    got = health.missing_results(FIX, matches, date(2027, 5, 6))
    assert got == ["No result on the site for the 3rd XI game on 2 May 2027 (v Swanland CC)."]
    assert health.missing_results(FIX, matches, date(2027, 5, 4)) == []      # too soon to worry


def test_a_match_day_with_no_live_scores_is_flagged():
    assert health.missing_live(FIX, [], date(2027, 5, 2)) == ["No live scores were saved on 1 May 2027, a match day."]
    assert health.missing_live(FIX, [{"updated_at": "2027-05-01T14:05:00+00:00"}], date(2027, 5, 2)) == []
    assert health.missing_live(FIX, [], date(2027, 5, 4)) == []             # yesterday wasn't a match day


def test_quiet_months_need_a_keep_alive():
    assert health.needs_keep_alive(date(2027, 1, 1), date(2027, 2, 25)) is True    # GitHub switches schedules off at 60 days
    assert health.needs_keep_alive(date(2027, 1, 1), date(2027, 1, 20)) is False


def test_a_rained_off_game_is_not_missing_and_league_scores_do_not_hide_ours():
    assert health.missing_results(FIX, [], date(2027, 5, 5), abandoned=[{"Date": "2027-05-01", "Team": "1st"}, {"Date": "2027-05-02", "Team": "3rd"}]) == []
    league = [{"game_key": "L|123", "updated_at": "2027-05-01T14:05:00+00:00"}]
    assert health.missing_live(FIX, league, date(2027, 5, 2)) == ["No live scores were saved on 1 May 2027, a match day."]


def test_a_crash_is_reported_not_taken_for_all_clear(monkeypatch, tmp_path, capsys):
    monkeypatch.setattr(health, "ROOT", str(tmp_path))
    def boom():
        raise ValueError("bad file")
    monkeypatch.setattr(health, "check", boom)
    health.main()
    assert "couldn't finish" in (tmp_path / "health.txt").read_text() and "bad file" in (tmp_path / "health.txt").read_text()


def test_the_issue_is_only_closed_when_the_check_ran():
    wf = open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".github", "workflows", "health-check.yml")).read()
    assert "set -o pipefail" in wf and '[ -f health.txt ] && [ -n "$open" ]' in wf

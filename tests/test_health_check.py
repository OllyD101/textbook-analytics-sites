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

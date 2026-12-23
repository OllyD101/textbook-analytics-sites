"""pipeline/health.py: the daily check that says when something has quietly stopped.

    python3 -m pytest tests/test_health_check.py -q
"""
import os
import re
import subprocess
import sys
from datetime import date, datetime, timezone
from pathlib import Path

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


NOON = datetime(2027, 5, 1, 12, 38, tzinfo=timezone.utc)


def _row(at, key="600001"):
    return {"game_key": key, "updated_at": at}


def test_live_scores_that_stop_are_flagged_the_same_day():
    assert health.live_stopped(FIX, [_row("2027-05-01T12:29:00+00:00")], NOON) == []                       # nine minutes ago
    assert health.live_stopped(FIX, [_row("2027-05-01T11:55:00+00:00")], NOON) == []                       # GitHub can run 20 to 30 minutes late
    late = health.live_stopped(FIX, [_row("2027-05-01T11:09:00+00:00")], NOON)
    assert len(late) == 1 and "haven't updated since 12:09" in late[0]                                     # UK time, for a person to read
    none = health.live_stopped(FIX, [_row("2027-05-01T12:29:00+00:00", "L|9")], NOON)                      # another club's game doesn't count
    assert len(none) == 1 and "No live scores have been saved today" in none[0]
    assert health.live_stopped(FIX, [], datetime(2027, 5, 4, 12, 38, tzinfo=timezone.utc)) == []           # no game today


def test_the_live_check_says_so_when_it_cannot_read_the_scores(monkeypatch):
    def down(*a):
        raise OSError("paused")
    monkeypatch.setattr(health, "_supabase", down)
    got = health.check_live(NOON, FIX)
    assert len(got) == 1 and "Couldn't read live scores" in got[0]
    assert health.check_live(datetime(2027, 5, 4, 12, 38, tzinfo=timezone.utc), FIX) == []                 # nothing to read on a day off


WF = Path(__file__).resolve().parents[1] / ".github" / "workflows"


def test_no_scheduled_job_starts_when_githubs_queue_is_busiest():
    for f in WF.glob("*.yml"):
        for minute in re.findall(r'- cron: "(\S+) ', f.read_text(encoding="utf-8")):
            first = re.match(r"\d+", minute)
            assert first and int(first[0]) not in (0, 30), (f.name, minute)      # "*/5" starts on the hour too


def test_steps_that_ask_which_schedule_ran_name_a_real_one():
    seen = 0
    for f in WF.glob("*.yml"):
        t = f.read_text(encoding="utf-8"); crons = re.findall(r'- cron: "([^"]+)"', t)
        for want in re.findall(r"""(?:github\.event\.schedule \}\}"|SCHEDULE") = "([^"]+)\"""", t) + re.findall(r"github\.event\.schedule == '([^']+)'", t):
            seen += 1
            assert want in crons, (f.name, want)
    assert seen >= 4


def test_live_scores_report_failure_without_stopping_the_other_steps():
    t = (WF / "watch-live.yml").read_text(encoding="utf-8")
    step = t.split("- name: Live scores from Play-Cricket")[1].split("- name:")[0]
    assert "continue-on-error: true" in step


def test_a_live_check_that_cannot_reach_play_cricket_fails_its_step():
    env = {k: v for k, v in os.environ.items() if k not in ("PLAY_CRICKET_API_TOKEN", "SUPABASE_URL", "SUPABASE_SERVICE_KEY")}
    r = subprocess.run([sys.executable, "pipeline/livescore.py", "--dry"], cwd=WF.parents[1], env=env, capture_output=True, text=True)
    assert r.returncode == 1 and "couldn't reach Play-Cricket" in r.stdout


def test_a_season_with_no_fixtures_is_said_out_loud():
    assert len(health.missing_fixtures(FIX, date(2028, 4, 2))) == 1 and "2028" in health.missing_fixtures([], date(2028, 9, 30))[0]
    assert health.missing_fixtures(FIX, date(2027, 6, 1)) == [] and health.missing_fixtures([], date(2028, 2, 1)) == []


def test_alerts_waiting_to_go_are_mentioned(tmp_path):
    f = tmp_path / "unsent_results.json"
    assert health.waiting_alerts(str(f)) == []
    f.write_text('[{"team": "1st"}]')
    assert health.waiting_alerts(str(f))[0].startswith("1 result alert reached nobody")

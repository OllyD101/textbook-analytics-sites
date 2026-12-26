"""Match days: one job stays on and looks at the scores about once a minute (pipeline/live_loop.py).

    python3 -m pytest tests/test_live_loop.py -q
"""
import json
import pathlib
import subprocess
import sys
from datetime import date, datetime, timedelta, timezone

import yaml

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "pipeline"))
import live_loop as ll  # noqa: E402
import livescore  # noqa: E402
from pc_api import FixtureClient, PlayCricketError  # noqa: E402

CFG = json.loads((ROOT / "pipeline" / "config.json").read_text())
DAY = date(2027, 4, 24)


def utc(h, m=0):
    return datetime(2027, 4, 24, h, m, tzinfo=timezone.utc)


class Day:
    """A pretend match day: a clock that only moves when the job waits, and Play-Cricket as script(time) says it is."""

    def __init__(self, start, script, games=1, fail=None):
        self.t, self.script, self.games, self.fail = start, script, games, fail
        self.checks, self.lists, self.rest = [], [], []

    def matches(self, site, season):
        self.lists.append(self.t)
        if self.fail and self.fail(self.t):
            raise PlayCricketError("matches.json refused (HTTP 403)")
        return [{"id": k, "match_date": "24/04/2027", "home_club_name": "Hessle CC", "home_team_name": f"{x} XI", "home_team_id": str(k)}
                for k, x in enumerate(("1st", "2nd", "3rd")[:self.games])]

    def check(self, client, cfg, day, games, names):
        if self.fail and self.fail(self.t):
            raise PlayCricketError("match_detail.json refused (HTTP 403)")
        self.checks.append(self.t)
        self.t += timedelta(seconds=4)            # reading the scorecards takes a few seconds
        return [{"status": self.script(self.t), "time": "13:00"} for _ in games], 0

    def others(self):
        self.rest.append(self.t)
        self.t += timedelta(seconds=30)

    def run(self):
        def sleep(s):
            self.t += timedelta(seconds=s)
        return ll.loop(self, CFG, "1", DAY, None, others=self.others, now=lambda: self.t, sleep=sleep, check=self.check)


def gaps(ts):
    return [(b - a).total_seconds() for a, b in zip(ts, ts[1:])]


def test_once_a_minute_during_play_and_the_rest_every_five():
    d = Day(utc(12, 30), lambda t: "live")
    assert d.run() == 0
    assert set(gaps(d.checks)) == {60}                                   # the other checks don't hold ours up
    assert all(300 <= g <= 360 for g in gaps(d.rest)) and all(300 <= g <= 360 for g in gaps(d.lists))
    assert timedelta(minutes=145) < d.t - utc(12, 30) <= timedelta(minutes=151)      # then the next job takes over


def test_slowly_until_ten_minutes_before_the_start_and_stops_when_our_games_are_over():
    d = Day(utc(10, 4), lambda t: "not started" if t < utc(12, 5) else "live" if t < utc(12, 20) else "result")   # 1pm UK is 12:00 UTC
    assert d.run() == 0
    early = [t for t in d.checks if t < utc(11, 45)]
    assert set(gaps(early)) == {300} and set(gaps([t for t in d.checks if t >= utc(11, 50)])) == {60}
    assert utc(12, 20) <= d.t < utc(12, 23)


def test_no_game_of_ours_is_one_round_only():
    d = Day(utc(13), lambda t: "live", games=0)
    assert d.run() == 0 and len(d.lists) == 1 and len(d.rest) == 1       # the stream and the other clubs' games still get their look


def test_stops_for_the_night():
    d = Day(utc(19, 40), lambda t: "live")
    assert d.run() == 0 and utc(19, 58) <= d.checks[-1] < utc(20)


def test_backs_off_when_play_cricket_refuses_and_carries_on_after():
    bad = lambda t: utc(13, 10) <= t < utc(13, 20)
    d = Day(utc(13), lambda t: "live", fail=bad)
    assert d.run() == 0
    after = [t for t in d.checks if t >= utc(13, 20)]
    assert after[0] < utc(13, 26) and set(gaps(after)) == {60}
    d = Day(utc(13), lambda t: "live", fail=lambda t: True)
    assert d.run() == 1 and d.t - utc(13) > timedelta(minutes=30)        # never works: a failed run, but not a flood of requests
    assert len(d.lists) == ll.GIVE_UP and len(d.rest) > 3                # and the stream is still looked at


def test_a_bug_in_one_check_does_not_end_the_day():
    d = Day(utc(13), lambda t: "live")
    real, n = d.check, []
    def check(*a):
        n.append(1)
        if len(n) == 3:
            raise KeyError("x")
        return real(*a)
    d.check = check
    assert d.run() == 0 and len(d.checks) > 100


def test_which_starts_are_needed():
    run = lambda i, mins, status="in_progress": {"id": i, "status": status, "created_at": (utc(14) - timedelta(minutes=mins)).isoformat().replace("+00:00", "Z")}
    assert ll.gate([], 9, utc(14)) and ll.gate([run(9, 0), run(1, 200, "completed")], 9, utc(14))
    assert not ll.gate([run(9, 0), run(1, 5)], 9, utc(14))               # a job is on
    assert ll.gate([run(9, 0), run(1, 135)], 9, utc(14))                 # nearly done: wait in line
    assert not ll.gate([run(9, 0), run(1, 140), run(2, 5, "pending")], 9, utc(14))    # someone is already waiting


def test_not_knowing_what_is_running_starts_anyway():
    r = subprocess.run([sys.executable, "pipeline/live_loop.py", "--gate"], cwd=ROOT, env={"PATH": "/nowhere"}, capture_output=True, text=True)
    assert r.stdout.strip() == "go=yes"


def test_the_workflow_never_runs_two_at_once_and_outlasts_the_loop():
    w = yaml.safe_load((ROOT / ".github" / "workflows" / "watch-live.yml").read_text())
    live = w["jobs"]["live"]
    assert live["concurrency"] == {"group": "watch-live", "cancel-in-progress": False}
    assert ll.RUN_MIN + 10 < live["timeout-minutes"] < 360 and "concurrency" not in w and w["permissions"]["actions"] == "read"


def test_one_real_check_on_saved_scorecards(capsys):
    day = date(2026, 4, 25)
    c = FixtureClient(str(ROOT / "tests" / "fixtures"))
    games = livescore.todays_games(c, "1", day, CFG)
    rows, code = livescore.check(c, CFG, day, games, None, dry=True)
    assert len(games) == len(rows) == 2 and code == 0 and {r["team"] for r in rows} == {"1st", "2nd"}


def test_the_stream_status_is_saved_and_a_failed_push_goes_next_time(tmp_path, monkeypatch):
    git = lambda where, *a: subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@example.com", *a], cwd=where, capture_output=True, text=True, check=True).stdout
    git(tmp_path, "init", "-q", "--bare", "-b", "main", "origin.git")
    git(tmp_path, "clone", "-q", "origin.git", "site")
    site, far = tmp_path / "site", tmp_path / "origin.git"
    for k, v in (("user.name", "t"), ("user.email", "t@example.com")):
        git(site, "config", k, v)
    git(site, "checkout", "-q", "-B", "main")
    (site / "docs").mkdir()
    (site / "docs" / "live.json").write_text('{"live": false}')
    git(site, "add", "."); git(site, "commit", "-qm", "start"); git(site, "push", "-qu", "origin", "main")
    monkeypatch.setattr(ll, "ROOT", str(site))
    monkeypatch.setenv("PUSH_TRIES", "1"); monkeypatch.setenv("PUSH_WAIT", "0")
    ll.save_site()
    assert git(far, "rev-list", "--count", "main").strip() == "1"                 # nothing changed: nothing saved
    (site / "docs" / "live.json").write_text('{"live": true}')
    far.rename(tmp_path / "gone")
    ll.save_site()                                                                # GitHub is out of reach
    (tmp_path / "gone").rename(far)
    ll.save_site()
    assert git(far, "rev-list", "--count", "main").strip() == "2" and "true" in git(far, "show", "main:docs/live.json")

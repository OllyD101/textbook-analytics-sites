"""Match days: stay on while Hessle have a game to play, and look at the scores about once a minute.

GitHub can start a job every 5 minutes at best, and often starts it later than that. So the match-day workflow
(watch-live.yml) starts one job that keeps going: our scores every minute, the YouTube stream and the other league
games every 5. When there's nothing of ours left to play it does one round and stops, and the next scheduled start
looks again. After RUN_MIN minutes it stops for the next job, which is already waiting (see gate).

    python pipeline/live_loop.py          # run by watch-live.yml
    python pipeline/live_loop.py --gate   # "go=yes" when this start is needed, "go=no" when a job is already on it

Play-Cricket gets at most one request a second (pc_api waits a second after each), one thing at a time.
"""
import json
import os
import subprocess
import sys
import time
from datetime import datetime, timedelta, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)

EVERY_S = 60          # our scores, while a game is on or about to start
SLOW_S = 300          # the fixture list, the stream, the other league games; and our scores while the start is far off
RUN_MIN = 150         # then the next job takes over (GitHub's own limit is 6 hours)
HANDOVER_MIN = 20     # how long before that the next job may start waiting
LAST_HOUR_UTC = 20    # 9pm in summer: the end of the day's checks
GIVE_UP = 10          # this many failed checks in a row: stop, and show the run as failed


def _utc():
    return datetime.now(timezone.utc)


def wait_s(rows, now):
    """Seconds until our scores are worth another look; None when none of our games is still to finish."""
    left = [r for r in rows if r["status"] != "result"]
    if not left:
        return None
    if any(r["status"] != "not started" for r in left):
        return EVERY_S
    from zoneinfo import ZoneInfo
    uk = now.astimezone(ZoneInfo("Europe/London"))
    for r in left:
        try:
            h, m = (int(x) for x in (r.get("time") or "").split(":"))
            start = uk.replace(hour=h, minute=m, second=0, microsecond=0)
        except ValueError:
            return EVERY_S            # no start time given: it could be any moment
        if uk >= start - timedelta(minutes=10):
            return EVERY_S
    return SLOW_S


def _script(name, *args, timeout):
    """One of the other checks, on its own, so that whatever happens to it our scores carry on."""
    try:
        subprocess.run([sys.executable, os.path.join(HERE, name), *args], cwd=ROOT, timeout=timeout, check=False)
    except subprocess.TimeoutExpired:
        print(f"{name}: stopped after {timeout} seconds.")
    except OSError as e:
        print(f"{name}: couldn't run ({type(e).__name__}).")


def save_site():
    """Save docs/live.json (is the stream on?) when it has changed. Runs again next time if the push didn't go through."""
    git = lambda *a: subprocess.run(["git", *a], cwd=ROOT, capture_output=True, text=True, timeout=60)
    try:
        if os.path.exists(os.path.join(ROOT, "docs", "live.json")):
            git("add", "docs/live.json")
            if git("diff", "--cached", "--quiet").returncode:
                git("commit", "-m", f"Live stream status ({_utc():%H:%M} UTC)")
        if (git("rev-list", "--count", "@{u}..HEAD").stdout.strip() or "0") != "0":
            subprocess.run(["bash", os.path.join(HERE, "push_retry.sh")], cwd=ROOT, timeout=180, check=False)
    except (subprocess.TimeoutExpired, OSError) as e:
        print(f"Saving to the site: {type(e).__name__}. Trying again at the next check.")


def others():
    _script("youtube.py", "--live", timeout=120)
    save_site()
    _script("league_live.py", timeout=180)


def loop(client, cfg, site_id, day, names, others=others, now=_utc, sleep=time.sleep, check=None):
    """Returns the exit code. now, sleep, others and check are replaced in the tests, so a whole match day takes no time."""
    import livescore
    from pc_api import PlayCricketError
    check = check or livescore.check
    began, games, listed, rest, fails = now(), None, None, None, 0
    due = lambda t: t is None or (now() - t).total_seconds() >= SLOW_S - 5
    while True:
        at, rows = now(), []
        try:
            if due(listed):
                try:
                    games, listed = livescore.todays_games(client, site_id, day, cfg), now()
                except PlayCricketError:
                    if games is None:
                        raise
                    listed = now()      # carry on with the list we have
            rows, code = check(client, cfg, day, games, names)
            ok = code == 0 and len(rows) == len(games)
        except PlayCricketError as e:
            print(f"Live scores: couldn't reach Play-Cricket ({e})."); ok = False
        except Exception as e:          # one bad check never ends the day's scores
            print(f"Live scores: this check failed ({type(e).__name__}: {e})."); ok = False
        fails = 0 if ok else fails + 1
        if due(rest):
            others(); rest = now()
        if fails >= GIVE_UP:
            print(f"Live scores: {fails} failed checks in a row. Stopping; the next scheduled start tries again."); return 1
        if games is not None and not games:
            return 0
        # after a failure, wait longer each time: Play-Cricket may be asking us to slow down
        wait = min(SLOW_S, EVERY_S * fails) if fails else wait_s(rows, now())
        if wait is None:
            print("Live scores: none of our games still to finish."); return 0
        nxt = at + timedelta(seconds=wait)
        if nxt - began > timedelta(minutes=RUN_MIN) or nxt.hour >= LAST_HOUR_UTC or nxt.date() != began.date():
            print("Live scores: handing over to the next job."); return 0
        sys.stdout.flush()
        sleep(max(1, (nxt - now()).total_seconds()))


def gate(runs, me, now):
    """Is this start needed? runs: the workflow's unfinished runs, from GitHub. One job is on and nearly done: yes, wait in
    line for it. Otherwise, with a job already on it (or one waiting as well), no: GitHub would only cancel the extra ones."""
    rest = [r for r in runs if str(r.get("id")) != str(me) and r.get("status") != "completed"]
    if not rest:
        return True
    if len(rest) > 1:
        return False
    began = datetime.fromisoformat(str(rest[0].get("run_started_at") or rest[0]["created_at"]).replace("Z", "+00:00"))
    return now - began >= timedelta(minutes=RUN_MIN - HANDOVER_MIN)


def _gate():
    try:
        out = subprocess.run(["gh", "api", f"repos/{os.environ['GITHUB_REPOSITORY']}/actions/workflows/watch-live.yml/runs?per_page=100"],
                             capture_output=True, text=True, timeout=60, check=True).stdout
        go = gate(json.loads(out)["workflow_runs"], os.environ["GITHUB_RUN_ID"], _utc())
    except Exception as e:     # can't tell: start. The workflow's concurrency group stops two running at once
        print(f"couldn't ask GitHub what's running ({type(e).__name__}): starting", file=sys.stderr)
        go = True
    print("go=" + ("yes" if go else "no"))


def main():
    if "--gate" in sys.argv:
        return _gate()
    import bank_holidays
    import livescore
    from pc_api import PlayCricketClient, PlayCricketError
    from run import load_json
    cfg = load_json(os.path.join(HERE, "config.json"))
    try:
        client = PlayCricketClient(os.environ.get("PLAY_CRICKET_API_TOKEN"), 1.0)
    except PlayCricketError as e:
        print(f"Live scores: {e}."); others(); return 1
    return loop(client, cfg, os.environ.get("PLAY_CRICKET_SITE_ID") or cfg.get("site_id"), bank_holidays.uk_today(), livescore.names_or_none(cfg))


if __name__ == "__main__":
    sys.exit(main())

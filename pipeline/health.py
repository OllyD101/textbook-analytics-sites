"""The daily health check (.github/workflows/health-check.yml): notices when something has quietly stopped.

- A game in docs/fixtures.csv more than 3 days ago with no result on the site (the results update is failing).
- Yesterday was a match day but no live scores were saved (the live-score job is failing quietly).
- In season, no fixtures in docs/fixtures.csv for this year: the live check, match-day alerts and this one need them.
- Result alerts that reached nobody and are waiting to be sent again.
- With --live (hourly on match days): today's live scores have stopped updating, said the same day.
- The website's own Supabase key no longer opens live scores, the games or sign-in.
- Notification sign-ups unused for 12 months are cleared out (docs/privacy.html promises it).
- After 50 days with no commits (the off season), it says so, so the workflow can make a keep-alive commit:
  GitHub switches off a public repository's scheduled jobs after 60 days without one.

Prints one line per problem and writes them to health.txt (empty when all's well). Never fails the run itself.
    python pipeline/health.py          # the daily check
    python pipeline/health.py --live   # only: are today's live scores still updating?
"""
import json
import os
import re
import subprocess
import sys
import urllib.parse
import urllib.request
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
from supabase_key import key_headers  # noqa: E402


def _d(d):
    return f"{d.day} {d.strftime('%B %Y')}"


def missing_results(fixtures, matches, today, grace_days=3, abandoned=()):
    have = {(m["Date"], m["Team"]) for m in [*matches, *abandoned]}   # a rained-off game has no result to wait for
    out = []
    for g in fixtures:
        if today - timedelta(days=21) <= g["date"] <= today - timedelta(days=grace_days) and (g["date"].isoformat(), g["xi"]) not in have:
            out.append(f"No result on the site for the {g['xi']} XI game on {_d(g['date'])}" + (f" (v {g['opponent']})." if g.get("opponent") else "."))
    return out


def missing_live(fixtures, live_rows, today):
    y = today - timedelta(days=1)
    if not any(g["date"] == y for g in fixtures):
        return []
    if any((r.get("updated_at") or "")[:10] == y.isoformat() and not str(r.get("game_key") or "").startswith("L|") for r in live_rows):   # L| = other clubs' games
        return []
    return [f"No live scores were saved on {_d(y)}, a match day."]


def live_stopped(fixtures, live_rows, now, limit_minutes=45):
    """There's a game today: has one of our live scores been saved lately? The job saves every game at every check, whether
    it has started, is going on or is over, so an old time means the job has stopped. GitHub can run it 20 to 30 minutes late."""
    if not any(g["date"] == now.date() for g in fixtures):
        return []
    times = [datetime.fromisoformat(r["updated_at"].replace("Z", "+00:00")) for r in live_rows
             if r.get("updated_at") and not str(r.get("game_key") or "").startswith("L|")]
    times = [t for t in times if t.date() == now.date()]
    if times and now - max(times) <= timedelta(minutes=limit_minutes):
        return []
    what = f"Live scores haven't updated since {max(times).astimezone(ZoneInfo('Europe/London')):%H:%M}" if times else "No live scores have been saved today"
    return [f"{what}, and there's a game today. Look at the latest run of \"Match day live (stream and score)\" in the Actions tab "
            "for the reason. If the game was moved, change its date in docs/fixtures.csv."]


def missing_fixtures(fixtures, today):
    """The live-score check, match-day alerts and weekday updates all go by the fixtures file: with none, they'd stay silent."""
    if not 4 <= today.month <= 9 or any(g["date"].year == today.year for g in fixtures):
        return []
    return [f"No {today.year} fixtures in docs/fixtures.csv, so nothing can warn you when live scores stop, and match-day "
            "notifications won't go out. They normally arrive from Play-Cricket by themselves: if the club's games are on there, "
            "look at the latest results update, or add them to that file."]


def waiting_alerts(path=os.path.join(HERE, "unsent_results.json")):
    try:
        with open(path, encoding="utf-8") as f:
            n = len(json.load(f) or [])
    except (OSError, ValueError):
        return []
    return [f"{n} result alert{'' if n == 1 else 's'} reached nobody and {'is' if n == 1 else 'are'} waiting to go. Look at the "
            "\"Send result alerts\" step of the latest results update for the reason."] if n else []


def needs_keep_alive(last_commit, today, days=50):
    return (today - last_commit).days >= days


def _supabase(method, path):
    url, key = (os.environ.get("SUPABASE_URL") or "").rstrip("/"), os.environ.get("SUPABASE_SERVICE_KEY") or ""
    if not url or not key:
        return None
    req = urllib.request.Request(f"{url}/rest/v1/{path}", method=method)
    for h, v in key_headers(key).items():
        req.add_header(h, v)
    with urllib.request.urlopen(req, timeout=20) as r:
        body = r.read()
        return json.loads(body) if body else []


SITE_KEYS = ("frontend/src/247-site-settings.js", "docs/fantasy.html", "docs/cards.html")


def site_keys():
    """The key each page shows Supabase: public, and the same everywhere"""
    out = {}
    for p in SITE_KEYS:
        with open(os.path.join(ROOT, p), encoding="utf-8") as f:
            out[p] = re.findall(r"'(sb_publishable_[\w-]+)'", f.read())
    return out


def check_site_key():
    """Does the website's own key still open the public tables and the sign-in service?"""
    url = (os.environ.get("SUPABASE_URL") or "").rstrip("/")
    if not url:
        return []
    for key in sorted({k for ks in site_keys().values() for k in ks}):
        for what, path in (("live scores", "/rest/v1/live_scores?select=game_key&limit=1"), ("fantasy players", "/rest/v1/fantasy_players?select=name&limit=1"),
                           ("card collections", "/rest/v1/cards_collections?select=user_id&limit=1"), ("sign-in", "/auth/v1/settings")):
            try:
                with urllib.request.urlopen(urllib.request.Request(url + path, headers={"apikey": key}), timeout=20):
                    pass
            except Exception as e:
                return [f"The website's Supabase key didn't work for {what} ({e}). Visitors may not see live scores or be able to sign in."]
    return []


def _live_rows(since):
    return _supabase("GET", "live_scores?" + urllib.parse.urlencode({"select": "game_key,updated_at", "updated_at": "gte." + since}))


NO_READ = "Couldn't read live scores from Supabase ({}). If it's been idle a week, Supabase may have paused it."


def check_live(now=None, games=None):
    now = now or datetime.now(timezone.utc)
    if games is None:
        sys.path.insert(0, HERE)
        import fixtures
        games, _ = fixtures.load()
    if not any(g["date"] == now.date() for g in games):
        return []
    try:
        rows = _live_rows(now.date().isoformat())
    except Exception as e:
        return [NO_READ.format(e)]
    return [] if rows is None else live_stopped(games, rows, now)   # None: Supabase isn't set up


def check():
    sys.path.insert(0, HERE)
    import fixtures
    from run import load_json, load_site_data
    today = datetime.now(timezone.utc).date()
    problems, notes = [], []
    games, _ = fixtures.load()
    fwd = load_json(os.path.join(HERE, "key_map.json"))
    cfg = load_json(os.path.join(HERE, "config.json"))
    data = load_site_data(os.path.join(ROOT, cfg["data_path"]), {v: k for k, v in fwd.items()})
    problems += missing_fixtures(games, today) + waiting_alerts()
    problems += missing_results(games, data["matches"], today, abandoned=data.get("abandoned") or [])
    try:
        since = (today - timedelta(days=2)).isoformat()
        rows = _live_rows(since)
        if rows is not None:
            problems += missing_live(games, rows, today)
    except Exception as e:
        problems.append(NO_READ.format(e))
    problems += check_site_key()
    try:
        cutoff = (datetime.now(timezone.utc) - timedelta(days=365)).isoformat()
        if _supabase("DELETE", "push_subscriptions?" + urllib.parse.urlencode({"last_seen": "lt." + cutoff})) is not None:
            notes.append("Cleared notification sign-ups unused for 12 months.")
        month = (datetime.now(timezone.utc) - timedelta(days=30)).isoformat()   # privacy.html: which connection a phone signed up from
        _supabase("PATCH", "push_subscriptions?" + urllib.parse.urlencode({"src": "not.is.null", "created_at": "lt." + month}), {"src": None})
    except Exception as e:
        notes.append(f"Didn't clear old notification sign-ups ({e}); has alerts/push_setup.sql been run again?")
    try:   # a flood of made-up sign-ups: check-signups.yml clears them, so this many still here means it isn't coping
        waiting = _supabase("GET", "push_subscriptions?select=endpoint&ok_at=is.null&limit=1000") or []
        if len(waiting) >= 1000:
            problems.append("Over 1,000 notification sign-ups have never received anything: someone may be adding made-up phones. Real phones keep working. Look at Actions > Check new sign-ups.")
    except Exception as e:
        notes.append(f"Couldn't count new sign-ups ({e}); has alerts/push_setup.sql been run again?")
    try:
        last = subprocess.run(["git", "log", "-1", "--format=%cs"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
        if last and needs_keep_alive(date.fromisoformat(last), today):
            print("KEEP_ALIVE=1")
    except Exception:
        pass
    for line in notes:
        print("Note: " + line)
    return problems


def main():
    try:
        problems = check_live() if "--live" in sys.argv else check()
    except Exception as e:   # say so: an empty health.txt means all's well
        problems = [f"The health check itself couldn't finish ({type(e).__name__}: {e})."]
    for line in problems:
        print("Problem: " + line)
    with open(os.path.join(ROOT, "health.txt"), "w", encoding="utf-8") as f:
        f.write("\n".join(problems))
    if not problems:
        print("All's well.")


if __name__ == "__main__":
    main()

"""Result alerts: after a publish, send a notification about the new results to everyone who tapped
"Alert me" on the dashboard.

Set up (once) - see pipeline/README.md, "Result alerts":
  - run alerts/push_setup.sql in Supabase
  - GitHub secret VAPID_PRIVATE_KEY (the private half of the key pair; the public half is in docs/index.html)
  - GitHub variable SITE_URL (the dashboard's address); SUPABASE_URL / SUPABASE_SERVICE_KEY are already there for fantasy
Nothing is sent when those aren't set or there are no new games, and a failure never stops the data update.

    python pipeline/notify.py           # send pipeline/new_results.json (written by run.py on publish)
    python pipeline/notify.py --test    # send the latest result on the site, to check alerts work
"""
import json
import os
import re
import sys
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
from supabase_key import key_headers  # noqa: E402


def _supabase(method, path, body=None):
    url, key = os.environ["SUPABASE_URL"].rstrip("/"), os.environ["SUPABASE_SERVICE_KEY"]
    req = urllib.request.Request(url + "/rest/v1/" + path, method=method,
                                 data=json.dumps(body).encode() if body is not None else None)
    for h, v in key_headers(key).items():
        req.add_header(h, v)
    req.add_header("Content-Type", "application/json")
    with urllib.request.urlopen(req, timeout=20) as r:
        raw = r.read()
        return json.loads(raw) if raw else None


def latest_result_line():
    """The most recent game on the site, written the same way as run.py's alert lines (for --test)."""
    sys.path.insert(0, HERE)
    from run import load_site_data, load_json, write_new_results  # noqa: F401
    fwd = load_json(os.path.join(HERE, "key_map.json"))
    cfg = load_json(os.path.join(HERE, "config.json"))
    data = load_site_data(os.path.join(ROOT, cfg["data_path"]), {v: k for k, v in fwd.items()})
    m = max(data["matches"], key=lambda x: (x["Date"], x["Team"]))
    from datetime import date
    os.environ["PIPELINE_TODAY"] = m["Date"]
    write_new_results(data, {"added": [f"{m['Date']} {m['Team']} XI v {m['Opponent']}"]})
    with open(os.path.join(HERE, "new_results.json"), encoding="utf-8") as f:
        return json.load(f)


# What someone gets when they haven't changed anything (the site shows the same defaults)
DEFAULT_PREFS = {"xis": ["1st", "2nd", "3rd"], "results": True, "stream": True, "breaks": True,
                 "milestones": True, "wickets": False, "overs": False,
                 "gameday": True, "news": True,   # the morning of a game; club news now and then, out of season too
                 "fantasy": False, "fantasy_user": None}   # fantasy reminders: switched on from the fantasy page


def prefs_of(sub):
    p = dict(DEFAULT_PREFS)
    if isinstance(sub.get("prefs"), dict):
        p.update({k: v for k, v in sub["prefs"].items() if k in DEFAULT_PREFS})
    return p


# ── Match day: the morning of a game, who we're playing and where (from docs/fixtures.csv) ──
def _clock(t):
    """'13:00' -> '1pm', '13:30' -> '1:30pm'."""
    if not t:
        return ""
    h, m = (int(x) for x in t.split(":"))
    return f"{(h - 1) % 12 + 1}{'' if m == 0 else f':{m:02d}'}{'am' if h < 12 else 'pm'}"


def _plain(name):
    n = (name or "").lower()
    for tail in (" cricket club", " cc"):
        if n.endswith(tail):
            n = n[: -len(tail)]
    return "".join(c for c in n if c.isalnum())


def site_opponent(name, known):
    """The site's own name for a club in the fixtures file ('Kirkella CC' -> 'Kirk Ella'), or None if we've never played them."""
    want = _plain(name)
    return next((k for k in known if _plain(k) == want), None) if want else None


def compose_gameday(games, site, known, season_opener=False):
    """(title, body, url) for one person's games today. One game links to the opponent's page (their scouting report)."""
    from urllib.parse import quote
    where = {"H": "home", "A": "away"}
    if len(games) == 1:
        g = games[0]
        opp = site_opponent(g["opponent"], known)
        bits = [x for x in ((where.get(g["venue"]) or "").capitalize(), (_clock(g["time"]) + " start") if g["time"] else "") if x]
        head = ("Season starts today: " if season_opener else "Match day: ") + f"{g['xi']} XI v {g['opponent'] or 'TBC'}"
        body = (", ".join(bits) + ". " if bits else "") + ("Tap for their scouting report." if opp else "Tap to follow it live.")
        return head, body, site + ("?opponent=" + quote(opp) if opp else "?page=watch")
    lines = []
    for g in games:
        extra = ", ".join(x for x in (where.get(g["venue"], ""), _clock(g["time"])) if x)
        lines.append(f"{g['xi']} XI v {g['opponent'] or 'TBC'}" + (f" ({extra})" if extra else ""))
    head = ("Season starts today: " if season_opener else "Match day: ") + f"{len(games)} Hessle games today"
    return head, "\n".join(lines), site + "?page=watch"


def gameday_for(p, games, site, known, season_opener=False):
    mine = [g for g in games if g["xi"] in p["xis"]]
    return compose_gameday(mine, site, known, season_opener) if p.get("gameday") and mine else None


def known_opponents():
    sys.path.insert(0, HERE)
    from run import load_site_data, load_json
    fwd = load_json(os.path.join(HERE, "key_map.json"))
    cfg = load_json(os.path.join(HERE, "config.json"))
    d = load_site_data(os.path.join(ROOT, cfg["data_path"]), {v: k for k, v in fwd.items()})
    return sorted({m["Opponent"] for m in d["matches"] if m.get("Opponent")})


def send_gameday(today=None):
    """The morning's match-day notification. Nothing when there's no game today in docs/fixtures.csv."""
    sys.path.insert(0, HERE)
    import fixtures
    from datetime import datetime
    from zoneinfo import ZoneInfo
    today = today or datetime.now(ZoneInfo("Europe/London")).date()
    allg, problems = fixtures.load()
    games = [g for g in allg if g["date"] == today]
    if not games:
        print(f"Match day: no Hessle games in docs/fixtures.csv for {today} - nothing sent."); return
    opener = not any(g["date"] < today and g["date"].year == today.year for g in allg)
    site = (os.environ.get("SITE_URL") or "./").strip()
    known = known_opponents()
    import time
    for turn in range(3):    # it only goes out once a day, so a send that reached nobody is tried again there and then
        msg = push_all(None, None, site, tag="hessle-gameday", build=lambda p: gameday_for(p, games, site, known, opener))
        print("Match day: " + msg)
        if delivered(msg):
            return
        if turn < 2:
            time.sleep(60)
    print("::error::This morning's match-day notification reached nobody.")
    sys.exit(1)    # the job turns red, and GitHub emails about it


# ── Club news: a one-off message Olly writes (Actions > Send club news), for the off season as much as the season ──
def news_message(title, body, link, site):
    """(title, body, url), or ValueError saying what to change. The link has to be a page on the site."""
    one = lambda x: " ".join((x or "").split())
    title, body, link = one(title), (body or "").strip(), (link or "").strip()
    if not title:
        raise ValueError("Give the notification a title.")
    if len(title) > 65:
        raise ValueError(f"Keep the title to 65 characters (it's {len(title)}), or phones cut it off.")
    if len(body) > 200:
        raise ValueError(f"Keep the message to 200 characters (it's {len(body)}).")
    if not link:
        url = site
    elif link.startswith(("?", "#")):
        url = site + link
    elif site.startswith("https://") and link.startswith(site):
        url = link
    else:
        raise ValueError("The link has to be a page on the Hessle CC site, like ?page=league or " + site + "?page=watch")
    return title, body, url


def news_for(p, msg):
    return msg if p.get("news") else None


def send_news():
    site = (os.environ.get("SITE_URL") or "./").strip()
    try:
        msg = news_message(os.environ.get("NEWS_TITLE"), os.environ.get("NEWS_BODY"), os.environ.get("NEWS_LINK"), site)
    except ValueError as e:
        print("Club news: not sent. " + str(e)); sys.exit(1)
    if (os.environ.get("NEWS_SEND") or "").strip().lower() != "true":
        print("Club news (preview only, nothing sent): " + msg[0] + " / " + msg[1].replace("\n", " / ") + " -> " + msg[2])
        print("Run it again with 'Send it' ticked to send it."); return
    print("Club news: " + push_all(None, None, site, tag="hessle-news", build=lambda p: news_for(p, msg)))


def compose(games, test=False):
    """The notification. One game: the result as the title, then margin, score and MoTM.
    Several: the weekend's record as the title and one short line per game (tap to see the scores)."""
    pre = "Test \u00b7 " if test else ""
    if len(games) == 1:
        g = games[0]
        body = [x for x in (({"W": "Won ", "L": "Lost "}.get(g.get("result"), "") + g["margin"] if g.get("margin") else ""), g.get("score", ""), ("Man of the Match: " + g["motm"]) if g.get("motm") else "") if x]
        return pre + g["icon"] + " " + g["headline"], "\n".join(body)
    w = sum(g.get("result") == "W" for g in games)
    l = sum(g.get("result") == "L" for g in games)
    other = len(games) - w - l
    rec = ", ".join(x for x in (f"{w} win" + ("" if w == 1 else "s") if w else "", f"{l} loss" + ("" if l == 1 else "es") if l else "",
                                 f"{other} other" if other else "") if x)
    lines = [g["icon"] + " " + g["headline"] + (" " + g["margin"].replace("wickets", "wkts").replace("wicket", "wkt") if g.get("margin") else "") for g in games]
    return pre + "Hessle CC: " + rec, "\n".join(lines)


def sample_live(kind):
    """A realistic test notification of one kind, from the latest real game: (team, title, body, tag)."""
    sys.path.insert(0, HERE)
    from run import load_site_data, load_json
    fwd = load_json(os.path.join(HERE, "key_map.json"))
    cfg = load_json(os.path.join(HERE, "config.json"))
    d = load_site_data(os.path.join(ROOT, cfg["data_path"]), {v: k for k, v in fwd.items()})
    m = max((x for x in d["matches"] if x.get("Team") == "1st"), key=lambda x: x["Date"])
    team, opp = m["Team"], m["Opponent"]
    bats = sorted((r for r in d["batting"] if r["Date"] == m["Date"] and r["Team"] == team and isinstance(r.get("Runs"), (int, float))),
                  key=lambda r: -r["Runs"])
    bowls = sorted((r for r in d["bowling"] if r["Date"] == m["Date"] and r["Team"] == team), key=lambda r: -(r.get("Wickets") or 0))
    top = bats[0]["Batter"] if bats else "J Smith"
    out = next((r for r in bats if r.get("Dismissal") not in ("Not Out", "DNB", None)), bats[0] if bats else {"Batter": "A Batter", "Runs": 23})
    bwl = bowls[0]["Bowler"] if bowls else "A Bowler"
    head = f"Test \u00b7 {team} XI v {opp} \u00b7 "
    tag = "hessle-live-test"
    return {
        "stream": (team, f"Test \u00b7 \U0001f534 Live now: {team} XI v {opp}", "Watch the stream on the Hessle CC site.", "hessle-live"),
        "wickets": (team, head + "61/3 (18.4)", f"Wicket: {out['Batter']} c Smith b Jones {out.get('Runs', 0)}. Hessle 61/3", tag),
        "milestones": (team, head + "112/3 (24.0)", f"50 for {top} off 48 balls \U0001f44f", tag),
        "overs": (team, head + "98/3 (20.0)", "After 20 overs: Hessle 98/3", tag),
        "breaks": (team, head + "163/7 (45.0)", f"Innings break: {opp} need 164 to win", tag),
        "final": (team, head + "Result", f"Hessle won by 30 runs. Hessle 163/7 (45.0), {opp} 133", tag),
    }[kind]


def send_test(what, respect=True):
    """Actions > 'Send a test notification': one kind, or a whole pretend game in order (live updates replace each other)."""
    import time
    site = (os.environ.get("SITE_URL") or "./").strip()
    if what == "results":
        lines = latest_result_line()
        build = lambda p: compose([g for g in lines if not respect or not g.get("team") or g["team"] in p["xis"]], True) if (p["results"] or not respect) else None
        print("Test (results): " + push_all(None, None, site, build=build)); return
    if what == "gameday":   # the next game in docs/fixtures.csv, or a made-up one
        import fixtures
        from datetime import date
        nxt = [g for g in fixtures.load()[0] if g["date"] >= date.today()] or [
            {"date": date.today(), "xi": "1st", "opponent": "Walkington CC", "venue": "H", "time": "13:00"}]
        known = known_opponents()
        build = lambda p: (lambda m: ("Test \u00b7 " + m[0],) + m[1:] if m else None)(
            gameday_for(p if respect else dict(p, gameday=True, xis=["1st", "2nd", "3rd"]), nxt[:1], site, known))
        print("Test (gameday): " + push_all(None, None, site, tag="hessle-gameday", build=build)); return
    if what == "news":
        msg = ("Test \u00b7 Club news", "The 2027 season preview is up: every division and the players to watch.", site + "?page=league")
        build = lambda p: news_for(p, msg) if respect else msg
        print("Test (news): " + push_all(None, None, site, tag="hessle-news", build=build)); return
    kinds = ["stream", "wickets", "milestones", "overs", "breaks", "final"] if what == "whole-game" else [what]
    for i, k in enumerate(kinds):
        team, title, body, tag = sample_live(k)
        pref = "breaks" if k == "final" else k
        build = lambda p, t=title, b=body, pr=pref: (t, b) if not respect or (p.get(pr) and team in p["xis"]) else None
        print(f"Test ({k}): " + push_all(title, body, site, tag=tag, build=build))
        if i < len(kinds) - 1:
            time.sleep(20)   # a gap, so you can see each update arrive (and, on Android, replace the last)


def main():
    if "--gameday" in sys.argv:
        from datetime import date
        d = sys.argv[sys.argv.index("--date") + 1] if "--date" in sys.argv else None
        send_gameday(date.fromisoformat(d) if d else None); return
    if "--news" in sys.argv:
        send_news(); return
    if "--test-kind" in sys.argv:
        what = sys.argv[sys.argv.index("--test-kind") + 1]
        send_test(what, respect="--everyone" not in sys.argv); return
    test = "--test" in sys.argv
    need = ("SUPABASE_URL", "SUPABASE_SERVICE_KEY", "VAPID_PRIVATE_KEY")
    missing = [k for k in need if not (os.environ.get(k) or "").strip()]
    if missing:
        print("Result alerts: not set up yet (missing " + ", ".join(missing) + ") - nothing sent.")
        return
    if test:
        lines = latest_result_line()
    else:
        lines = waiting(_read_list(UNSENT)) + _read_list(os.path.join(HERE, "new_results.json"))   # any that didn't go out last time, first
    if not lines:
        if os.path.exists(UNSENT):   # too old to be news
            os.remove(UNSENT)
        print("Result alerts: no new games - nothing sent.")
        return
    def build(p):   # each person: only the XIs they follow, if they want result round-ups
        mine = [g for g in lines if not g.get("team") or g["team"] in p["xis"]]
        return compose(mine, test) if (p["results"] or test) and mine else None
    msg = push_all(None, None, (os.environ.get("SITE_URL") or "./").strip(), build=build)
    print("Result alerts: " + msg)
    if test:
        return
    if delivered(msg) and "isn't installed" not in msg:
        if os.path.exists(UNSENT):
            os.remove(UNSENT)
    else:   # reached nobody: the workflow saves this file, the next update tries again, and the health check mentions it
        with open(UNSENT, "w", encoding="utf-8") as f:
            json.dump(lines, f, indent=2, ensure_ascii=False)
        print("::warning::Result alerts reached nobody. They're kept, and the next update tries again.")


UNSENT = os.path.join(HERE, "unsent_results.json")   # results only, never who they're for: this project is public


def _read_list(path):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f) or []
    except (OSError, ValueError):
        return []


def waiting(lines, today=None):
    """Unsent results still worth sending: a score from more than three days ago isn't news."""
    from datetime import date, timedelta
    since = ((today or date.today()) - timedelta(days=3)).isoformat()
    return [g for g in lines if (g.get("date") or "") >= since]


def delivered(msg):
    """Was that send worth moving on from? False only when it genuinely failed (sign-up list unreadable, or nobody was reached
    because sends failed or time ran out), so it's tried again. Push not being set up at all counts as done: nothing could ever
    send, and holding would flood later."""
    msg = str(msg or "")
    if msg.startswith("couldn't read the sign-up list"):
        return False
    m = re.match(r"sent to (\d+) of \d+ subscriber", msg)
    return not (m and m.group(1) == "0" and re.search(r", [1-9]\d* failed \(|, ran out of time with [1-9]", msg))


# The only places a real phone's notifications go: Google (Android, Chrome), Apple, Mozilla, Microsoft. Anyone can call the
# sign-up function, so an address anywhere else is never contacted. alerts/push_setup.sql has the same list.
PUSH_SERVICES = re.compile(r"https://(fcm\.googleapis\.com|android\.googleapis\.com|jmt17\.google\.com|([a-z0-9-]+\.)*push\.apple\.com"
                           r"|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)/")
MAX_FAILS = 5        # sends failed in a row before an address comes off the list
PAGE = 1000          # Supabase hands out at most 1,000 rows per request: read the list a page at a time
WORKERS = 24         # sends at once
SEND_TIMEOUT_S = 8   # one phone's push service
SEND_BUDGET_S = 240  # stop well inside the jobs' 8-minute limit, and say how many were left


def all_subscriptions(cols):
    """Every row of the sign-up list, a page at a time (one request stops at 1,000 rows)."""
    out, off = [], 0
    while True:
        got = _supabase("GET", f"push_subscriptions?select={cols}&order=endpoint&limit={PAGE}&offset={off}") or []
        out += got
        if len(got) < PAGE:
            return out
        off += PAGE


def push_all(title, body, url, tag="hessle-results", build=None):
    """Send a notification to everyone on the alerts list who wants it. Returns a one-line summary; never raises.
    build(prefs) -> (title, body) or (title, body, link) or None tailors it to each person's choices; without it everyone gets title/body.
    Sends go out side by side, and a run that would take too long stops in time and says how many it didn't reach."""
    if not all((os.environ.get(k) or "").strip() for k in ("SUPABASE_URL", "SUPABASE_SERVICE_KEY", "VAPID_PRIVATE_KEY")):
        return "not set up yet - nothing sent."
    try:
        from pywebpush import webpush, WebPushException
    except ImportError:
        return "pywebpush isn't installed - nothing sent."
    try:
        try:
            subs = all_subscriptions("endpoint,p256dh,auth,prefs,fails")
        except Exception as e:   # no fails column yet (an old alerts/push_setup.sql)
            if getattr(e, "code", None) != 400:
                raise
            subs = all_subscriptions("endpoint,p256dh,auth,prefs")
    except Exception as e:
        if getattr(e, "code", None) != 400:   # a passing fault: don't guess, or people get alerts they turned off
            return f"couldn't read the sign-up list ({e})."
        try:   # no prefs column yet (an old alerts/push_setup.sql): everyone gets the defaults
            subs = all_subscriptions("endpoint,p256dh,auth")
        except Exception as e:
            return f"couldn't read the sign-up list ({e}). Has alerts/push_setup.sql been run?"
    build = build or (lambda p: (title, body))
    site = (os.environ.get("SITE_URL") or "").strip()
    from urllib.parse import urlparse
    origin = ("https://" + urlparse(site).netloc) if site.startswith("https://") and urlparse(site).netloc else ""
    contact = (os.environ.get("ALERTS_CONTACT") or origin or "mailto:alerts@hesslecc.co.uk").strip()
    key = os.environ["VAPID_PRIVATE_KEY"].strip()
    jobs, skipped, last = [], 0, (title, body)
    strangers = sorted({urlparse(s["endpoint"]).hostname or "?" for s in subs if not PUSH_SERVICES.match(s["endpoint"])})
    subs = [s for s in subs if PUSH_SERVICES.match(s["endpoint"])]
    if strangers:   # said out loud, in case a real service is missing from the list
        print(f"Skipped addresses that aren't a known notification service: {', '.join(strangers[:5])}" + (f" and {len(strangers) - 5} more" if len(strangers) > 5 else ""))
    for s in sorted(subs, key=lambda s: s.get("fails") or 0):   # addresses that keep failing go last, so they can't hold the others up
        msg = build(prefs_of(s))
        if not msg:
            skipped += 1
            continue
        last = msg
        jobs.append((s, json.dumps({"title": msg[0], "body": msg[1], "url": msg[2] if len(msg) > 2 else url, "tag": tag})))

    def one(job):
        s, payload = job
        try:
            webpush(subscription_info={"endpoint": s["endpoint"], "keys": {"p256dh": s["p256dh"], "auth": s["auth"]}},
                    data=payload, vapid_private_key=key, vapid_claims={"sub": contact}, ttl=12 * 3600,
                    timeout=SEND_TIMEOUT_S, headers={"Urgency": "high"})   # deliver straight away, even when the phone is saving battery
            return "sent", ""
        except WebPushException as e:
            code = getattr(getattr(e, "response", None), "status_code", None)
            if code in (404, 410):   # that phone or browser has turned alerts off or gone: take it off the list
                try:
                    _supabase("DELETE", "push_subscriptions?endpoint=eq." + urllib.request.quote(s["endpoint"], safe=""))
                except Exception:
                    pass
                return "gone", ""
            return "failed", f"{code}: {str(e)[:160]}"
        except Exception as e:
            return "failed", str(e)[:160]

    def remember(s, what):
        """Count failures in a row, and drop an address after MAX_FAILS of them."""
        n = (s.get("fails") or 0) + 1 if what == "failed" else 0
        at = "push_subscriptions?endpoint=eq." + urllib.request.quote(s["endpoint"], safe="")
        try:
            _supabase("DELETE", at) if n >= MAX_FAILS else _supabase("PATCH", at, {"fails": n})
        except Exception:
            pass

    import concurrent.futures as cf
    import time as _time
    counts, t0 = {"sent": 0, "gone": 0, "failed": 0}, _time.monotonic()
    pool = cf.ThreadPoolExecutor(max_workers=WORKERS)
    done, left, todo = {}, 0, list(range(len(jobs)))
    try:
        for turn in (1, 2):   # a send that failed gets one more go once everyone has had theirs
            futs = {pool.submit(one, jobs[i]): i for i in todo}
            for f in cf.as_completed(futs, timeout=max(0.01, SEND_BUDGET_S - (_time.monotonic() - t0))):
                done[futs[f]] = f.result()
            todo = [i for i, (what, _) in done.items() if what == "failed"]
            if not todo:
                break
    except cf.TimeoutError:
        left = len(jobs) - len(done)
    finally:
        pool.shutdown(wait=False, cancel_futures=True)
    why = [err for _, err in done.values() if err]
    for what, _ in done.values():
        counts[what] += 1
    if counts["sent"] > counts["failed"]:   # when most sends fail it's the service or our key, not the phones
        changed = [(jobs[i][0], what) for i, (what, _) in done.items() if "fails" in jobs[i][0] and (what == "failed" or (what == "sent" and jobs[i][0]["fails"]))]
        with cf.ThreadPoolExecutor(max_workers=8) as tidy:
            list(tidy.map(lambda x: remember(*x), changed))
    sent, gone, failed = counts["sent"], counts["gone"], counts["failed"]
    return (f"sent to {sent} of {len(subs)} subscriber(s)" + (f" ({skipped} chose not to get this)" if skipped else "")
            + (f", removed {gone} no longer in use" if gone else "")
            + (f", {failed} failed ({why[0]})" if failed else "")
            + (f", ran out of time with {left} not reached" if left else "")
            + ". Message: " + str(last[0]) + " / " + str(last[1] or "").replace("\n", " / "))


if __name__ == "__main__":
    main()

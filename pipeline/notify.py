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
import sys
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)


def _supabase(method, path, body=None):
    url, key = os.environ["SUPABASE_URL"].rstrip("/"), os.environ["SUPABASE_SERVICE_KEY"]
    req = urllib.request.Request(url + "/rest/v1/" + path, method=method,
                                 data=json.dumps(body).encode() if body is not None else None)
    req.add_header("apikey", key)
    req.add_header("Authorization", "Bearer " + key)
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
                 "milestones": True, "wickets": False, "overs": False}


def prefs_of(sub):
    p = dict(DEFAULT_PREFS)
    if isinstance(sub.get("prefs"), dict):
        p.update({k: v for k, v in sub["prefs"].items() if k in DEFAULT_PREFS})
    return p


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


def main():
    test = "--test" in sys.argv
    need = ("SUPABASE_URL", "SUPABASE_SERVICE_KEY", "VAPID_PRIVATE_KEY")
    missing = [k for k in need if not (os.environ.get(k) or "").strip()]
    if missing:
        print("Result alerts: not set up yet (missing " + ", ".join(missing) + ") - nothing sent.")
        return
    if test:
        lines = latest_result_line()
    else:
        path = os.path.join(HERE, "new_results.json")
        lines = json.load(open(path, encoding="utf-8")) if os.path.exists(path) else []
    if not lines:
        print("Result alerts: no new games - nothing sent.")
        return
    def build(p):   # each person: only the XIs they follow, if they want result round-ups
        mine = [g for g in lines if not g.get("team") or g["team"] in p["xis"]]
        return compose(mine, test) if (p["results"] or test) and mine else None
    print("Result alerts: " + push_all(None, None, (os.environ.get("SITE_URL") or "./").strip(), build=build))


def push_all(title, body, url, tag="hessle-results", build=None):
    """Send a notification to everyone on the alerts list who wants it. Returns a one-line summary; never raises.
    build(prefs) -> (title, body) or None tailors it to each person's choices; without it everyone gets title/body."""
    if not all((os.environ.get(k) or "").strip() for k in ("SUPABASE_URL", "SUPABASE_SERVICE_KEY", "VAPID_PRIVATE_KEY")):
        return "not set up yet - nothing sent."
    try:
        from pywebpush import webpush, WebPushException
    except ImportError:
        return "pywebpush isn't installed - nothing sent."
    try:
        subs = _supabase("GET", "push_subscriptions?select=endpoint,p256dh,auth,prefs") or []
    except Exception:
        try:   # alerts/notification_choices.sql not run yet: everyone gets the defaults
            subs = _supabase("GET", "push_subscriptions?select=endpoint,p256dh,auth") or []
        except Exception as e:
            return f"couldn't read the sign-up list ({e}). Has alerts/push_setup.sql been run?"
    build = build or (lambda p: (title, body))
    skipped = 0
    site = (os.environ.get("SITE_URL") or "").strip()
    from urllib.parse import urlparse
    origin = ("https://" + urlparse(site).netloc) if site.startswith("https://") and urlparse(site).netloc else ""
    contact = (os.environ.get("ALERTS_CONTACT") or origin or "mailto:alerts@hesslecc.co.uk").strip()
    sent = gone = failed = 0
    why = []
    last = (title, body)
    for s in subs:
        msg = build(prefs_of(s))
        if not msg:
            skipped += 1
            continue
        last = msg
        payload = json.dumps({"title": msg[0], "body": msg[1], "url": url, "tag": tag})
        try:
            webpush(subscription_info={"endpoint": s["endpoint"], "keys": {"p256dh": s["p256dh"], "auth": s["auth"]}},
                    data=payload, vapid_private_key=os.environ["VAPID_PRIVATE_KEY"].strip(),
                    vapid_claims={"sub": contact}, ttl=12 * 3600, timeout=20,
                    headers={"Urgency": "high"})   # deliver straight away, even when the phone is saving battery
            sent += 1
        except WebPushException as e:
            code = getattr(getattr(e, "response", None), "status_code", None)
            if code in (404, 410):   # that phone or browser has turned alerts off or gone: take it off the list
                gone += 1
                try:
                    _supabase("DELETE", "push_subscriptions?endpoint=eq." + urllib.request.quote(s["endpoint"], safe=""))
                except Exception:
                    pass
            else:
                failed += 1
                why.append(f"{code}: {str(e)[:160]}")
        except Exception as e:
            failed += 1
            why.append(str(e)[:160])
    return (f"sent to {sent} of {len(subs)} subscriber(s)" + (f" ({skipped} chose not to get this)" if skipped else "")
            + (f", removed {gone} no longer in use" if gone else "")
            + (f", {failed} failed ({why[0]})" if failed else "") + ". Message: " + str(last[0]) + " / " + str(last[1] or "").replace("\n", " / "))

if __name__ == "__main__":
    main()

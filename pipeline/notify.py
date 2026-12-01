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
    try:
        from pywebpush import webpush, WebPushException
    except ImportError:
        print("Result alerts: pywebpush isn't installed - nothing sent.", file=sys.stderr)
        return
    try:
        subs = _supabase("GET", "push_subscriptions?select=endpoint,p256dh,auth") or []
    except Exception as e:
        print(f"Result alerts: couldn't read the sign-up list ({e}). Has alerts/push_setup.sql been run?", file=sys.stderr)
        return
    title = ("Test: " if test else "") + "Hessle CC result" + ("s" if len(lines) > 1 else "")
    payload = json.dumps({"title": title, "body": "\n".join(lines),
                          "url": (os.environ.get("SITE_URL") or "./").strip(), "tag": "hessle-results"})
    contact = (os.environ.get("ALERTS_CONTACT") or "mailto:noreply@example.com").strip()
    sent = gone = failed = 0
    for s in subs:
        try:
            webpush(subscription_info={"endpoint": s["endpoint"], "keys": {"p256dh": s["p256dh"], "auth": s["auth"]}},
                    data=payload, vapid_private_key=os.environ["VAPID_PRIVATE_KEY"].strip(),
                    vapid_claims={"sub": contact}, ttl=12 * 3600, timeout=20)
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
        except Exception:
            failed += 1
    print(f"Result alerts: sent to {sent} of {len(subs)} subscriber(s)" + (f", removed {gone} no longer in use" if gone else "")
          + (f", {failed} failed" if failed else "") + ". Message: " + " | ".join(lines))


if __name__ == "__main__":
    main()

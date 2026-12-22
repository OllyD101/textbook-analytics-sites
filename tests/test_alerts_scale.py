"""Notifications at scale: every sign-up is read (Supabase hands out 1,000 rows at a time), sends go out side by side,
a slow run stops in time, and a live alert cut off mid-send isn't sent again to everyone.

    python3 -m pytest tests/test_alerts_scale.py -q
"""
import os
import sys
import threading
import time
import types

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), "pipeline"))
import livescore as ls  # noqa: E402
import notify  # noqa: E402


def _env(monkeypatch):
    for k in ("SUPABASE_URL", "SUPABASE_SERVICE_KEY", "VAPID_PRIVATE_KEY"):
        monkeypatch.setenv(k, "x")


def _fake_push(monkeypatch, delay=0.0, seen=None):
    mod = types.ModuleType("pywebpush")
    class WebPushException(Exception):
        pass
    lock = threading.Lock()
    def webpush(subscription_info, **kw):
        time.sleep(delay)
        with lock:
            if seen is not None:
                seen.append(subscription_info["endpoint"])
    mod.webpush, mod.WebPushException = webpush, WebPushException
    monkeypatch.setitem(sys.modules, "pywebpush", mod)


def _list(n):
    return [{"endpoint": f"https://push.example/{i}", "p256dh": "k", "auth": "a", "prefs": None} for i in range(n)]


def test_every_sign_up_is_read_past_the_first_thousand(monkeypatch):
    rows, asked = _list(2345), []
    def fake(method, path, body=None):
        asked.append(path)
        off = int(path.split("offset=")[1].split("&")[0])
        return rows[off:off + 1000]
    monkeypatch.setattr(notify, "_supabase", fake)
    assert len(notify.all_subscriptions("endpoint,p256dh,auth,prefs")) == 2345
    assert len(asked) == 3 and all("limit=1000" in a and "order=endpoint" in a for a in asked)


def test_sends_go_out_side_by_side(monkeypatch):
    _env(monkeypatch)
    seen = []
    _fake_push(monkeypatch, delay=0.2, seen=seen)
    monkeypatch.setattr(notify, "all_subscriptions", lambda cols: _list(60))
    t0 = time.time()
    msg = notify.push_all("t", "b", "https://site/")
    assert time.time() - t0 < 3                      # one at a time would take 12 s
    assert msg.startswith("sent to 60 of 60") and len(seen) == 60


def test_a_slow_run_stops_in_time_and_says_so(monkeypatch):
    _env(monkeypatch)
    _fake_push(monkeypatch, delay=0.3)
    monkeypatch.setattr(notify, "all_subscriptions", lambda cols: _list(200))
    monkeypatch.setattr(notify, "SEND_BUDGET_S", 0.5)
    t0 = time.time()
    msg = notify.push_all("t", "b", "https://site/")
    assert time.time() - t0 < 3
    assert "ran out of time" in msg


def test_a_live_alert_is_claimed_before_sending(monkeypatch):
    """If the job is killed while sending, the next check must not send the same wicket to everyone again."""
    fixtures = os.path.join(HERE, "fixtures")
    stale = {"status": "live", "innings": [], "chase": None}
    order = []
    monkeypatch.setattr(ls, "previous", lambda keys: {k: stale for k in keys if k.endswith("|1st")})
    monkeypatch.setattr(ls, "save", lambda rows: "saved")
    monkeypatch.setattr(ls, "save_alerted", lambda rows: order.extend(("claim", r["team"]) for r in rows))
    def killed(g, evs):
        order.append(("send", g["team"]))
        raise KeyboardInterrupt   # the job timed out mid-send
    monkeypatch.setattr(ls, "notify", killed)
    monkeypatch.setattr(sys, "argv", ["livescore", "--fixtures", fixtures, "--date", "2026-04-25"])
    try:
        ls.main()
    except KeyboardInterrupt:
        pass
    assert order[:2] == [("claim", "1st"), ("send", "1st")]


def test_a_failed_live_alert_is_put_back_for_the_next_check(monkeypatch):
    fixtures = os.path.join(HERE, "fixtures")
    stale = {"status": "live", "innings": [], "chase": None}
    put_back = []
    monkeypatch.setattr(ls, "previous", lambda keys: {k: stale for k in keys if k.endswith("|1st")})
    monkeypatch.setattr(ls, "save", lambda rows: "saved")
    monkeypatch.setattr(ls, "save_alerted", lambda rows: None)
    monkeypatch.setattr(ls, "restore_alerted", lambda key, value: put_back.append((key.split("|")[-1], value)))
    monkeypatch.setattr(ls, "notify", lambda g, evs: (False, "couldn't read the sign-up list"))
    monkeypatch.setattr(sys, "argv", ["livescore", "--fixtures", fixtures, "--date", "2026-04-25"])
    ls.main()
    assert put_back == [("1st", stale)]


def test_no_alert_goes_out_when_it_could_not_be_claimed(monkeypatch):
    """Claiming failed for a passing reason: hold the alert for the next check, or it goes out twice. With no 'alerted'
    column at all (the SQL not run yet) alerts still go, as before."""
    import io
    import urllib.error
    import urllib.request
    import livescore as ls
    monkeypatch.setenv("SUPABASE_URL", "https://x.test"); monkeypatch.setenv("SUPABASE_SERVICE_KEY", "k")
    def fail(code):
        def go(*a, **k):
            raise urllib.error.HTTPError("u", code, "no", {}, io.BytesIO(b""))
        return go
    monkeypatch.setattr(urllib.request, "urlopen", fail(503))
    assert ls.save_alerted([{"key": "a"}]) is False
    monkeypatch.setattr(urllib.request, "urlopen", fail(400))
    assert ls.save_alerted([{"key": "a"}]) is True


def test_a_passing_fault_never_sends_to_people_who_opted_out(monkeypatch):
    import notify
    for k in ("SUPABASE_URL", "SUPABASE_SERVICE_KEY", "VAPID_PRIVATE_KEY"):
        monkeypatch.setenv(k, "x")
    asked = []
    def subs(cols):
        asked.append(cols)
        raise TimeoutError("slow")
    monkeypatch.setattr(notify, "all_subscriptions", subs)
    monkeypatch.setitem(__import__("sys").modules, "pywebpush", type("P", (), {"webpush": None, "WebPushException": Exception}))
    assert notify.push_all("t", "b", "./").startswith("couldn't read the sign-up list")
    assert len(asked) == 1

"""Notifications at scale: every sign-up is read (Supabase hands out 1,000 rows at a time), sends go out side by side,
a slow run stops in time, and a live alert cut off mid-send isn't sent again to everyone.

    python3 -m pytest tests/test_alerts_scale.py -q
"""
import json
import os
import sys
import threading
import time
import types
import urllib.parse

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
    return [{"endpoint": f"https://fcm.googleapis.com/fcm/send/{i}", "p256dh": "k", "auth": "a", "prefs": None} for i in range(n)]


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


def test_made_up_addresses_are_never_contacted_and_cannot_hold_up_real_phones(monkeypatch, capsys):
    """Anyone can call the sign-up function: 800 addresses that aren't a phone's used to use up all the time there was."""
    _env(monkeypatch)
    seen = []
    _fake_push(monkeypatch, delay=0.02, seen=seen)
    fakes = [{"endpoint": e, "p256dh": "k", "auth": "a", "prefs": None} for i in range(200) for e in (
        f"https://a{i}.slow.example/x", f"https://fcm.googleapis.com.evil{i}.example/x", f"https://evil.example/https://fcm.googleapis.com/{i}", f"https://fcm.googleapis.com@evil{i}.example/x")]
    monkeypatch.setattr(notify, "all_subscriptions", lambda cols: fakes + _list(100))
    assert notify.push_all("t", "b", "https://site/").startswith("sent to 100 of 100")
    assert len(seen) == 100 and all(e.startswith("https://fcm.googleapis.com/fcm/") for e in seen)
    assert "aren't a known notification service" in capsys.readouterr().out


def test_every_real_service_is_on_the_list_here_and_in_the_database():
    for host in ("fcm.googleapis.com", "web.push.apple.com", "updates.push.services.mozilla.com", "wns2-par02p.notify.windows.com", "jmt17.google.com"):
        assert notify.PUSH_SERVICES.match(f"https://{host}/abc"), host
    sql = open(os.path.join(os.path.dirname(HERE), "alerts", "push_setup.sql"), encoding="utf-8").read()
    assert "'^" + notify.PUSH_SERVICES.pattern + "'" in sql


def _flaky(monkeypatch, bad):
    """A push service where the endpoints in bad fail that many times first."""
    mod = types.ModuleType("pywebpush")
    class WebPushException(Exception):
        pass
    def webpush(subscription_info, **kw):
        e = subscription_info["endpoint"]
        if bad.get(e, 0) > 0:
            bad[e] -= 1
            raise TimeoutError("slow")
    mod.webpush, mod.WebPushException = webpush, WebPushException
    monkeypatch.setitem(sys.modules, "pywebpush", mod)


def test_a_failed_send_gets_a_second_go_and_an_address_that_never_works_comes_off(monkeypatch):
    _env(monkeypatch)
    subs = [dict(s, fails=f) for s, f in zip(_list(6), (0, 0, 2, 4, 0, 0))]
    ends = [s["endpoint"] for s in subs]
    _flaky(monkeypatch, {ends[0]: 1, ends[1]: 9, ends[3]: 9})
    monkeypatch.setattr(notify, "all_subscriptions", lambda cols: subs)
    calls = []
    monkeypatch.setattr(notify, "_supabase", lambda method, path, body=None: calls.append((method, urllib.parse.unquote(path.split("eq.")[1]), body)))
    assert notify.push_all("t", "b", "https://site/").startswith("sent to 4 of 6 subscriber(s), 2 failed (slow)")
    assert sorted(calls, key=str) == sorted([("PATCH", ends[1], {"fails": 1}), ("DELETE", ends[3], None), ("PATCH", ends[2], {"fails": 0})], key=str)


def test_when_nothing_gets_through_nobody_is_blamed(monkeypatch):
    _env(monkeypatch)
    subs = [dict(s, fails=4) for s in _list(5)]
    _flaky(monkeypatch, {s["endpoint"]: 9 for s in subs})
    monkeypatch.setattr(notify, "all_subscriptions", lambda cols: subs)
    calls = []
    monkeypatch.setattr(notify, "_supabase", lambda *a: calls.append(a))
    msg = notify.push_all("t", "b", "https://site/")
    assert msg.startswith("sent to 0 of 5 subscriber(s), 5 failed") and not calls and not notify.delivered(msg)


def test_an_alert_list_without_the_new_column_still_works(monkeypatch):
    _env(monkeypatch)
    seen = []
    _fake_push(monkeypatch, seen=seen)
    class Bad(Exception):
        code = 400
    def subs(cols):
        if "fails" in cols:
            raise Bad()
        return [dict(s, prefs={"results": False}) if i == 0 else s for i, s in enumerate(_list(3))]
    monkeypatch.setattr(notify, "all_subscriptions", subs)
    msg = notify.push_all(None, None, "./", build=lambda p: ("t", "b") if p["results"] else None)
    assert msg.startswith("sent to 2 of 3") and len(seen) == 2


def test_results_that_reached_nobody_are_kept_and_tried_again(monkeypatch, tmp_path):
    _env(monkeypatch)
    from datetime import date, timedelta
    day = lambda n: (date.today() - timedelta(days=n)).isoformat()
    game = lambda n, xi: {"date": day(n), "team": xi, "result": "W", "icon": "W", "headline": f"{xi} XI beat X", "margin": "by 5 runs", "score": "1", "motm": ""}
    monkeypatch.setattr(notify, "HERE", str(tmp_path)); monkeypatch.setattr(notify, "UNSENT", str(tmp_path / "unsent_results.json"))
    monkeypatch.setattr(sys, "argv", ["notify.py"])
    new, sent = tmp_path / "new_results.json", []
    new.write_text(json.dumps([game(0, "1st")]))
    monkeypatch.setattr(notify, "push_all", lambda *a, **k: "couldn't read the sign-up list (down).")
    notify.main()
    assert [g["team"] for g in json.loads((tmp_path / "unsent_results.json").read_text())] == ["1st"]
    new.write_text(json.dumps([game(0, "2nd")]))
    def works(*a, build=None, **k):
        sent.append(build(notify.prefs_of({}))[1]); return "sent to 3 of 3 subscriber(s). Message: x"
    monkeypatch.setattr(notify, "push_all", works)
    notify.main()
    assert "1st XI beat X" in sent[0] and "2nd XI beat X" in sent[0] and not (tmp_path / "unsent_results.json").exists()
    assert notify.waiting([game(9, "1st"), game(1, "3rd")]) == [game(1, "3rd")]      # last week's score isn't news


def test_result_alerts_only_cover_the_xis_you_follow(monkeypatch, tmp_path):
    _env(monkeypatch)
    from datetime import date
    game = lambda xi: {"date": date.today().isoformat(), "team": xi, "result": "W", "icon": "W", "headline": f"{xi} XI beat X", "margin": "by 5 runs", "score": "1", "motm": ""}
    monkeypatch.setattr(notify, "HERE", str(tmp_path)); monkeypatch.setattr(notify, "UNSENT", str(tmp_path / "unsent_results.json"))
    monkeypatch.setattr(sys, "argv", ["notify.py"])
    (tmp_path / "new_results.json").write_text(json.dumps([game("1st"), game("3rd")]))
    got = {}
    def push(*a, build=None, **k):
        for name, prefs in (("third", {"xis": ["3rd"]}), ("second", {"xis": ["2nd"]}), ("off", {"results": False})):
            got[name] = build(notify.prefs_of({"prefs": prefs}))
        return "sent to 1 of 3 subscriber(s). Message: x"
    monkeypatch.setattr(notify, "push_all", push)
    notify.main()
    text = " ".join(got["third"][:2])
    assert "3rd" in text and "1st" not in text and got["second"] is None and got["off"] is None

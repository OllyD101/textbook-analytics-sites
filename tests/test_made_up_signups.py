"""Made-up sign-ups come off the list, real phones earn their place, and a flood of fakes can't hide or hold up anyone.

    python3 -m pytest tests/test_made_up_signups.py -q
"""
import os
import sys
import types

import pytest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), "pipeline"))
import health  # noqa: E402
import notify  # noqa: E402

KEY = "BI5TO2-gv3tGJbswZnwB-2B--fi4qA_vWzAGKHAxh7Kjc-sdveAzGDZtBp-DpvWQAFPHNjPLBBshxV4ahsH0ALQ"   # a key a browser could make
AT = "https://fcm.googleapis.com/fcm/send/"


def row(name, ok=False, **kw):
    return dict({"endpoint": AT + name, "p256dh": KEY, "auth": "a", "prefs": None, "fails": 0, "ok_at": "2026-01-01" if ok else None, "fantasy_user": None}, **kw)


@pytest.fixture
def push(monkeypatch):
    """push(rows, how) -> (summary, who was tried in order, what was changed). how: name -> status code, or None for delivered."""
    for k in ("SUPABASE_URL", "SUPABASE_SERVICE_KEY", "VAPID_PRIVATE_KEY"):
        monkeypatch.setenv(k, "x")
    mod = types.ModuleType("pywebpush")

    class WebPushException(Exception):
        def __init__(self, code):
            super().__init__(f"status {code}")
            self.response = types.SimpleNamespace(status_code=code)

    def run(rows, how, **kw):
        tried, calls = [], []

        def webpush(subscription_info, **_):
            n = subscription_info["endpoint"].replace(AT, "")
            tried.append(n)
            code = how(n)
            if code:
                raise WebPushException(code)
        mod.webpush, mod.WebPushException = webpush, WebPushException
        monkeypatch.setitem(sys.modules, "pywebpush", mod)
        monkeypatch.setattr(notify, "WORKERS", 1)
        monkeypatch.setattr(notify, "all_subscriptions", lambda cols: rows)
        monkeypatch.setattr(notify, "_supabase", lambda m, p, body=None: calls.append((m, p.split("%2F")[-1], body)))
        return notify.push_all("t", "b", "https://site/", **kw), tried, calls
    return run


def test_a_first_notification_proves_a_phone(push):
    msg, _, calls = push([row("new", src="abc"), row("old", ok=True)], lambda n: None)
    assert msg.startswith("sent to 2 of 2")
    assert len(calls) == 1 and calls[0][:2] == ("PATCH", "new") and calls[0][2]["ok_at"] and calls[0][2]["src"] is None and calls[0][2]["fails"] == 0


def test_a_flood_of_fakes_is_cleared_and_waits_its_turn(push):
    rows = [row(f"fake{i}") for i in range(300)] + [row(f"real{i}", ok=True) for i in range(10)] + [row("justin")]
    msg, tried, calls = push(rows, lambda n: 403 if n.startswith("fake") else None)
    assert set(tried[:10]) == {f"real{i}" for i in range(10)}                    # phones known to be real go first
    assert sorted(c[1] for c in calls if c[0] == "DELETE") == sorted(f"fake{i}" for i in range(300))
    assert [c[1] for c in calls if c[0] == "PATCH"] == ["justin"]
    assert "cleared 300 that were never real phones" in msg and "failed" not in msg
    assert len(tried) == 311                                                    # a refused fake isn't tried twice


def test_a_real_phone_refused_once_is_only_counted(push):
    rows = [row(f"real{i}", ok=True) for i in range(5)]
    _, _, calls = push(rows, lambda n: 403 if n == "real2" else None)
    assert calls == [("PATCH", "real2", {"fails": 1})]


def test_nothing_is_cleared_when_our_own_key_is_wrong(push):
    rows = [row(f"new{i}") for i in range(20)] + [row(f"real{i}", ok=True) for i in range(5)]
    msg, _, calls = push(rows, lambda n: 403)
    assert calls == [] and not notify.delivered(msg)


def test_a_key_no_browser_could_make_is_cleared_even_with_nobody_else_to_ask(push):
    bad = "B" + "x" * 86
    msg, tried, calls = push([row(f"n{i}", p256dh=bad) for i in range(3)], lambda n: None)
    assert tried == [] and [c[0] for c in calls] == ["DELETE"] * 3 and "cleared 3" in msg
    _, tried, calls = push([row("real", ok=True, p256dh=bad)], lambda n: None)      # a phone that has had one is left to the usual counting
    assert tried == ["real"] and calls == []


def test_only_the_databases_word_ties_a_phone_to_a_team():
    p = notify.prefs_of(row("a", prefs={"fantasy": True, "fantasy_user": "someone-else"}))
    assert p["fantasy"] and p["fantasy_user"] is None
    assert notify.prefs_of(row("a", prefs={"fantasy": True}, fantasy_user="me"))["fantasy_user"] == "me"


def test_the_list_is_still_read_before_the_database_file_is_run_again(push, monkeypatch):
    class Bad(Exception):
        code = 400
    seen = []

    def subs(cols):
        seen.append(cols)
        if "ok_at" in cols:
            raise Bad()
        return [{k: v for k, v in row("a").items() if k not in ("ok_at", "fantasy_user")}]
    _, _, _ = push([], lambda n: None)
    monkeypatch.setattr(notify, "all_subscriptions", subs)
    assert notify.push_all("t", "b", "u").startswith("sent to 1 of 1") and len(seen) == 2


def test_the_check_only_acts_on_an_unusual_number(push, monkeypatch, capsys):
    sent = []
    monkeypatch.setattr(notify, "push_all", lambda *a, **k: sent.append(k) or "sent")
    monkeypatch.setattr(notify, "all_subscriptions", lambda cols: [row(f"n{i}") for i in range(200)] + [row("r", ok=True)])
    notify.check_new()
    assert not sent and "Nothing unusual" in capsys.readouterr().out
    monkeypatch.setattr(notify, "all_subscriptions", lambda cols: [row(f"n{i}") for i in range(201)] + [row("r", ok=True)])
    notify.check_new()
    k = sent[0]
    assert k["only"](row("x")) and not k["only"](row("x", ok=True))              # never a phone that's had one
    assert k["build"](notify.prefs_of(row("x")))[0] == "Hessle CC alerts are on"
    assert k["build"](notify.prefs_of(row("x", prefs={"xis": [], "fantasy": True})))[0] == "Fantasy reminders are on"
    assert "https" not in capsys.readouterr().out                                # numbers only, never addresses


def test_the_daily_check_says_when_it_isnt_coping():
    src = open(health.__file__, encoding="utf-8").read()
    assert "ok_at=is.null" in src and "someone may be adding made-up phones" in src

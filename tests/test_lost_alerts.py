"""Live alerts when something goes wrong for a moment: nothing is lost, and nothing is sent twice.

    python3 -m pytest tests/test_lost_alerts.py -q
"""
import copy
import os
import sys
import urllib.error
import urllib.parse
from datetime import date

import pytest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), "pipeline"))
import fantasy_notify  # noqa: E402
import livescore as ls  # noqa: E402
import notify  # noqa: E402
import pc_api  # noqa: E402


def score(runs, outs, fifty=False, status="live"):
    """The state of one game: Hessle batting, `outs` out."""
    card = [{"n": f"B{i}", "r": 5, "b": 9, "out": i < outs, "how": "b Smith"} for i in range(4)] + [{"n": "Star", "r": 52 if fifty else 40, "b": 60, "out": False, "how": ""}]
    return {"key": "24/04/2027|1st", "team": "1st", "opponent": "Welton", "status": status, "updated": "2027-04-24T14:00:00Z", "result": "Hessle CC - 1st XI - Won" if status == "result" else "",
            "innings": [{"us": True, "side": "Hessle", "runs": runs, "wkts": outs, "overs": "20.3", "card": card, "bowling": []}], "chase": None}


@pytest.fixture
def day(monkeypatch):
    """A match day against a stand-in for the database: Day.see(score) is one check, returning what was sent."""
    class Day:
        row, down, sent = None, False, []

        def see(self, r):
            Day.sent = []
            monkeypatch.setattr(ls, "summarise", lambda md, m, cfg, names=None: copy.deepcopy(r))
            ls.check(type("C", (), {"match_detail": lambda self, i: {"x": 1}})(), {}, date(2027, 4, 24), [{"id": 1}])
            return [t for _, t in Day.sent]

    def previous(keys):
        return None if Day.down else ({} if Day.row is None else {"24/04/2027|1st": copy.deepcopy(Day.row["alerted"] or Day.row["data"])})

    def save(rows):
        for r in rows:
            Day.row = {"data": copy.deepcopy(r), "alerted": Day.row and Day.row["alerted"]}
        return "saved"
    monkeypatch.setattr(ls, "previous", previous); monkeypatch.setattr(ls, "save", save)
    monkeypatch.setattr(ls, "save_alerted", lambda rows: [Day.row.update(alerted=copy.deepcopy(r)) for r in rows] and None)
    monkeypatch.setattr(ls, "notify", lambda g, evs: (Day.sent.extend(evs), (True, "sent to 1 of 1 subscriber(s)"))[1])
    ls._PREV_DATA.clear(); ls._PREV_WCH.clear()
    yield Day()
    ls._PREV_DATA.clear(); ls._PREV_WCH.clear()


def test_a_fifty_is_said_once(day):
    day.see(score(80, 1))
    assert day.see(score(92, 1, fifty=True)) == ["50 for Star off 60 balls \U0001f44f"]
    assert day.see(score(95, 1, fifty=True)) == [] == day.see(score(99, 1, fifty=True))


@pytest.mark.parametrize("news, words", [(score(90, 2), "Wicket: B1"), (score(150, 2, status="result"), "Hessle won")])
def test_news_waits_when_the_last_score_cannot_be_read(day, news, words):
    day.see(score(80, 1)); day.down = type(day).down = True
    assert day.see(news) == []
    type(day).down = False; del day.down
    assert any(words in t for t in day.see(news))
    assert day.see(news) == []


def test_a_reply_with_no_innings_changes_nothing_and_repeats_nothing(day):
    day.see(score(80, 1)); day.see(score(90, 3))
    blank = dict(score(0, 0), innings=[], status="not started")
    assert day.see(blank) == [] and type(day).row["data"]["innings"][0]["runs"] == 90      # the page keeps the last score
    assert day.see(score(91, 3)) == []
    assert day.see(score(91, 4))[0].startswith("Wicket: B3")


def test_unreadable_is_not_the_same_as_a_new_game(monkeypatch):
    import time
    monkeypatch.setenv("SUPABASE_URL", "https://x.supabase.co"); monkeypatch.setenv("SUPABASE_SERVICE_KEY", "k"); monkeypatch.setattr(time, "sleep", lambda s: None)
    tries = []

    def boom(req, timeout=0):
        tries.append(1); raise urllib.error.URLError("down")
    monkeypatch.setattr(ls.urllib.request, "urlopen", boom)
    assert ls.previous(["g"]) is None and len(tries) == 3


def test_a_match_day_notification_that_reaches_nobody_is_tried_again_and_then_turns_red(monkeypatch):
    import time
    import fixtures
    monkeypatch.setattr(time, "sleep", lambda s: None); monkeypatch.setattr(notify, "known_opponents", lambda: [])
    monkeypatch.setattr(fixtures, "load", lambda: ([{"date": date(2027, 4, 24), "xi": "1st", "opponent": "Welton", "venue": "H", "time": ""}], []))
    said = ["couldn't read the sign-up list (x).", "sent to 5 of 5 subscriber(s). Message: x"]
    monkeypatch.setattr(notify, "push_all", lambda *a, **k: said.pop(0))
    notify.send_gameday(date(2027, 4, 24)); assert said == []
    said += ["sent to 0 of 5 subscriber(s), 5 failed (500: x). Message: x"] * 3
    with pytest.raises(SystemExit) as e:
        notify.send_gameday(date(2027, 4, 24))
    assert e.value.code == 1 and said == []


def test_each_fantasy_reminder_goes_once(monkeypatch):
    from datetime import datetime, timedelta, timezone
    now = datetime(2027, 4, 24, 9, tzinfo=timezone.utc)
    recorded, sent = set(), []

    def db(method, path, body=None):
        if "fantasy_notices" in path:
            if method == "GET":
                return [1] if recorded else []
            recorded.add(1); return None
        return [{"gw": "2027-04-24", "season": 2027, "deadline": (now + timedelta(hours=2)).isoformat()}] if "gameweeks" in path else []
    monkeypatch.setattr(fantasy_notify, "_supabase", db); monkeypatch.setattr(fantasy_notify, "_games_that_weekend", lambda gw: True)
    monkeypatch.setattr(fantasy_notify, "push_all", lambda *a, **k: sent.append(1) or "sent to 1 of 1 subscriber(s). Message: x")
    fantasy_notify.deadline(now); fantasy_notify.deadline(now + timedelta(hours=1))
    assert sent == [1]


def test_a_long_league_is_read_in_full(monkeypatch):
    rows = [{"n": i} for i in range(2300)]

    def db(method, path, body=None):
        q = dict(x.split("=") for x in path.split("?")[1].split("&"))
        return rows[int(q["offset"]):int(q["offset"]) + min(1000, int(q["limit"]))]
    monkeypatch.setattr(fantasy_notify, "_supabase", db)
    assert fantasy_notify._all("t?order=n") == rows


@pytest.mark.parametrize("reply", [b"null", b"[]", b"<html>busy</html>", b""])
def test_an_empty_play_cricket_reply_is_a_failure_and_never_shows_the_key(monkeypatch, reply):
    class R:
        def read(self): return reply
        def __enter__(self): return self
        def __exit__(self, *a): return False
    monkeypatch.setattr(pc_api.time, "sleep", lambda s: None)
    monkeypatch.setattr(pc_api.urllib.request, "urlopen", lambda req, timeout=0: R())
    with pytest.raises(pc_api.PlayCricketError) as e:
        pc_api.PlayCricketClient("SECRETKEY").match_detail(1)
    assert "SECRETKEY" not in str(e.value)

    def boom(req, timeout=0):
        raise urllib.error.HTTPError(req.full_url, 500, "x " + req.full_url, {}, None)
    monkeypatch.setattr(pc_api.urllib.request, "urlopen", boom)
    with pytest.raises(pc_api.PlayCricketError) as e:
        pc_api.PlayCricketClient("SECRETKEY").matches(1, 2027)
    assert "SECRETKEY" not in str(e.value)

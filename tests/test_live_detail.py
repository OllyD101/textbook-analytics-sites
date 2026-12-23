"""Live card detail (pipeline/livescore.py): boundaries, fielders, overs, team sheet, site names.

    python -m pytest tests/test_live_detail.py -q
"""
import copy
import json
import os
import pytest
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(REPO, "pipeline"))
from test_livescore_calendar import CFG, LIST, MD   # noqa: E402
import livescore as ls                               # noqa: E402
from transform import Names                          # noqa: E402

MD_FULL = MD
ROW = next(m for m in LIST if m["id"] == 500001)


def _names():
    km = json.load(open(os.path.join(REPO, "pipeline", "key_map.json")))
    base = json.load(open(os.path.join(HERE, "baseline_data.json")))
    players = set()
    for ds, col in (("batting", "Batter"), ("bowling", "Bowler"), ("fielding", "Fielder"), ("keeping", "Keeper")):
        players |= {r[km[col]] for r in base.get(ds, []) if km[col] in r}
    return Names(set(), players, {"opponents": {}, "players": {}}, {})


def test_card_keeps_boundaries_fielders_and_site_names():
    g = ls.summarise(MD_FULL, ROW, CFG, names=_names())
    b0 = g["innings"][0]["card"][0]
    assert {"pid", "site", "f4", "s6", "bowler", "fielder", "ho"} <= set(b0)
    assert all("o" in w and "m" in w and "site" in w for w in g["innings"][1]["bowling"])
    assert g["sheet"] and g["sheet"][0]["n"] and all(isinstance(p["wk"], bool) for p in g["sheet"])


def test_unresolved_name_has_no_site_and_adds_no_players():
    md = copy.deepcopy(MD_FULL); md["innings"][0]["bat"][0].update({"batsman_name": "Zz Nobody", "batsman_id": "999999999"})
    names = _names()
    assert ls.summarise(md, ROW, CFG, names=names)["innings"][0]["card"][0]["site"] is None
    assert not names.new_players and "999999999" not in names.by_id


def test_without_names_still_works():
    g = ls.summarise(MD_FULL, ROW, CFG)
    assert "site" not in g["innings"][0]["card"][0] or g["innings"][0]["card"][0]["site"] is None


def test_known_player_resolves_and_values():
    g = ls.summarise(MD_FULL, ROW, CFG, names=_names())
    assert g["innings"][0]["card"][0]["site"] == "Joe Hudson" and g["innings"][0]["card"][0]["pid"] == "900000"
    assert g["innings"][0]["card"][0]["ho"] == "b"
    w = g["innings"][1]["bowling"][0]
    assert w["o"] == "5" and w["m"] == 1 and w["pid"] == "900006"
    assert [p["n"] for p in g["sheet"]][:2] == ["Abdullah Zubair", "Alex Waterson"] and sum(p["wk"] for p in g["sheet"]) == 1


def test_empty_sheet():
    md = copy.deepcopy(MD_FULL); md["players"] = []
    assert ls.summarise(md, ROW, CFG)["sheet"] == []


def test_opposition_rows_never_get_a_site_name():
    md = copy.deepcopy(MD_FULL)
    md["innings"][1]["bat"][0].update({"batsman_name": "Joe Hudson", "batsman_id": "1"})        # opposition namesake
    md["innings"][0]["bowl"] = [{"bowler_name": "Joe Hudson", "bowler_id": "2", "overs": "3", "maidens": "0", "runs": "9", "wickets": "1"}]
    g = ls.summarise(md, ROW, CFG, names=_names())
    assert g["innings"][1]["card"][0]["site"] is None and g["innings"][1]["card"][0]["pid"] == "1"
    assert g["innings"][0]["bowling"][0]["site"] is None and g["innings"][0]["bowling"][0]["pid"] == "2"
    assert g["innings"][1]["bowling"][0]["site"]            # Hessle bowler still resolves


def test_pc_players_follows_aliases_and_skips_placeholders():
    import run
    state = {"players": {"1": "Steve Cooper", "2": "T.B.C"}}
    aliases = {"players": {"Steve Cooper": "Steven Cooper", "T.B.C": "Unsure"}}
    assert run.pc_players(state, aliases) == {"1": "Steven Cooper"}


def test_alert_baseline_prefers_alerted():
    a, b = {"v": "data"}, {"v": "alerted"}
    assert ls.alert_baseline({"data": a, "alerted": b}) is b
    assert ls.alert_baseline({"data": a, "alerted": None}) is a
    assert ls.alert_baseline({"data": a}) is a


class _Resp:
    def __init__(self, body=b"[]"): self.body = body
    def read(self): return self.body
    def __enter__(self): return self
    def __exit__(self, *a): return False


def _env(monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "https://x.supabase.co"); monkeypatch.setenv("SUPABASE_SERVICE_KEY", "k")


def test_previous_reads_alerted_and_falls_back_to_data(monkeypatch):
    import urllib.error
    _env(monkeypatch)
    seen = []
    def ok(req, timeout=0):
        seen.append(req.full_url)
        return _Resp(json.dumps([{"game_key": "g1", "data": {"n": 1}, "alerted": {"n": 0}},
                                 {"game_key": "g2", "data": {"n": 2}, "alerted": None}]).encode())
    monkeypatch.setattr(ls.urllib.request, "urlopen", ok)
    assert ls.previous(["g1", "g2"]) == {"g1": {"n": 0}, "g2": {"n": 2}}
    assert "alerted" in seen[0]

    seen.clear()
    def old_schema(req, timeout=0):          # alerted column not created yet
        seen.append(req.full_url)
        if "alerted" in req.full_url:
            raise urllib.error.HTTPError(req.full_url, 400, "column does not exist", {}, None)
        return _Resp(json.dumps([{"game_key": "g1", "data": {"n": 1}}]).encode())
    monkeypatch.setattr(ls.urllib.request, "urlopen", old_schema)
    assert ls.previous(["g1"]) == {"g1": {"n": 1}}
    assert len(seen) == 2 and "alerted" not in seen[1]


def test_save_never_writes_alerted_and_save_alerted_patches_only_alerted(monkeypatch):
    _env(monkeypatch)
    calls = []
    monkeypatch.setattr(ls.urllib.request, "urlopen", lambda req, timeout=0: calls.append(req) or _Resp())
    row = {"key": "01/01/2027|1", "updated": "2027-01-01T12:00:00Z", "team": 1}
    ls.save([row])
    assert set(json.loads(calls[-1].data)[0]) == {"game_key", "data", "updated_at"}
    calls.clear()
    ls.save_alerted([row])
    req = calls[0]
    assert req.method == "PATCH" and json.loads(req.data) == {"alerted": row}
    assert "game_key=eq." in req.full_url


def test_delivered_classification():
    assert ls.delivered("sent to 3 of 3 subscriber(s). Message: x")
    assert ls.delivered("sent to 2 of 3 subscriber(s), 1 failed (500: x). Message: x")
    assert ls.delivered("sent to 0 of 0 subscriber(s). Message: x")
    assert ls.delivered("not set up yet - nothing sent.")
    assert ls.delivered("pywebpush isn't installed - nothing sent.")
    assert not ls.delivered("couldn't read the sign-up list (boom). Has alerts/push_setup.sql been run?")
    assert not ls.delivered("sent to 0 of 2 subscriber(s), 2 failed (500: x). Message: x")
    assert not ls.delivered("sent to 0 of 900 subscriber(s), ran out of time with 900 not reached. Message: x")


def test_save_alerted_prints_one_failure_line_per_run(monkeypatch, capsys):
    import urllib.error
    _env(monkeypatch)
    def boom(req, timeout=0): raise urllib.error.HTTPError(req.full_url, 400, "column does not exist", {}, None)
    monkeypatch.setattr(ls.urllib.request, "urlopen", boom)
    ls.save_alerted([{"key": "a"}, {"key": "b"}])
    assert capsys.readouterr().out.count("live_alert_snapshot.sql") == 1


def test_main_advances_alerted_only_when_delivered(monkeypatch):
    fixtures = os.path.join(HERE, "fixtures")
    stale = {"status": "live", "innings": [], "chase": None}     # 1st XI: now a result, so there is an event; 2nd XI: first sight, none
    outcome = {}
    def run(ok):
        advanced = []
        monkeypatch.setattr(ls, "previous", lambda keys: {k: stale for k in keys if k.endswith("|1st")})
        monkeypatch.setattr(ls, "save", lambda rows: "saved")
        monkeypatch.setattr(ls, "notify", lambda g, evs: (ok, "msg"))
        monkeypatch.setattr(ls, "save_alerted", lambda rows: advanced.extend(r["team"] for r in rows))
        monkeypatch.setattr(ls, "restore_alerted", lambda key, value: advanced.remove(key.split("|")[-1]))
        monkeypatch.setattr(sys, "argv", ["livescore", "--fixtures", fixtures, "--date", "2026-04-25"])
        ls.main()
        return sorted(advanced)
    assert run(False) == ["2nd"]            # delivery failed: the game with events is claimed then put back; the quiet one advances
    assert run(True) == ["1st", "2nd"]      # delivered: both advance


def test_main_survives_names_failing(monkeypatch, capsys):
    """Building the site's names can fail (a broken data.json, state.json): the live job still saves, just without site names."""
    saved, seen = [], []
    def boom(cfg):
        raise ValueError("bad data.json")
    real = ls.summarise
    monkeypatch.setattr(ls, "_names", boom)
    monkeypatch.setattr(ls, "summarise", lambda md, m, cfg, names=None: seen.append(names) or real(md, m, cfg, names=names))
    monkeypatch.setattr(ls, "previous", lambda keys: {})
    monkeypatch.setattr(ls, "save", lambda rows: saved.extend(rows) or "saved")
    monkeypatch.setattr(ls, "save_alerted", lambda rows: None)
    monkeypatch.setattr(sys, "argv", ["livescore", "--fixtures", os.path.join(HERE, "fixtures"), "--date", "2026-04-25"])
    ls.main()
    assert saved and seen and all(n is None for n in seen)
    assert "bad data.json" in capsys.readouterr().out


# ---- pipeline/measure_live.py: Play-Cricket freshness measurement ----
import measure_live as ml   # noqa: E402
from datetime import datetime, timedelta, timezone   # noqa: E402


def _rows(*secs):
    t0 = datetime(2027, 4, 24, 13, 0, 0, tzinfo=timezone.utc)
    return [{"time": ml._iso(t0 + timedelta(seconds=s)), "overs": "1.0", "runs": 1, "wickets": 0} for s in secs]


def test_summary_gaps():
    s = ml.summary(_rows(0, 30, 90))   # gaps 30 and 60
    assert s["median_gap_s"] == 45
    assert s["p90_gap_s"] == pytest.approx(57)   # linear interpolation: 30 + 0.9 * 30
    none = {"median_gap_s": None, "p90_gap_s": None}
    assert ml.summary(_rows(0)) == none
    assert ml.summary(_rows(0, 30)) == none   # one gap is not enough to decide on
    assert "Not enough" in ml.decision(ml.summary(_rows(0, 30)))


def test_decision_rule():
    assert "worth building" in ml.decision({"median_gap_s": 60, "p90_gap_s": 90})
    assert "faster live feed" in ml.decision({"median_gap_s": 60, "p90_gap_s": 90}) and "Task" not in ml.decision({"median_gap_s": 60, "p90_gap_s": 90})
    assert "poll every 60 s" in ml.decision({"median_gap_s": 61, "p90_gap_s": 90})
    assert "Not enough" in ml.decision({"median_gap_s": None, "p90_gap_s": None})


class _Seq:
    """match_detail returns the saved detail with the latest innings changed step by step."""
    def __init__(self, steps):
        self.steps, self.n = steps, 0

    def match_detail(self, _id):
        overs, runs, wkts = self.steps[min(self.n, len(self.steps) - 1)]
        self.n += 1
        md = copy.deepcopy(MD_FULL)
        md["innings"] = md["innings"][:1]
        md["innings"][0].update({"overs": overs, "runs": str(runs), "wickets": str(wkts)})
        return md


def _clock():
    t = {"now": datetime(2027, 4, 24, 13, 0, 0, tzinfo=timezone.utc), "slept": 0}

    def sleep(s):
        t["now"] += timedelta(seconds=s); t["slept"] += s
    return (lambda: t["now"]), sleep, t


def test_poll_logs_only_changes_without_sleeping():
    now, sleep, t = _clock()
    # polls at 0,15,30,45,60 s: baseline, same, new ball, same, new run+wicket
    client = _Seq([("10.0", 40, 1), ("10.0", 40, 1), ("10.1", 41, 1), ("10.1", 41, 1), ("10.2", 41, 2)])
    seen = []
    rows = ml.poll(client, 1, minutes=1, every=15, now=now, sleep=sleep, on_row=seen.append)
    assert rows == seen
    assert [(r["overs"], r["runs"], r["wickets"], r["innings"]) for r in rows] == [("10.1", 41, 1, 1), ("10.2", 41, 2, 1)]
    assert [r["time"] for r in rows] == ["2027-04-24T13:00:30Z", "2027-04-24T13:01:00Z"]
    assert t["slept"] == 60 and ml.summary(rows)["median_gap_s"] is None   # one gap only


def test_new_innings_is_rebaselined_and_break_gap_excluded():
    now, sleep, _ = _clock()

    class TwoInns:
        steps = [(1, "10.0", 40, 1), (1, "10.1", 41, 1), (1, "10.2", 42, 1), (2, "0.0", 0, 0), (2, "0.1", 1, 0), (2, "0.2", 2, 0)]
        n = 0
        def match_detail(self, _id):
            k, overs, runs, wkts = self.steps[min(self.n, 5)]; self.n += 1
            md = copy.deepcopy(MD_FULL)
            md["innings"] = [copy.deepcopy(md["innings"][0]) for _ in range(k)]
            md["innings"][-1].update({"overs": overs, "runs": str(runs), "wickets": str(wkts)})
            return md
    rows = ml.poll(TwoInns(), 1, minutes=1.25, every=15, now=now, sleep=sleep)
    # the drop to 0.0 at the start of innings 2 is not a change; 2 changes in each innings
    assert [(r["innings"], r["overs"]) for r in rows] == [(1, "10.1"), (1, "10.2"), (2, "0.1"), (2, "0.2")]
    assert ml.summary(rows) == {"median_gap_s": 15, "p90_gap_s": 15}   # no gap across the break


def test_poll_survives_a_failed_request_and_no_innings():
    now, sleep, _ = _clock()

    class Flaky:
        n = 0
        def match_detail(self, _id):
            Flaky.n += 1
            if Flaky.n == 1:
                raise ml.PlayCricketError("boom")
            return {"innings": []} if Flaky.n == 2 else _Seq([("1.0", 2, 0)]).match_detail(_id)
    assert ml.poll(Flaky(), 1, minutes=1, every=15, now=now, sleep=sleep) == []


def test_append_rows_writes_header_once(tmp_path):
    p = str(tmp_path / "sub" / "f.csv")
    ml.append_rows(_rows(0), p); ml.append_rows(_rows(30), p)
    lines = open(p).read().splitlines()
    assert lines[0] == "time,overs,runs,wickets,innings" and len(lines) == 3


def test_cli_offline_with_fixtures(tmp_path, capsys):
    out = str(tmp_path / "f.csv")
    ml.main(["--match-id", "500001", "--fixtures", os.path.join(HERE, "fixtures"), "--minutes", "0.01", "--every", "0.2", "--out", out])
    txt = capsys.readouterr().out
    assert "0 changes logged" in txt and "Not enough changes" in txt and not os.path.exists(out)

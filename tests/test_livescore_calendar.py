"""Live scores (pipeline/livescore.py) and the fixtures calendar (pipeline/fixtures_calendar.py), offline:
- a game is read correctly before the start, batting first, at the innings break, mid-chase and at the result
- the calendars are valid iCalendar files with every game, per XI, and aren't rewritten when nothing changed

    python tests/test_livescore_calendar.py
"""
import copy
import json
import os
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(REPO, "pipeline"))
import livescore as ls          # noqa: E402
import fixtures_calendar as fc  # noqa: E402
from run import load_json       # noqa: E402

CFG = load_json(os.path.join(REPO, "pipeline", "config.json"))
FIX = os.path.join(HERE, "fixtures")
LIST = json.load(open(os.path.join(FIX, "matches_2026.json")))["matches"]
MD = json.load(open(os.path.join(FIX, "match_500001.json")))["match_details"][0]   # Hessle 1st XI (home) v Walkington


def _stage(n_inns, cut_overs=None, result=False):
    md = copy.deepcopy(MD)
    md["result"] = "W" if result else ""; md["result_description"] = "Walkington won by 8 wickets" if result else ""
    md["innings"] = md["innings"][:n_inns]
    if cut_overs is not None and md["innings"]:
        last = md["innings"][-1]
        last.update({"runs": "61", "wickets": "2", "overs": cut_overs})
        for b in last["bat"]:
            b["how_out"] = "did not bat"; b["runs"] = "0"; b["balls"] = "0"
        last["bat"][0].update({"how_out": "not out", "runs": "34", "balls": "40"})
        last["bat"][1].update({"how_out": "not out", "runs": "12", "balls": "9"})
    return md


def t_live_states():
    row = dict(next(m for m in LIST if m["id"] == 500001), no_of_overs="45")
    s0 = ls.summarise(_stage(0), row, CFG)
    s1 = ls.summarise(_stage(1, "18.3"), row, CFG)
    s2 = ls.summarise(_stage(1), row, CFG)
    s3 = ls.summarise(_stage(2, "15.0"), row, CFG)
    s4 = ls.summarise(_stage(2, result=True), row, CFG)
    assert s0["status"] == "not started", s0["status"]
    assert s1["status"] == "live" and s1["innings"][0]["runs"] == 61 and [b["name"] for b in s1["innings"][0]["batters"]] == [MD["innings"][0]["bat"][0]["batsman_name"], MD["innings"][0]["bat"][1]["batsman_name"]], s1
    assert s2["status"] == "innings break", s2["status"]            # 1st innings all out, 2nd not begun
    assert s3["status"] == "live" and s3["chase"]["target"] == 135 and s3["chase"]["need"] == 74 and s3["chase"]["balls_left"] == 45 * 6 - 90, s3["chase"]
    assert s4["status"] == "result" and s4["result"].startswith("Walkington"), s4
    assert s1["team"] == "1st" and s1["home"] and s1["opponent"].startswith("Walkington") and s1["key"] == "25/04/2026|1st"
    return "not started -> batting -> innings break -> chase (need 74 off 180) -> result"


def t_live_moments():
    row = dict(next(m for m in LIST if m["id"] == 500001), no_of_overs="45")
    a = ls.summarise(_stage(1, "18.3"), row, CFG)                       # 61/2 after 18.3
    md = _stage(1, "21.1"); i = md["innings"][0]
    i.update({"runs": "98", "wickets": "3"})
    i["bat"][0].update({"how_out": "ct", "fielder_name": "Sam Smith", "bowler_name": "Joe Jones", "runs": "52", "balls": "61"})
    i["bat"][1].update({"runs": "30", "balls": "25"}); i["bat"][2].update({"how_out": "not out", "runs": "4", "balls": "3"})
    b = ls.summarise(md, row, CFG)
    ev = ls.events(a, b)
    kinds = sorted(k for k, _ in ev)
    assert kinds == ["milestones", "overs", "wickets"], ev
    assert any("c Smith b Jones 52 (61)" in t for k, t in ev if k == "wickets") and any(t.startswith("50 for ") for k, t in ev if k == "milestones")
    assert "After 20 overs" in next(t for k, t in ev if k == "overs")
    assert ls.events(None, b) == [], "first sighting shouldn't replay the whole game"
    brk = ls.events(b, ls.summarise(_stage(1), row, CFG))
    assert any(t.startswith("Innings break") and "need 135 to win" in t for k, t in brk), brk
    chase = ls.summarise(_stage(2, "15.0"), row, CFG)
    md = _stage(2, "42.0"); md["innings"][1].update({"runs": "125"}); late = ls.summarise(md, row, CFG)
    assert any(t.startswith("Tight finish") and "need 10 from 18" in t for k, t in ls.events(chase, late)), ls.events(chase, late)
    assert any(t.startswith("Result: Walkington won") for k, t in ls.events(late, ls.summarise(_stage(2, result=True), row, CFG)))
    # each person gets only what they chose, for the XIs they follow
    import notify as nt
    got = {}
    nt.push_all = lambda title, body, url, tag="", build=None: got.update(
        quiet=build(dict(nt.DEFAULT_PREFS)), all=build(dict(nt.DEFAULT_PREFS, wickets=True, overs=True)),
        other=build(dict(nt.DEFAULT_PREFS, xis=["2nd"], wickets=True)), tag=tag) or "ok"
    ls.notify(b, ev)
    assert got["quiet"][0].startswith("1st XI v Walkington") and "98/3 (21.1)" in got["quiet"][0], got["quiet"]
    assert "50 for" in got["quiet"][1] and "Wicket" not in got["quiet"][1] and "After 20" not in got["quiet"][1], got["quiet"]
    assert "Wicket" in got["all"][1] and "After 20" in got["all"][1] and got["other"] is None and got["tag"].startswith("hessle-live-1st-")
    return "wicket, 50, 20-over score, innings break, tight finish, result spotted; each person gets only their picks"


def t_calendar():
    games = [g for g in (fc.game_from_listing(m, CFG) for m in LIST) if g]
    cals = fc.build(games, "https://example.org/hessle/", None)
    allc = cals["hessle-all.ics"]
    assert allc.startswith("BEGIN:VCALENDAR\r\n") and allc.endswith("END:VCALENDAR\r\n")
    assert all(len(l.encode()) <= 75 for l in allc.split("\r\n")), "line over 75 bytes"
    n_all = allc.count("BEGIN:VEVENT")
    per = {x: cals[f"hessle-{x}.ics"].count("BEGIN:VEVENT") for x in fc.XIS}
    assert n_all == len(games) == sum(per.values()) and per["1st"] and per["2nd"], (n_all, per)
    assert len(set(l for l in allc.split("\r\n") if l.startswith("UID:"))) == n_all, "UIDs not unique"
    d = tempfile.mkdtemp()
    assert len(fc.write(cals, d)) == 4
    from datetime import datetime, timedelta
    later = fc.build(games, "https://example.org/hessle/", None, now=datetime.utcnow() + timedelta(hours=3))
    assert fc.write(later, d) == [], "rewrote calendars when only the time stamp changed"
    # a start time and a ground show as a timed event with a place
    g = dict(games[0]); g.update(time=datetime.strptime("13:30", "%H:%M").time(), ground="Hessle Recreation Ground", geo=(53.72, -0.44))
    ev = "\r\n".join(fc.event(g, "", {}, "20260101T000000Z"))
    assert "DTSTART;TZID=Europe/London:" in ev and "T133000" in ev and "LOCATION:Hessle Recreation Ground" in ev and "GEO:53.720000;-0.440000" in ev, ev
    return f"{n_all} games ({', '.join(f'{k} XI {v}' for k, v in per.items())}); valid, folded, unique; unchanged runs leave files alone"


if __name__ == "__main__":
    ok = 0; tests = [t_live_states, t_live_moments, t_calendar]
    for t in tests:
        try:
            print("PASS", t.__name__, "-", t()); ok += 1
        except Exception as e:
            import traceback; traceback.print_exc()
            print("FAIL", t.__name__, "-", repr(e)[:600])
    print(f"{ok}/{len(tests)} passed")

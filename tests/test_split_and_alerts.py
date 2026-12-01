"""Faster first load + result alerts:
- a publish writes data.json without the full-scorecard detail, and data-detail.json with it
- the next run reads both back (nothing lost), and an old single data.json still works
- pipeline/new_results.json lists the games just added from the last week, and nothing for older ones

    python tests/make_fixtures.py tests/baseline_data.json tests/fixtures   # once
    python tests/test_split_and_alerts.py
"""
import json
import os
import sys
from datetime import date, timedelta

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_pipeline import sandbox, data, put, run, DS  # noqa: E402

DETAIL = ("opp_batting", "opp_bowling", "dismissals", "partnerships")


def _drop_latest(tmp, n=2):
    d = data(tmp)
    keys = sorted({(m["Date"], m["Team"]) for m in d["matches"] if m["Date"][:4] == "2026"})[-n:]
    for ds in list(d):
        if isinstance(d[ds], list):
            d[ds] = [r for r in d[ds] if not isinstance(r, dict) or (r.get("Date"), r.get("Team")) not in keys]
    put(tmp, d)
    return keys


def test_detail_split_and_read_back():
    tmp = sandbox(); before = data(tmp)
    _drop_latest(tmp)
    run(tmp)
    core = json.load(open(os.path.join(tmp, "docs", "data.json")))
    det = json.load(open(os.path.join(tmp, "docs", "data-detail.json")))
    assert not any(k in core for k in DETAIL), "detail still in data.json"
    assert all(k in det for k in DETAIL), "data-detail.json is missing a set"
    after = data(tmp)
    for ds in DETAIL:
        assert len(after[ds]) >= len(before.get(ds, [])) * 0.98, f"{ds} lost rows"
    # a second run reads both files and changes nothing
    import hashlib
    h = lambda p: hashlib.md5(open(os.path.join(tmp, "docs", p), "rb").read()).hexdigest()
    a, b = h("data.json"), h("data-detail.json")
    run(tmp)
    assert (a, b) == (h("data.json"), h("data-detail.json")), "no-op run rewrote the files"
    return f"data.json {len(json.dumps(core)) // 1024} KB + data-detail.json {len(json.dumps(det)) // 1024} KB; second run identical"


def test_alerts_only_for_recent_games():
    tmp = sandbox()
    keys = _drop_latest(tmp)
    latest = max(k[0] for k in keys)
    env_day = (date.fromisoformat(latest) + timedelta(days=1)).isoformat()
    os.environ["PIPELINE_TODAY"] = env_day
    try:
        run(tmp)
    finally:
        del os.environ["PIPELINE_TODAY"]
    lines = json.load(open(os.path.join(tmp, "pipeline", "new_results.json")))
    assert lines and all("Hessle" in x["score"] and x["headline"] for x in lines), lines
    # same again, but a month later: too old to alert about
    tmp2 = sandbox(); _drop_latest(tmp2)
    os.environ["PIPELINE_TODAY"] = (date.fromisoformat(latest) + timedelta(days=30)).isoformat()
    try:
        run(tmp2)
    finally:
        del os.environ["PIPELINE_TODAY"]
    assert json.load(open(os.path.join(tmp2, "pipeline", "new_results.json"))) == [], "old games shouldn't alert"
    import importlib, sys as _s
    _s.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "pipeline"))
    notify = importlib.import_module("notify")
    one = notify.compose(lines[:1]); many = notify.compose(lines)
    assert one[0].startswith(lines[0]["icon"]) and "Hessle" in one[1], one
    assert many[0].startswith("Hessle CC: ") and many[1].count("\n") == len(lines) - 1, many
    return "one game -> " + repr(one) + " | several -> " + repr(many)


if __name__ == "__main__":
    ok = 0
    tests = [test_detail_split_and_read_back, test_alerts_only_for_recent_games]
    for t in tests:
        try:
            print("PASS", t.__name__, "-", t()); ok += 1
        except Exception as e:
            print("FAIL", t.__name__, "-", repr(e)[:600])
    print(f"{ok}/{len(tests)} passed")

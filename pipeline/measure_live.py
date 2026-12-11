"""Measure how often Play-Cricket's match detail changes during play (run once, on a real matchday).

Polls match_detail for one game and logs a row each time the latest innings' balls bowled, runs or wickets change.
The gaps between those rows say how fresh Play-Cricket's feed really is, which decides whether a faster live feed is
worth building (see "Measuring live freshness (April)" in pipeline/README.md).

    python pipeline/measure_live.py --match-id 1234567 --minutes 30 --every 15
    python pipeline/measure_live.py --match-id 500001 --fixtures tests/fixtures --minutes 1 --every 1   # offline

Rows are appended to pipeline/manual/live_freshness.csv: time (UTC), overs, runs, wickets, innings.
"""
import argparse
import csv
import os
import sys
import time
from datetime import datetime, timedelta, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

from livescore import _balls          # noqa: E402
from pc_api import FixtureClient, PlayCricketClient, PlayCricketError   # noqa: E402

CSV_PATH = os.path.join(HERE, "manual", "live_freshness.csv")
FIELDS = ["time", "overs", "runs", "wickets", "innings"]
FAST_ENOUGH_S = 60


def _utc_now():
    return datetime.now(timezone.utc)


def _iso(dt):
    return dt.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _parse(s):
    return datetime.fromisoformat(str(s).replace("Z", "+00:00"))


def _int(v):
    try:
        return int(float(v))
    except (TypeError, ValueError):
        return 0


def state(detail):
    """(balls, overs, runs, wickets, innings number) of the latest innings, or None before play starts."""
    inns = (detail or {}).get("innings") or []
    if not inns:
        return None
    i = inns[-1]
    overs = str(i.get("overs") or "0")
    return _balls(overs), overs, _int(i.get("runs")), _int(i.get("wickets")), len(inns)


def poll(client, match_id, minutes, every, now=_utc_now, sleep=None, on_row=None):
    """Poll for `minutes`, every `every` seconds; return the rows logged (a row per change after the first look).
    now() returns an aware datetime and sleep(seconds) waits: both injectable so tests need no real time."""
    sleep = sleep or time.sleep
    end = now() + timedelta(minutes=minutes)
    rows, last = [], None
    while True:
        t = now()
        try:
            cur = state(client.match_detail(match_id))
        except PlayCricketError as e:
            print(f"{_iso(t)} poll failed: {e}", file=sys.stderr)
            cur = None
        if cur is not None:
            # The first look, and the first look at a new innings, is only a starting point, not a change:
            # balls drop back to 0 and the innings break would otherwise skew the gaps.
            if last is not None and cur[4] == last[4] and (cur[0], cur[2], cur[3]) != (last[0], last[2], last[3]):
                row = {"time": _iso(t), "overs": cur[1], "runs": cur[2], "wickets": cur[3], "innings": cur[4]}
                rows.append(row)
                if on_row:
                    on_row(row)
            last = cur
        if now() + timedelta(seconds=every) > end:
            return rows
        sleep(every)


def append_rows(rows, path=CSV_PATH):
    new = not os.path.exists(path) or os.path.getsize(path) == 0
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "a", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=FIELDS)
        if new:
            w.writeheader()
        w.writerows(rows)


def _pct(xs, p):
    """Percentile with linear interpolation between the two nearest values."""
    xs = sorted(xs)
    k = (len(xs) - 1) * p
    lo = int(k)
    hi = min(lo + 1, len(xs) - 1)
    return xs[lo] + (xs[hi] - xs[lo]) * (k - lo)


def summary(rows):
    """Median and 90th percentile (seconds) of the gaps between consecutive logged changes within an innings
    (never across the innings break); None unless there are at least 2 gaps (3 changes)."""
    gaps = []
    for n in sorted({r.get("innings") or 0 for r in rows}):
        ts = sorted(_parse(r["time"]) for r in rows if (r.get("innings") or 0) == n)
        gaps += [(b - a).total_seconds() for a, b in zip(ts, ts[1:])]
    if len(gaps) < 2:
        return {"median_gap_s": None, "p90_gap_s": None}
    return {"median_gap_s": _pct(gaps, 0.5), "p90_gap_s": _pct(gaps, 0.9)}


def decision(s):
    m = s["median_gap_s"]
    if m is None:
        return "Not enough changes to decide (need at least 3 logged changes in one innings). Run again during play."
    if m <= FAST_ENOUGH_S:
        return f"Median gap {m:.0f}s is {FAST_ENOUGH_S}s or less: the faster live feed is worth building."
    return (f"Median gap {m:.0f}s is over {FAST_ENOUGH_S}s: don't build the faster live feed; "
            f"the page should poll every {FAST_ENOUGH_S} s.")


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--match-id", required=True)
    ap.add_argument("--minutes", type=float, default=30)
    ap.add_argument("--every", type=float, default=15, help="seconds between polls (also the timing resolution)")
    ap.add_argument("--fixtures", help="folder of saved responses (offline test run)")
    ap.add_argument("--out", default=CSV_PATH)
    a = ap.parse_args(argv)
    if a.fixtures:
        client = FixtureClient(a.fixtures)
    else:
        token = os.environ.get("PLAY_CRICKET_API_TOKEN")
        if not token:
            sys.exit("PLAY_CRICKET_API_TOKEN is not set")
        client = PlayCricketClient(token, 0)
    rows = poll(client, a.match_id, a.minutes, a.every,
                on_row=lambda r: (append_rows([r], a.out), print(f"{r['time']}  {r['overs']} ov  {r['runs']}/{r['wickets']}")))
    s = summary(rows)
    print(f"\n{len(rows)} changes logged to {a.out}")
    print(f"median gap: {s['median_gap_s']}s   p90 gap: {s['p90_gap_s']}s")
    print(decision(s))


if __name__ == "__main__":
    main()

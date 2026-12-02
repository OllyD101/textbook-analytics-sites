"""YouTube streams (pipeline/youtube.py), with no internet needed:
- titles in the club's format are read correctly, including the odd variation
- each stream is matched to the right game by XI, opponent and date, and nothing is matched by mistake
- the channel feed and the live page are read correctly
- live.json changes only when a stream starts or ends, and the 'live now' alert goes once per stream

    python tests/test_youtube.py
"""
import json
import os
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), "pipeline"))
import youtube as yt  # noqa: E402

MATCHES = yt.load_matches()


def t_titles():
    cases = {
        "Hessle CC 1st XI v Beverley Town 1st XI": ("1st", "Beverley Town"),
        "Hessle CC 2nd XI v Swanland CC 2nd XI": ("2nd", "Swanland CC"),
        "Hessle CC 3rd XI vs Brandesburton CC 3rd XI - LIVE": ("3rd", "Brandesburton CC"),
        "Hessle Cricket Club First XI v Hull Zingari 1st XI": ("1st", "Hull Zingari"),
        "Club BBQ 2025": (None, None),
    }
    for t, want in cases.items():
        got = yt.parse_title(t)
        assert got == want, (t, got, want)
    return f"{len(cases)} title styles read correctly"


def t_matching():
    home = [m for m in MATCHES if m.get("Home/Away") == "Home" and m["Date"] >= "2024"]
    ok = 0
    for m in home[:60]:
        v = {"id": "x", "title": f"Hessle CC {m['Team']} XI v {m['Opponent']} 1st XI", "published": m["Date"] + "T09:00:00Z"}
        got = yt.match_video(v, MATCHES)
        assert got and (got["Date"], got["Team"], got["Opponent"]) == (m["Date"], m["Team"], m["Opponent"]), (v, got)
        ok += 1
    # scheduled the week before: still found
    m = home[0]
    from datetime import date, timedelta
    early = (date.fromisoformat(m["Date"]) - timedelta(days=6)).isoformat() + "T18:00:00Z"
    got = yt.match_video({"id": "y", "title": f"Hessle CC {m['Team']} XI v {m['Opponent']} 2nd XI", "published": early}, MATCHES)
    assert got and got["Date"] == m["Date"], got
    # wrong opponent, or a date with no game: no match
    assert yt.match_video({"id": "z", "title": f"Hessle CC {m['Team']} XI v Nowhere United 1st XI", "published": m["Date"] + "T09:00:00Z"}, MATCHES) is None
    assert yt.match_video({"id": "z", "title": "Hessle CC 1st XI v Beverley Town 1st XI", "published": "2026-01-10T09:00:00Z"}, MATCHES) is None
    return f"{ok} real home games matched exactly; early-scheduled stream found; wrong opponent / no game left unmatched"


def t_feed_and_live_page():
    rss = """<?xml version="1.0"?><feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns="http://www.w3.org/2005/Atom">
<entry><yt:videoId>abcdefghijk</yt:videoId><title>Hessle CC 1st XI v Beverley Town 1st XI</title><published>2026-09-12T12:30:00+00:00</published></entry>
<entry><yt:videoId>bcdefghijkl</yt:videoId><title>Club BBQ</title><published>2026-08-01T12:30:00+00:00</published></entry></feed>"""
    vids = yt.parse_rss(rss)
    assert [v["id"] for v in vids] == ["abcdefghijk", "bcdefghijkl"] and vids[0]["title"].startswith("Hessle CC 1st XI")
    live_html = '<link rel="canonical" href="https://www.youtube.com/watch?v=LIVEvideo01"><meta name="title" content="Hessle CC 1st XI v Beverley Town 1st XI">... "isLiveNow":true ...'
    off_html = '<link rel="canonical" href="https://www.youtube.com/channel/UCGUWTBZF0ik0Zmt0BNNWrdA"> "isLiveNow":false'
    assert yt.parse_live_page(live_html) == {"id": "LIVEvideo01", "title": "Hessle CC 1st XI v Beverley Town 1st XI"}
    assert yt.parse_live_page(off_html) is None
    return "feed entries and the live / not-live page read correctly"


def t_videos_file():
    d = tempfile.mkdtemp(); p = os.path.join(d, "videos.json")
    m = [x for x in MATCHES if x.get("Home/Away") == "Home"][-1]
    v = {"id": "abcdefghijk", "title": f"Hessle CC {m['Team']} XI v {m['Opponent']} 1st XI", "published": m["Date"] + "T10:00:00Z"}
    n, k = yt.update_videos([v, {"id": "bcdefghijkl", "title": "Club BBQ", "published": "2026-08-01T10:00:00Z"}], MATCHES, p)
    doc = json.load(open(p))
    a = next(x for x in doc["videos"] if x["id"] == "abcdefghijk")
    assert (n, k) == (2, 1) and a["date"] == m["Date"] and a["team"] == m["Team"], (n, k, a)
    before = open(p).read()
    yt.update_videos([], MATCHES, p)                       # a later run whose feed no longer lists them: kept
    assert open(p).read() == before, "videos dropped or file rewritten for no reason"
    return "videos kept across runs, matched once, file untouched when nothing changes"


def t_live_state():
    d = tempfile.mkdtemp(); p = os.path.join(d, "live.json"); sent = []
    alert = lambda t, b, team=None: sent.append(t)
    s = {"id": "LIVEvideo01", "title": "Hessle CC 1st XI v Beverley Town 1st XI"}
    r1 = yt.update_live(None, p, alert)                    # not live, never was: nothing written
    assert r1 == "not live" and not os.path.exists(p)
    r2 = yt.update_live(s, p, alert, now="2026-09-12T12:30:00Z")
    first = open(p).read()
    r3 = yt.update_live(s, p, alert, now="2026-09-12T12:40:00Z")
    assert r2.startswith("went live") and r3.startswith("still live") and open(p).read() == first, "rewrote live.json mid-stream"
    assert sent == ["\U0001f534 Live now: 1st XI v Beverley Town"], sent
    doc = json.loads(first); assert doc["live"] and doc["team"] == "1st" and doc["opponent"] == "Beverley Town"
    r4 = yt.update_live(None, p, alert, now="2026-09-12T19:00:00Z")
    assert r4 == "stream ended" and json.load(open(p))["live"] is False and len(sent) == 1
    return "start -> one alert and live.json; mid-stream -> no change; end -> back to not live"


if __name__ == "__main__":
    ok = 0; tests = [t_titles, t_matching, t_feed_and_live_page, t_videos_file, t_live_state]
    for t in tests:
        try:
            print("PASS", t.__name__, "-", t()); ok += 1
        except Exception as e:
            print("FAIL", t.__name__, "-", repr(e)[:500])
    print(f"{ok}/{len(tests)} passed")

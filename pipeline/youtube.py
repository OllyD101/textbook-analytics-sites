"""Hessle CC's YouTube streams on the dashboard.

  python pipeline/youtube.py --videos   # read the channel's videos, match each stream to its game -> docs/videos.json
  python pipeline/youtube.py --live     # is the channel live right now? -> docs/live.json, plus an alert when a stream starts

Streams are matched to games from the title ("Hessle CC 1st XI v Beverley Town 1st XI") and the date.
No YouTube key is needed: the channel's public feed lists its latest 15 videos, and the automation keeps every one it
has seen. Optional GitHub secret YOUTUBE_API_KEY (free, from Google Cloud) also fetches the whole back catalogue and
exact stream start times, and makes the live check more reliable.
"""
import json
import os
import re
import sys
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import date, datetime, timedelta, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
VIDEOS_PATH = os.path.join(ROOT, "docs", "videos.json")
LIVE_PATH = os.path.join(ROOT, "docs", "live.json")
DEFAULT_CHANNEL = "UCGUWTBZF0ik0Zmt0BNNWrdA"   # youtube.com/@HessleCricketClub
UA = "Mozilla/5.0 (compatible; HessleCC-dashboard/1.0)"


def channel_id():
    try:
        with open(os.path.join(HERE, "config.json"), encoding="utf-8") as f:
            return json.load(f).get("youtube_channel_id") or DEFAULT_CHANNEL
    except Exception:
        return DEFAULT_CHANNEL


def fetch(url, timeout=20):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "en-GB,en;q=0.8", "Cookie": "CONSENT=YES+1"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read().decode("utf-8", "replace")


# ───────────── reading the channel ─────────────
def parse_rss(xml_text):
    ns = {"a": "http://www.w3.org/2005/Atom", "yt": "http://www.youtube.com/xml/schemas/2015"}
    out = []
    for e in ET.fromstring(xml_text).findall("a:entry", ns):
        vid = e.findtext("yt:videoId", default="", namespaces=ns)
        if vid:
            out.append({"id": vid, "title": (e.findtext("a:title", default="", namespaces=ns) or "").strip(),
                        "published": e.findtext("a:published", default="", namespaces=ns)})
    return out


def api_uploads(key, channel):
    """Every upload on the channel (YouTube Data API, about 1 unit per 50 videos), with stream start times."""
    q = lambda path, **p: json.loads(fetch("https://www.googleapis.com/youtube/v3/" + path + "?" + urllib.parse.urlencode(dict(p, key=key))))
    ch = q("channels", part="contentDetails", id=channel)
    uploads = ch["items"][0]["contentDetails"]["relatedPlaylists"]["uploads"]
    vids, token = [], None
    while True:
        page = q("playlistItems", part="snippet", playlistId=uploads, maxResults=50, **({"pageToken": token} if token else {}))
        for it in page.get("items", []):
            sn = it["snippet"]
            vids.append({"id": sn["resourceId"]["videoId"], "title": sn["title"].strip(), "published": sn.get("publishedAt", "")})
        token = page.get("nextPageToken")
        if not token or len(vids) > 3000:
            break
    for i in range(0, len(vids), 50):
        batch = vids[i:i + 50]
        det = q("videos", part="liveStreamingDetails", id=",".join(v["id"] for v in batch))
        starts = {it["id"]: (it.get("liveStreamingDetails") or {}).get("actualStartTime") for it in det.get("items", [])}
        for v in batch:
            if starts.get(v["id"]):
                v["start"] = starts[v["id"]]
    return vids


# ───────────── matching a stream to its game ─────────────
TITLE_RE = re.compile(r"hessle(?:\s+cc|\s+cricket\s+club)?\s+(1st|2nd|3rd|first|second|third)\s+xi\s+(?:v|vs|versus)\.?\s+(.+?)\s*$", re.I)
WORD_XI = {"first": "1st", "second": "2nd", "third": "3rd"}


def parse_title(title):
    """'Hessle CC 1st XI v Beverley Town 1st XI' -> ('1st', 'Beverley Town')"""
    m = TITLE_RE.search(title or "")
    if not m:
        return None, None
    team = WORD_XI.get(m.group(1).lower(), m.group(1).lower())
    opp = re.sub(r"\s*[-–|(].*$", "", m.group(2))                       # drop "- Live", "(part 2)" and the like
    opp = re.sub(r"\s+(?:\d+(?:st|nd|rd|th)|first|second|third)\s+xi\b.*$", "", opp, flags=re.I).strip()
    return team, opp or None


def norm(name):
    s = (name or "").lower().replace("&", " and ")
    s = re.sub(r"cricket\s+club|\bcc\b|\bc\.c\.?|\bxi\b", " ", s)
    s = re.sub(r"[^a-z0-9 ]+", " ", s)
    return " ".join(s.split())


def same_opponent(a, b):
    na, nb = norm(a), norm(b)
    if not na or not nb:
        return False
    if na == nb or na.startswith(nb) or nb.startswith(na):
        return True
    ta, tb = set(na.split()), set(nb.split())
    return len(ta & tb) / len(ta | tb) >= 0.5


def _day(iso):
    try:
        return datetime.fromisoformat(iso.replace("Z", "+00:00")).date()
    except Exception:
        return None


def match_video(v, matches):
    """The game a stream shows, or None. Uses the XI and opponent from the title, and the date: the stream's start
    when known, otherwise the upload date (a scheduled stream can be set up days before, so up to a fortnight later)."""
    team, opp = parse_title(v.get("title"))
    start, pub = _day(v.get("start", "")), _day(v.get("published", ""))
    if not start and not pub:
        return None
    def ok_date(m):
        d = date.fromisoformat(m["Date"])
        if start:
            return abs((d - start).days) <= 1
        return -1 <= (d - pub).days <= 14
    cands = [m for m in matches if ok_date(m)
             and (not team or m["Team"] == team)
             and (not opp or same_opponent(opp, m["Opponent"]))]
    if not team and not opp:                                         # title not in the usual form: same-day home game only
        cands = [m for m in cands if m.get("Home/Away") == "Home" and date.fromisoformat(m["Date"]) == (start or pub)]
        if len(cands) != 1:
            return None
    if not cands:
        return None
    ref = start or pub
    cands.sort(key=lambda m: (abs((date.fromisoformat(m["Date"]) - ref).days), m.get("Home/Away") != "Home"))
    return cands[0]


def load_matches():
    sys.path.insert(0, HERE)
    from run import load_site_data, load_json
    fwd = load_json(os.path.join(HERE, "key_map.json"))
    cfg = load_json(os.path.join(HERE, "config.json"))
    data = load_site_data(os.path.join(ROOT, cfg["data_path"]), {v: k for k, v in fwd.items()})
    return data["matches"] if data else []


def _read(path, default):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return default


def _write(path, obj):
    with open(path, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)
        f.write("\n")


def update_videos(fresh, matches, path=VIDEOS_PATH):
    """Merge newly seen videos into videos.json (keeping every one ever seen) and (re)match them all to games."""
    doc = _read(path, {"videos": []})
    by = {v["id"]: v for v in doc.get("videos", [])}
    for v in fresh:
        old = by.get(v["id"], {})
        old.update({k: val for k, val in v.items() if val})
        by[v["id"]] = old
    out, matched = [], 0
    for v in by.values():
        m = match_video(v, matches)
        for k in ("date", "team", "opponent"):
            v.pop(k, None)
        if m:
            v.update({"date": m["Date"], "team": m["Team"], "opponent": m["Opponent"]}); matched += 1
        out.append(v)
    out.sort(key=lambda v: (v.get("date") or (v.get("start") or v.get("published") or "")[:10], v["id"]), reverse=True)
    new_doc = {"channel": doc.get("channel") or channel_id(), "videos": out}
    if new_doc != {"channel": doc.get("channel"), "videos": doc.get("videos")}:
        _write(path, new_doc)
    return len(out), matched


# ───────────── is the channel live? ─────────────
def parse_live_page(html):
    """From youtube.com/channel/<id>/live: the live stream's id and title, or None when the channel isn't live."""
    m = re.search(r'<link rel="canonical" href="https://www\.youtube\.com/watch\?v=([\w-]{11})"', html)
    if not m or not re.search(r'"isLiveNow"\s*:\s*true|"isLive"\s*:\s*true', html):
        return None
    t = re.search(r'<meta name="title" content="([^"]*)"', html) or re.search(r"<title>(.*?)(?: - YouTube)?</title>", html, re.S)
    import html as h
    return {"id": m.group(1), "title": h.unescape(t.group(1)).strip() if t else ""}


def live_now(channel, key=None):
    if key:
        r = json.loads(fetch("https://www.googleapis.com/youtube/v3/search?" + urllib.parse.urlencode(
            {"part": "snippet", "channelId": channel, "eventType": "live", "type": "video", "key": key})))
        it = (r.get("items") or [None])[0]
        return {"id": it["id"]["videoId"], "title": it["snippet"]["title"]} if it else None
    return parse_live_page(fetch(f"https://www.youtube.com/channel/{channel}/live"))


def update_live(now_live, path=LIVE_PATH, alert=None, now=None):
    """Write live.json when the state changes; send the 'live now' alert once per stream. Returns what happened."""
    now = now or datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")
    prev = _read(path, {"live": False})
    if now_live:
        if prev.get("live") and prev.get("id") == now_live["id"]:
            return "still live: " + now_live["title"]
        team, opp = parse_title(now_live["title"])
        _write(path, {"live": True, "id": now_live["id"], "title": now_live["title"], "team": team, "opponent": opp, "since": now})
        if alert:
            label = f"{team} XI v {opp}" if team and opp else now_live["title"]
            alert("\U0001f534 Live now: " + label, "Watch the stream on the Hessle CC site.", team)
        return "went live: " + now_live["title"]
    if prev.get("live"):
        _write(path, {"live": False, "last": prev.get("id"), "ended": now})
        return "stream ended"
    return "not live"


def main():
    channel, key = channel_id(), (os.environ.get("YOUTUBE_API_KEY") or "").strip()
    if "--videos" in sys.argv:
        try:
            fresh = api_uploads(key, channel) if key else parse_rss(fetch(f"https://www.youtube.com/feeds/videos.xml?channel_id={channel}"))
        except Exception as e:
            print(f"Streams: couldn't read the YouTube channel ({e}) - videos.json unchanged."); return
        n, m = update_videos(fresh, load_matches())
        print(f"Streams: {len(fresh)} video(s) read from YouTube; {n} known, {m} matched to games.")
    if "--live" in sys.argv:
        try:
            now_live = live_now(channel, key)
        except Exception as e:
            print(f"Live check: couldn't reach YouTube ({e})."); return
        site = (os.environ.get("SITE_URL") or "./").strip()
        def alert(title, body, team=None):
            sys.path.insert(0, HERE)
            from notify import push_all
            want = lambda p: (title, body) if p["stream"] and (not team or team in p["xis"]) else None
            print("Live alert: " + push_all(title, body, site.rstrip("/") + "/?page=watch" if site.startswith("http") else "./?page=watch",
                                            tag="hessle-live", build=want))
        print("Live check: " + update_live(now_live, alert=alert))
        if now_live:   # so the stream is in the replay list straight away
            update_videos([{"id": now_live["id"], "title": now_live["title"], "start": datetime.now(timezone.utc).isoformat()}], load_matches())


if __name__ == "__main__":
    main()

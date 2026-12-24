"""The club's fixtures as calendars people subscribe to on their phones: docs/calendar/hessle-all.ics and one per XI.

Every Hessle game Play-Cricket lists for the season goes in, with the start time, the ground (so phones can give
directions) and, once played, the result. Rearranged games move in everyone's calendar by themselves.
Games in docs/fixtures.csv that Play-Cricket hasn't listed yet are added too (as all-day events).

    python pipeline/fixtures_calendar.py                    # this season and next (if Play-Cricket has it)
    python pipeline/fixtures_calendar.py --fixtures tests/fixtures   # from saved responses (tests)
"""
import argparse
import hashlib
import json
import os
import sys
from datetime import date, datetime, timedelta

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
OUT = os.path.join(ROOT, "docs", "calendar")
XIS = ("1st", "2nd", "3rd")

VTIMEZONE = """BEGIN:VTIMEZONE
TZID:Europe/London
BEGIN:DAYLIGHT
TZOFFSETFROM:+0000
TZOFFSETTO:+0100
TZNAME:BST
DTSTART:19700329T010000
RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU
END:DAYLIGHT
BEGIN:STANDARD
TZOFFSETFROM:+0100
TZOFFSETTO:+0000
TZNAME:GMT
DTSTART:19701025T020000
RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU
END:STANDARD
END:VTIMEZONE"""


def _esc(s):
    return str(s or "").replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\n", "\\n")


def _fold(line):
    """iCalendar lines are at most 75 bytes; longer ones continue on the next line after a space."""
    out, b = [], line.encode("utf-8")
    while len(b) > 75:
        cut = 75 if not out else 74
        while cut > 0 and (b[cut] & 0xC0) == 0x80:   # don't split a character
            cut -= 1
        out.append(b[:cut].decode("utf-8")); b = b[cut:]
    out.append(b.decode("utf-8"))
    return "\r\n ".join(out)


def _pdate(s):
    for fmt in ("%d/%m/%Y", "%Y-%m-%d"):
        try:
            return datetime.strptime((s or "").strip(), fmt).date()
        except ValueError:
            pass
    return None


def _ptime(s):
    for fmt in ("%H:%M", "%H:%M:%S", "%I:%M %p", "%I.%M%p"):
        try:
            return datetime.strptime((s or "").strip(), fmt).time()
        except ValueError:
            pass
    return None


def game_from_listing(m, cfg):
    from run import hessle_xi
    team = hessle_xi(m, cfg)
    d = _pdate(m.get("match_date"))
    if not team or not d or str(m.get("status", "")).lower() == "deleted":
        return None
    club = cfg["club_name_match"].lower()
    home = club in (m.get("home_club_name") or "").lower()
    side = "away" if home else "home"
    opp = (m.get(f"{side}_club_name") or "").strip()
    opp_xi = (m.get(f"{side}_team_name") or "").strip()
    lat, lon = m.get("ground_latitude"), m.get("ground_longitude")
    try:
        lat, lon = float(lat), float(lon)
        geo = (lat, lon) if lat or lon else None
    except (TypeError, ValueError):
        geo = None
    return {"uid": f"pc-{m.get('id')}", "date": d, "time": _ptime(m.get("match_time")), "team": team, "home": home,
            "opponent": opp + (f" {opp_xi}" if opp_xi and opp_xi.lower() not in ("1st xi",) and "xi" in opp_xi.lower() else ""),
            "opp_club": opp, "ground": (m.get("ground_name") or "").strip(), "geo": geo,
            "competition": (m.get("competition_name") or m.get("league_name") or "").strip(),
            "result": (m.get("result_description") or "").strip()}


def games_from_csv():
    import fixtures
    games, _ = fixtures.load()
    out = []
    for g in games:
        opp = g.get("opponent") or "TBC"
        out.append({"uid": "csv-" + hashlib.md5(f"{g['date']}|{g['xi']}|{opp}".encode()).hexdigest()[:12], "date": g["date"], "time": None,
                    "team": g["xi"], "home": (g["venue"] == "H") if g.get("venue") in ("H", "A") else None,
                    "opponent": opp, "opp_club": opp, "ground": "", "geo": None, "competition": "", "result": ""})
    return out


def results_by_game(data):
    """'Won by 5 wickets' etc. from the site's data, for games already played."""
    out = {}
    for m in (data or {}).get("matches", []):
        rs, rc = m.get("Runs Scored"), m.get("Runs Conceded")
        if not isinstance(rs, (int, float)) or not isinstance(rc, (int, float)):
            continue
        word = {"W": "Won", "L": "Lost", "D": "Drawn", "T": "Tied"}.get("T" if m.get("Result") == "D" and rs == rc else m.get("Result"), m.get("Result") or "")
        sc = lambda r, w: f"{r}" + ("" if w == 10 else f"/{w}")
        out[(m["Date"], m["Team"])] = f"{word}: Hessle {sc(rs, m.get('Wickets Lost'))}, {m['Opponent']} {sc(rc, m.get('Wickets Taken'))}"
    return out


def event(g, site, results, stamp):
    when = "home" if g["home"] else "away" if g["home"] is not None else ""
    title = f"Hessle {g['team']} XI v {g['opponent']}" + (f" ({'H' if g['home'] else 'A'})" if when else "")
    res = results.get((g["date"].isoformat(), g["team"])) or g.get("result")
    desc = [x for x in (res, g["competition"], ("Home game" if g["home"] else "Away game") if when else "",
                        "Hessle CC stats, live scores and streams: " + site if site else "") if x]
    lines = ["BEGIN:VEVENT", f"UID:{g['uid']}@hesslecc-stats", f"DTSTAMP:{stamp}", _fold("SUMMARY:" + _esc(title))]
    if g["time"]:
        start = datetime.combine(g["date"], g["time"])
        hours = 6 if g["team"] in ("1st", "2nd") else 5
        lines += [f"DTSTART;TZID=Europe/London:{start:%Y%m%dT%H%M%S}", f"DTEND;TZID=Europe/London:{start + timedelta(hours=hours):%Y%m%dT%H%M%S}"]
    else:
        lines += [f"DTSTART;VALUE=DATE:{g['date']:%Y%m%d}", f"DTEND;VALUE=DATE:{g['date'] + timedelta(days=1):%Y%m%d}"]
    loc = ", ".join(x for x in (g["ground"], g["opp_club"] if not g["home"] and g["ground"] and g["opp_club"] not in g["ground"] else "") if x)
    if loc:
        lines.append(_fold("LOCATION:" + _esc(loc)))
    if g["geo"]:
        lines.append(f"GEO:{g['geo'][0]:.6f};{g['geo'][1]:.6f}")
    if desc:
        lines.append(_fold("DESCRIPTION:" + _esc("\n".join(desc))))
    if site:
        lines.append(_fold("URL:" + site))
    lines.append("END:VEVENT")
    return lines


def build(games, site="", data=None, now=None):
    """{'hessle-all.ics': text, 'hessle-1st.ics': text, ...}"""
    from datetime import timezone
    stamp = (now or datetime.now(timezone.utc)).strftime("%Y%m%dT%H%M%SZ")
    results = results_by_game(data)
    cals = {}
    for key, pick, name in [("hessle-all", None, "Hessle CC fixtures")] + [(f"hessle-{x}", x, f"Hessle CC {x} XI fixtures") for x in XIS]:
        gs = sorted((g for g in games if pick is None or g["team"] == pick), key=lambda g: (g["date"], g["team"]))
        lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Hessle CC//Stats fixtures//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
                 _fold("X-WR-CALNAME:" + _esc(name)), "X-WR-TIMEZONE:Europe/London", "REFRESH-INTERVAL;VALUE=DURATION:PT6H",
                 "X-PUBLISHED-TTL:PT6H"] + VTIMEZONE.split("\n")
        for g in gs:
            lines += event(g, site, results, stamp)
        lines.append("END:VCALENDAR")
        cals[key + ".ics"] = "\r\n".join(lines) + "\r\n"
    return cals


def write(cals, folder=OUT):
    """Write only the files whose events changed (the time stamp alone doesn't count), so runs don't commit for nothing."""
    os.makedirs(folder, exist_ok=True)
    strip = lambda t: "\n".join(l for l in t.splitlines() if not l.startswith("DTSTAMP:"))
    changed = []
    for name, text in cals.items():
        p = os.path.join(folder, name)
        old = open(p, encoding="utf-8", newline="").read() if os.path.exists(p) else ""
        if strip(old) != strip(text):
            with open(p, "w", encoding="utf-8", newline="") as f:
                f.write(text)
            changed.append(name)
    return changed


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--fixtures", help="folder of saved Play-Cricket responses (tests)")
    ap.add_argument("--out", default=OUT)
    a = ap.parse_args()
    from run import excluded_reason, load_json, load_site_data, no_markup
    from pc_api import PlayCricketClient, FixtureClient, PlayCricketError
    import bank_holidays
    cfg = load_json(os.path.join(HERE, "config.json"))
    site_id = os.environ.get("PLAY_CRICKET_SITE_ID") or cfg.get("site_id")
    try:
        client = FixtureClient(a.fixtures) if a.fixtures else PlayCricketClient(os.environ.get("PLAY_CRICKET_API_TOKEN"), cfg.get("pause_seconds", 1.0))
    except PlayCricketError as e:
        print(f"Calendar: {e} - not updated."); return
    year = bank_holidays.uk_today().year
    games, seen, league = [], set(), []
    for season in (year, year + 1):
        try:
            listing = client.matches(site_id, season)
        except PlayCricketError as e:
            print(f"Calendar: couldn't read the {season} fixtures ({e})."); listing = []
        for m in listing:
            g = game_from_listing(m, cfg)
            if g:
                games.append(g); seen.add((g["date"], g["team"]))
                if (m.get("published") or "Yes") == "Yes" and not excluded_reason(m, cfg):   # the games that go on the site
                    league.append({"date": g["date"], "xi": g["team"], "opponent": no_markup(g["opp_club"]), "home": g["home"], "time": g["time"]})
    if a.out == OUT:
        import fixtures
        if fixtures.fill(league, bank_holidays.uk_today()):
            print("Fixtures: docs/fixtures.csv brought up to date from Play-Cricket.")
    games += [g for g in games_from_csv() if (g["date"], g["team"]) not in seen and g["date"].year >= year]
    fwd = load_json(os.path.join(HERE, "key_map.json"))
    data = load_site_data(os.path.join(ROOT, cfg["data_path"]), {v: k for k, v in fwd.items()})
    changed = write(build(games, (os.environ.get("SITE_URL") or "").strip(), data), a.out)
    print(f"Calendar: {len(games)} game(s); " + (("updated " + ", ".join(changed)) if changed else "no changes") + ".")


if __name__ == "__main__":
    main()

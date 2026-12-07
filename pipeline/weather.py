"""Match-day weather for every Hessle game -> docs/weather.json

For each game in docs/data.json, the day's weather at the ground (Livingstone Road for home games, the
opponent's ground for away games) from Open-Meteo's free historical weather service (no key needed):
  t  = highest temperature (°C)
  r  = rain (mm)
  w  = strongest wind (km/h)
  g  = strongest gust (km/h)
Only games not already in docs/weather.json are looked up, one request per ground, so nightly runs are quick.
Grounds are placed at the club's village or town (close enough for a day's weather); fix any in GROUNDS below.

    python pipeline/weather.py            # add any missing games
    python pipeline/weather.py --all      # look everything up again
"""
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import date, timedelta

HERE = os.path.dirname(os.path.abspath(__file__))
DOCS = os.path.join(HERE, "..", "docs")
DATA = os.path.join(DOCS, "data.json")
OUT = os.path.join(DOCS, "weather.json")
API = "https://archive-api.open-meteo.com/v1/archive"

HOME = [53.718, -0.438]   # Livingstone Road, Hessle, by the Humber Bridge
# Opponents' grounds (latitude, longitude). Unlisted clubs fall back to Hull.
GROUNDS = {
    "NCCE": [53.775, -0.360], "Cottingham CC": [53.781, -0.414], "Sutton": [53.783, -0.300], "Beverley Town": [53.842, -0.430],
    "Welton CC": [53.733, -0.553], "Driffield Town": [54.006, -0.443], "Hull Zingari": [53.765, -0.375], "Patrington CC": [53.684, -0.012],
    "South Holderness": [53.745, -0.215], "Kirkella CC": [53.753, -0.468], "North Ferriby": [53.721, -0.507], "Brandesburton CC": [53.912, -0.300],
    "Gilberdyke": [53.749, -0.735], "Middleton & ND": [53.928, -0.567], "Humbleton": [53.789, -0.145], "Hornsea CC": [53.911, -0.168],
    "Walkington": [53.817, -0.497], "Newport CC": [53.760, -0.700], "Skirlaugh": [53.840, -0.270], "Pelican CC": [53.750, -0.330],
    "Drax CC": [53.733, -0.988], "Hutton Cranswick": [53.956, -0.437], "Eastrington CC": [53.774, -0.787], "Carlton Towers CC": [53.708, -1.032],
    "Cherry Burton CC": [53.861, -0.502], "Dalton Holme": [53.893, -0.537], "Swanland": [53.741, -0.494], "Hull Strikers CC": [53.760, -0.350],
    "Goole Town CC": [53.703, -0.877], "North Dalton CC": [53.957, -0.583], "Old Hymerians CC": [53.766, -0.380], "Airmyn CC": [53.722, -0.900],
    "South Cave & Brantingham CC": [53.770, -0.598], "Hull CC": [53.770, -0.380], "Hill Top CC": [53.750, -0.400], "Roos CC": [53.751, -0.040],
    "Bransholme": [53.795, -0.325], "Londesborough Park CC": [53.890, -0.680], "East Halton CC": [53.660, -0.300], "Hensall CC": [53.700, -1.110],
    "Middleton on the Wolds CC": [53.931, -0.564], "Newland CC, Yorks": [53.775, -0.365], "Skidby CC": [53.790, -0.465], "Pocklington CC": [53.930, -0.778],
    "Filey CC": [54.210, -0.289], "Nafferton CC": [54.017, -0.388], "Fenner CC": [53.745, -0.270], "Leven CC": [53.890, -0.312], "North Cave CC": [53.784, -0.647],
}
FALLBACK = [53.760, -0.360]

# data.json stores short keys; these are the ones needed here
K = {"k8": "Date", "k33": "Team", "k22": "Opponent", "k13": "Home/Away"}


def load(path, default):
    try:
        with open(path) as f:
            return json.load(f)
    except Exception:
        return default


def ground(m):
    if m.get("Home/Away") == "Home":
        return "Livingstone Road", HOME
    o = m.get("Opponent") or ""
    return o, GROUNDS.get(o, FALLBACK)


START = time.time()
BUDGET = 8 * 60      # stop looking things up after 8 minutes; the next run carries on where this one stopped


def log(*a):
    print(*a, flush=True)


def save(games):
    out = {"source": "Open-Meteo historical weather (open-meteo.com)", "updated": date.today().isoformat(), "home": HOME, "games": games}
    with open(OUT, "w") as f:
        json.dump(out, f, separators=(",", ":"))


def fetch(lat, lon, start, end):
    q = urllib.parse.urlencode({"latitude": lat, "longitude": lon, "start_date": start, "end_date": end, "timezone": "Europe/London",
                                "daily": "temperature_2m_max,precipitation_sum,wind_speed_10m_max,wind_gusts_10m_max"})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(API + "?" + q, timeout=20) as r:
                return json.load(r).get("daily") or {}
        except urllib.error.HTTPError as e:
            if e.code == 429:   # over the free per-minute limit: wait for the minute to roll over
                log("  rate limited, waiting 60s")
                time.sleep(60)
            else:
                log(f"  retry {attempt + 1}: {e}")
                time.sleep(3)
        except Exception as e:  # noqa: BLE001
            log(f"  retry {attempt + 1}: {e}")
            time.sleep(3)
    return {}


def main():
    redo = "--all" in sys.argv
    raw = load(DATA, {})
    matches = [{K.get(k, k): v for k, v in m.items()} for m in raw.get("matches", [])]
    out = load(OUT, {}) if not redo else {}
    games = out.get("games", {})
    newest = (date.today() - timedelta(days=6)).isoformat()   # the archive runs a few days behind
    need = {}
    for m in matches:
        key = m["Date"] + "|" + m["Team"]
        if key in games or m["Date"] > newest:
            continue
        name, ll = ground(m)
        need.setdefault((name, tuple(ll)), []).append((m["Date"], key))
    log(f"{sum(len(v) for v in need.values())} games to look up at {len(need)} grounds")
    done = 0
    for (name, ll), items in need.items():
        if time.time() - START > BUDGET:
            log("Time's up for tonight; the rest will be looked up on the next run")
            break
        dates = sorted(d for d, _ in items)
        # one request per run of seasons keeps each request small
        by_year = {}
        for d, key in items:
            by_year.setdefault(d[:4], []).append((d, key))
        for y, its in by_year.items():
            ds = sorted(d for d, _ in its)
            daily = fetch(ll[0], ll[1], ds[0], ds[-1])
            idx = {d: i for i, d in enumerate(daily.get("time", []))}
            for d, key in its:
                i = idx.get(d)
                if i is None:
                    continue
                pick = lambda f: (daily.get(f) or [None] * (i + 1))[i]   # noqa: E731
                t, r, w, g = pick("temperature_2m_max"), pick("precipitation_sum"), pick("wind_speed_10m_max"), pick("wind_gusts_10m_max")
                if t is None:
                    continue
                games[key] = {"t": round(t, 1), "r": round(r or 0, 1), "w": round(w or 0), "g": round(g or 0), "at": name}
            time.sleep(1.5)   # stays under the free service's per-minute limit
        done += 1
        log(f"  {name}: {len(items)} games ({done}/{len(need)} grounds)")
        save(games)   # keep progress even if the step is stopped
    save(games)
    log(f"weather.json: {len(games)} games")


if __name__ == "__main__":
    main()

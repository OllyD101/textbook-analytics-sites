"""League live scores: on match days, every game in Hessle's divisions, every few minutes, for "Around the league".

Run by the match-day workflow after livescore.py. Today's games come from the league's own fixture list (matches.json
with the league id), kept to Hessle's divisions: the current season's league files (docs/league), or, before those
exist, the divisions the next-season step found (state.json "upcoming_league"). Each game's scorecard is one request;
a game that was already finished at the last check isn't asked for again. Rows go to Supabase's live_scores table
under the key "L|<match id>" (Hessle's own rows use "<date>|<XI>"), in the league files' game format plus the live state.

    python pipeline/league_live.py                                         # today (UK date)
    python pipeline/league_live.py --date 2027-05-08 --fixtures DIR --dry  # test: print, save nothing
"""
import argparse
import json
import os
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from league_games import _innings, _int  # noqa: E402
from run import load_json, no_markup  # noqa: E402
from supabase_key import key_headers  # noqa: E402
import wincast  # noqa: E402


def _balls(o):
    a, _, b = str(o or "0").partition(".")
    try:
        return int(a or 0) * 6 + int(b or 0)
    except ValueError:
        return 0


def our_divisions(day, league_dir, state):
    """{division_id: (league_id, xi, division_name)} for this season."""
    season = day[:4]
    idx = load_json(os.path.join(league_dir, "index.json"), {"files": []}) or {"files": []}
    out, any_league = {}, ""
    for f in sorted(idx.get("files") or [], key=lambda f: str(f.get("season")), reverse=True):
        d = load_json(os.path.join(league_dir, f.get("file") or ""), {}) or {}
        any_league = any_league or str(d.get("league_id") or "")
        if str(f.get("season")) == season and d.get("division_id"):
            out[str(d["division_id"])] = (str(d.get("league_id") or ""), d.get("xi") or f.get("xi"), d.get("division_name") or "")
    have = {v[1] for v in out.values()}   # an XI with no file yet (a later-starting division): the next-season step's division
    for xi, div in (((state.get("upcoming_league") or {}).get("divisions") or {}).get(season) or {}).items():
        if xi not in have and str(div) not in out:
            out[str(div)] = (any_league, xi, "")
    return out


def summarise(row, md, xi, div_name, now):
    teams = {}
    for side in ("home", "away"):
        tid = str(row.get(f"{side}_team_id") or "")
        teams[tid] = f"{row.get(f'{side}_club_name') or ''} – {row.get(f'{side}_team_name') or ''}".strip(" –")
    raw = [i for i in ((md or {}).get("innings") or []) if i.get("runs") not in (None, "") or i.get("bat")]
    inn = [_innings(i) for i in raw]
    res = ((md or {}).get("result_description") or row.get("result_description") or "").strip()
    max_overs = _int(row.get("no_of_overs") or (md or {}).get("no_of_overs"))
    if res or ((md or {}).get("result") or "").strip() not in ("", "M"):
        status = "result"
    elif not inn:
        status = "not started"
    else:
        cur = inn[-1]
        done = (cur["w"] or 0) >= 10 or (max_overs and _balls(cur["o"]) >= max_overs * 6) or bool(raw[-1].get("declared"))
        status = "innings break" if len(inn) == 1 and done else "live"
    chase = None
    if len(inn) == 2 and status == "live" and inn[0]["r"] is not None:
        chase = {"need": max(0, inn[0]["r"] + 1 - (inn[1]["r"] or 0)),
                 "balls_left": (max_overs * 6 - _balls(inn[1]["o"])) if max_overs else None, "batting": inn[1]["t"]}
    g = {"key": f"L|{_int(row.get('id'))}", "id": _int(row.get("id")), "date": datetime.strptime(row["match_date"], "%d/%m/%Y").strftime("%Y-%m-%d"),
         "xi": xi, "div": div_name or row.get("competition_name") or "", "start": (row.get("match_time") or "")[:5], "max_overs": max_overs,
         "teams": teams, "h": str(row.get("home_team_id") or ""), "a": str(row.get("away_team_id") or ""), "res": res,
         "status": status, "inn": inn, "chase": chase, "updated": now}
    return no_markup(g)


def _thin(hist, cap=60):
    """Keep the whole game on the chart: past the cap, every other point of the older half goes (never the newest)."""
    while len(hist) > cap:
        half = len(hist) // 2
        hist = hist[:half][::2] + hist[half:]
    return hist


def add_wincast(g, m, old):
    """WinCast on a live game: wc = {team id: chance %}, wch = [[balls bowled in the game, home... first-listed side %]]
    kept across checks (a point added when the chance moves), wcn = games the curve was fitted on."""
    g["wc"] = None
    if (old or {}).get("wch"):
        g["wch"], g["wcn"] = old["wch"], old.get("wcn")     # a finished game keeps its chart
    if not m or g["status"] not in ("live", "innings break") or not g["inn"]:
        return g
    p = wincast.chance(m, g.get("max_overs"), g["inn"], first_done=g["status"] == "innings break")
    if p is None:
        return g
    first = g["inn"][0]["t"]
    other = g["a"] if first == g["h"] else g["h"]
    pf = int(round(p * 100))
    g["wc"] = {first: pf, other: 100 - pf}
    ph = g["wc"].get(g["h"], 50)
    at = sum(_balls(i["o"]) for i in g["inn"])
    hist = list((old or {}).get("wch") or [])
    if not hist or hist[-1][1] != ph or hist[-1][0] != at:
        hist = [h for h in hist if h[0] < at] + [[at, ph]]
    g["wch"], g["wcn"], g["wcf"] = _thin(hist), m["n"], m.get("from")
    return g


def collect(client, cfg, day, league_dir, prev, state, now=None):
    """Today's rows. prev: {key: row} from the last check (finished games are reused, not fetched again)."""
    now = now or datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")
    divs = our_divisions(day, league_dir, state)
    models = {}
    rows, ddmm = [], datetime.strptime(day, "%Y-%m-%d").strftime("%d/%m/%Y")
    for lid in sorted({v[0] for v in divs.values() if v[0]}):
        for m in client.matches(lid, int(day[:4])):
            div = str(m.get("competition_id") or "")
            if (m.get("match_date") or "") != ddmm or div not in divs:
                continue
            key = f"L|{_int(m.get('id'))}"
            old = prev.get(key)
            if old and old.get("status") == "result":
                rows.append(old); continue
            try:
                md = client.match_detail(m["id"])
            except Exception as e:   # one broken scorecard: keep its last check (or leave it out), carry on with the rest
                print(f"League live: game {m.get('id')}: {e}")
                if old:
                    rows.append(old)
                continue
            xi = divs[div][1]
            if xi not in models:
                try:
                    models[xi] = wincast.model(league_dir, xi)
                except Exception as e:   # WinCast is a nice-to-have: the score still saves without it
                    print(f"League live: WinCast not available ({e})"); models[xi] = None
            row = summarise(m, md, xi, divs[div][2], now)
            try:
                add_wincast(row, models[xi], old)
            except Exception as e:   # never costs the score itself
                print(f"League live: WinCast skipped for game {row['id']} ({e})"); row["wc"] = None
            rows.append(row)
    return rows


def changed(rows, prev):
    strip = lambda r: {k: v for k, v in (r or {}).items() if k != "updated"}
    return [r for r in rows if strip(r) != strip(prev.get(r["key"]))]


def _rest(path, key, data=None, method="GET", prefer=None):
    req = urllib.request.Request(path, data=data, method=method)
    for h, v in (*key_headers(key).items(), ("Content-Type", "application/json")):
        req.add_header(h, v)
    if prefer:
        req.add_header("Prefer", prefer)
    return req


def previous(day):
    url, key = (os.environ.get("SUPABASE_URL") or "").rstrip("/"), os.environ.get("SUPABASE_SERVICE_KEY") or ""
    if not url or not key:
        return {}
    q = urllib.parse.urlencode({"select": "data", "game_key": "like.L|*", "updated_at": f"gte.{day}T00:00:00+01:00"})   # today's rows only
    try:
        with urllib.request.urlopen(_rest(url + "/rest/v1/live_scores?" + q, key), timeout=20) as r:
            return {x["data"]["key"]: x["data"] for x in json.load(r) if (x.get("data") or {}).get("date") == day}
    except Exception as e:
        print(f"League live: couldn't read the last check ({e}); fetching every game.")
        return {}


def save(rows):
    url, key = (os.environ.get("SUPABASE_URL") or "").rstrip("/"), os.environ.get("SUPABASE_SERVICE_KEY") or ""
    if not url or not key:
        return "Supabase not set up - not saved."
    body = json.dumps([{"game_key": r["key"], "data": r, "updated_at": r["updated"]} for r in rows]).encode()
    try:
        with urllib.request.urlopen(_rest(url + "/rest/v1/live_scores?on_conflict=game_key", key, body, "POST", "resolution=merge-duplicates,return=minimal"), timeout=20):
            return f"saved {len(rows)} game(s)."
    except Exception as e:
        return f"couldn't save ({e})."


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--date"); ap.add_argument("--fixtures"); ap.add_argument("--dry", action="store_true")
    a = ap.parse_args()
    from pc_api import PlayCricketClient, FixtureClient, PlayCricketError
    import bank_holidays
    cfg = load_json(os.path.join(HERE, "config.json"))
    day = a.date or bank_holidays.uk_today().isoformat()
    state = load_json(os.path.join(HERE, "state.json"), {}) or {}
    client = FixtureClient(a.fixtures) if a.fixtures else PlayCricketClient(os.environ.get("PLAY_CRICKET_API_TOKEN"), 1.0)
    prev = {} if a.dry else previous(day)
    try:
        rows = collect(client, cfg, day, os.path.join(os.path.dirname(HERE), "docs", "league"), prev, state)
    except PlayCricketError as e:
        print(f"League live: couldn't reach Play-Cricket ({e})."); return
    if not rows:
        print(f"League live: no league games in Hessle's divisions on {day}."); return
    for r in rows:
        line = " / ".join(f"{r['teams'].get(i['t'], '?')} {i['r']}/{i['w']} ({i['o']})" for i in r["inn"]) or "not started"
        print(f"  {r['xi']} XI division: {r['status']} - {line}")
    new = changed(rows, prev)
    if a.dry:
        print(f"League live: dry run, {len(new)} changed, nothing saved."); return
    print("League live: " + (save(new) if new else "nothing changed."))


if __name__ == "__main__":
    main()

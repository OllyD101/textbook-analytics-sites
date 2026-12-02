"""Live scores: on match days, today's Hessle games from Play-Cricket, every few minutes, for the site's scoreboard.

Play-Cricket's scorecards fill in during a game when the scorer uses the Play-Cricket Scorer app with live scoring on.
Each game's score is saved to Supabase (table live_scores, see alerts/live_scores_setup.sql); the site reads it every
minute, so the score moves without the site having to be rebuilt.

    python pipeline/livescore.py                          # today's games (UK date)
    python pipeline/livescore.py --date 2026-04-25 --fixtures tests/fixtures --dry   # test: print, save nothing
"""
import argparse
import json
import os
import sys
import urllib.request
from datetime import datetime, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)


def _n(v, cast=int):
    try:
        return cast(float(v)) if cast is int else cast(v)
    except (TypeError, ValueError):
        return None


def _balls(overs):
    """'22.5' overs -> 137 balls"""
    try:
        o, _, b = str(overs or "0").partition(".")
        return int(o) * 6 + int(b or 0)
    except ValueError:
        return 0


def _short(name):
    p = (name or "").split()
    return p[-1] if p else ""


AT_CREASE = {"not out", "no", "retired not out", ""}


def summarise(md, listing, cfg, now=None):
    """One game's live state from its match_detail (and listing row), or None if it isn't a Hessle game."""
    from run import hessle_xi
    team = hessle_xi(listing or md, cfg) or hessle_xi(md, cfg)
    if not team:
        return None
    club = cfg["club_name_match"].lower()
    home = club in (md.get("home_club_name") or (listing or {}).get("home_club_name") or "").lower()
    us_id = str(md.get("home_team_id") if home else md.get("away_team_id"))
    opp = (md.get("away_club_name") if home else md.get("home_club_name")) or ""
    max_overs = _n((listing or {}).get("no_of_overs") or md.get("no_of_overs"))
    inns = []
    for i in md.get("innings") or []:
        runs, wk = _n(i.get("runs")), _n(i.get("wickets"))
        bat = i.get("bat") or []
        if runs is None and not bat:
            continue
        us = str(i.get("team_batting_id")) == us_id or club in (i.get("team_batting_name") or "").lower()
        batters = [b for b in bat if (b.get("how_out") or "").strip().lower() in AT_CREASE and ((_n(b.get("balls")) or 0) > 0 or (_n(b.get("runs")) or 0) > 0)]
        bowl = sorted(i.get("bowl") or [], key=lambda b: (-(_n(b.get("wickets")) or 0), _n(b.get("runs")) or 0))
        inns.append({"side": "Hessle" if us else opp, "us": us, "runs": runs or 0, "wkts": wk or 0, "overs": i.get("overs") or "0",
                     "declared": bool(i.get("declared")),
                     "batters": [{"name": b.get("batsman_name"), "runs": _n(b.get("runs")) or 0, "balls": _n(b.get("balls"))} for b in batters[:2]],
                     "best_bowler": ({"name": bowl[0].get("bowler_name"), "w": _n(bowl[0].get("wickets")) or 0, "r": _n(bowl[0].get("runs")) or 0} if bowl else None)})
    result = (md.get("result_description") or "").strip()
    if result or (md.get("result") or "").strip() not in ("", "M"):
        status = "result"
    elif not inns:
        status = "not started"
    else:
        cur = inns[-1]
        done = cur["wkts"] >= 10 or (max_overs and _balls(cur["overs"]) >= max_overs * 6) or cur["declared"]
        status = "innings break" if len(inns) == 1 and done else "live"
    chase = None
    if len(inns) == 2 and status == "live":
        target = inns[0]["runs"] + 1
        need = target - inns[1]["runs"]
        left = (max_overs * 6 - _balls(inns[1]["overs"])) if max_overs else None
        chase = {"target": target, "need": max(0, need), "balls_left": left, "batting": inns[1]["side"]}
    return {"key": f"{md.get('match_date') or (listing or {}).get('match_date')}|{team}", "team": team, "opponent": opp, "home": home,
            "status": status, "result": result, "max_overs": max_overs, "innings": inns, "chase": chase, "match_id": md.get("id"),
            "updated": (now or datetime.now(timezone.utc)).replace(microsecond=0).isoformat().replace("+00:00", "Z")}


def save(rows):
    url, key = (os.environ.get("SUPABASE_URL") or "").rstrip("/"), os.environ.get("SUPABASE_SERVICE_KEY") or ""
    if not url or not key:
        return "Supabase not set up - not saved."
    body = [{"game_key": r["key"], "data": r, "updated_at": r["updated"]} for r in rows]
    req = urllib.request.Request(url + "/rest/v1/live_scores?on_conflict=game_key", data=json.dumps(body).encode(), method="POST")
    for h, v in (("apikey", key), ("Authorization", "Bearer " + key), ("Content-Type", "application/json"),
                 ("Prefer", "resolution=merge-duplicates,return=minimal")):
        req.add_header(h, v)
    try:
        with urllib.request.urlopen(req, timeout=20):
            return f"saved {len(rows)} game(s)."
    except Exception as e:
        return f"couldn't save ({e}). Has alerts/live_scores_setup.sql been run?"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--date"); ap.add_argument("--fixtures"); ap.add_argument("--dry", action="store_true")
    a = ap.parse_args()
    from run import load_json
    from pc_api import PlayCricketClient, FixtureClient, PlayCricketError
    import bank_holidays
    cfg = load_json(os.path.join(HERE, "config.json"))
    site_id = os.environ.get("PLAY_CRICKET_SITE_ID") or cfg.get("site_id")
    day = datetime.strptime(a.date, "%Y-%m-%d").date() if a.date else bank_holidays.uk_today()
    try:
        client = FixtureClient(a.fixtures) if a.fixtures else PlayCricketClient(os.environ.get("PLAY_CRICKET_API_TOKEN"), 0.5)
        listing = [m for m in client.matches(site_id, day.year) if (m.get("match_date") or "") == day.strftime("%d/%m/%Y")]
    except PlayCricketError as e:
        print(f"Live scores: couldn't reach Play-Cricket ({e})."); return
    from run import hessle_xi
    rows = []
    for m in listing:
        if not hessle_xi(m, cfg):
            continue
        try:
            md = client.match_detail(m["id"])
        except PlayCricketError as e:
            print(f"Live scores: game {m.get('id')}: {e}"); continue
        r = summarise(md or {}, m, cfg) if md else None
        if r:
            rows.append(r)
    if not rows:
        print(f"Live scores: no Hessle games on {day}."); return
    for r in rows:
        line = " / ".join(f"{i['side']} {i['runs']}/{i['wkts']} ({i['overs']})" for i in r["innings"]) or "not started"
        print(f"  {r['team']} XI v {r['opponent']}: {r['status']} - {line}")
    print("Live scores: " + ("dry run, nothing saved." if a.dry else save(rows)))


if __name__ == "__main__":
    main()

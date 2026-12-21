"""League games: every game in each Hessle division, with its scorecard, one file per season and XI in docs/league/.

    python pipeline/league_games.py                       # mode from PIPELINE_MODE (default dry_run)
    python pipeline/league_games.py --mode publish --seasons 2022-2026 --max-details 2000

Only new or changed scorecards are fetched (by Play-Cricket's last_updated); a cap per run spreads a backfill over
several runs. League data never goes into data.json or Hessle's stats.
"""
import os
import sys
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pc_api import PlayCricketError  # noqa: E402
from run import hessle_xi, no_markup  # noqa: E402

LOOK = 8          # Hessle matches looked at per XI before giving up on finding a league game


def find_divisions(client, cfg, season, site_id):
    """{xi: {league_id, division_id, note}} from one of each XI's own league games that season."""
    by_xi = {}
    for m in client.matches(site_id, season):
        xi = hessle_xi(m, cfg)
        if xi:
            by_xi.setdefault(xi, []).append(m)
    out = {}
    for xi in sorted(set(cfg["teams"].values())):
        x = out[xi] = {"league_id": None, "division_id": None, "note": None}
        own_error = None
        for m in by_xi.get(xi, [])[:LOOK]:
            if m.get("competition_type") not in (None, "", "League"):
                continue
            try:
                md = client.match_detail(m.get("id"))
            except PlayCricketError as e:          # one of Hessle's own scorecards: says nothing about the league site
                own_error = str(e); continue
            if md and md.get("competition_type") == "League" and md.get("competition_id"):
                x["division_id"] = str(md["competition_id"])
                x["league_id"] = str(m.get("league_id") or md.get("league_id") or "") or None
                break
        if not x["division_id"]:
            x["note"] = "no league division found" + (f" (a Hessle scorecard failed: {own_error})" if own_error else "")
        elif not x["league_id"]:
            x["note"] = "no league id"
    return out


def _int(v):
    try:
        return int(str(v).strip())
    except (TypeError, ValueError):
        return None


def _date(d):
    """Play-Cricket's dd/mm/yyyy as yyyy-mm-dd."""
    try:
        return datetime.strptime(str(d).strip(), "%d/%m/%Y").strftime("%Y-%m-%d")
    except ValueError:
        return str(d or "")


def _innings(i):
    bat = [[b.get("batsman_name") or "", str(b.get("batsman_id") or ""), _int(b.get("runs")), (_int(b.get("balls")) or None),
            b.get("how_out") or "", b.get("bowler_name") or ""] for b in (i.get("bat") or [])]
    bowl = [[b.get("bowler_name") or "", str(b.get("bowler_id") or ""), str(b.get("overs") or ""), _int(b.get("maidens")),
             _int(b.get("runs")), _int(b.get("wickets"))] for b in (i.get("bowl") or [])]
    return {"t": str(i.get("team_batting_id") or ""), "r": _int(i.get("runs")), "w": _int(i.get("wickets")), "o": str(i.get("overs") or ""),
            "x": _int(i.get("total_extras")), "bat": bat, "bowl": bowl}


def compact_game(row, md):
    """One game from a result_summary row and its match_detail (None: the scorecard isn't fetched yet, inn = [])."""
    g = {"id": _int(row.get("id")), "d": _date(row.get("match_date")), "h": str(row.get("home_team_id") or ""),
         "a": str(row.get("away_team_id") or ""), "res": row.get("result_description") or "", "lu": row.get("last_updated") or "",
         "inn": [_innings(i) for i in ((md or {}).get("innings") or [])]}
    return no_markup(g)


def check_game(g):
    """A sentence when an innings' batting runs plus extras don't make its total (innings with no batting are skipped)."""
    off = []
    for i in g.get("inn") or []:
        if not i["bat"] or i["r"] is None:
            continue
        got = sum(b[2] or 0 for b in i["bat"]) + (i["x"] or 0)
        if got != i["r"]:
            off.append(f"{i['r']} total but batting + extras make {got}")
    return f"Game {g['id']} ({g['d']}): " + "; ".join(off) if off else None


def update_division(client, existing, season, xi, league_id, division_id, budget):
    """The division's file brought up to date; budget = {"left": n} is shared by all divisions in a run."""
    rows = client.result_summary(league_id, season, division_id)
    old = {g["id"]: g for g in (existing or {}).get("games", [])}
    teams = dict((existing or {}).get("teams") or {})
    changes = {"added": 0, "updated": 0, "removed": 0, "waiting": 0, "checks": []}
    games, name = [], (existing or {}).get("division_name")
    for r in rows:
        mid = _int(r.get("id"))
        name = r.get("competition_name") or name
        for side in ("home", "away"):
            tid = str(r.get(f"{side}_team_id") or "")
            if tid:
                teams[tid] = no_markup(f"{r.get(f'{side}_club_name') or ''} – {r.get(f'{side}_team_name') or ''}".strip(" –"))
        prev = old.get(mid)
        if prev and prev.get("lu") == (r.get("last_updated") or "") and prev.get("inn"):
            games.append(prev); continue
        md = None
        if budget["left"] > 0:
            budget["left"] -= 1
            try:
                md = client.match_detail(mid)
            except PlayCricketError as e:
                changes["checks"].append(f"Game {mid}: scorecard not fetched ({e})")
        g = compact_game(r, md)
        if not g["inn"]:
            changes["waiting"] += 1
            if prev and prev.get("inn"):               # keep the old scorecard (and its date, so it's fetched next time)
                g["inn"], g["lu"] = prev["inn"], prev.get("lu", "")
        changes["updated" if prev else "added"] += 1
        msg = check_game(g)
        if msg:
            changes["checks"].append(msg)
        games.append(g)
    changes["removed"] = len(set(old) - {g["id"] for g in games})
    games.sort(key=lambda g: (g["d"], g["id"] or 0), reverse=True)
    f = {"season": str(season), "xi": xi, "league_id": str(league_id), "division_id": str(division_id), "division_name": name,
         "updated": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC"), "teams": teams, "games": games}
    return f, changes

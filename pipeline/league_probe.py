"""League access probe: can Hessle's Play-Cricket key read the league's division games, and what do they hold?

    python pipeline/league_probe.py --season 2026            # needs PLAY_CRICKET_API_TOKEN (and PLAY_CRICKET_SITE_ID)
    python pipeline/league_probe.py --season 2026 --fixtures tests/fixtures

For each Hessle XI it finds the league and division from one of that XI's own league games, asks the league's site for
the division's results, and opens one other club's scorecard. It writes nothing and prints counts only (no names, no URL).
About a dozen requests in all.
"""
import argparse
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pc_api import FixtureClient, PlayCricketClient, PlayCricketError  # noqa: E402
from run import hessle_xi  # noqa: E402

LOOK = 8          # Hessle matches looked at per XI before giving up on finding a league game


def _sample(md):
    inns = md.get("innings") or []
    bat = [b for i in inns for b in (i.get("bat") or [])]
    bowl = [b for i in inns for b in (i.get("bowl") or [])]
    def balls(b):
        try:
            return int(b.get("balls") or 0) > 0
        except ValueError:
            return False
    return {"match_id": md.get("id"), "innings": len(inns), "batters": len(bat),
            "balls_share": round(sum(balls(b) for b in bat) / len(bat), 2) if bat else 0.0, "bowlers": len(bowl)}


def probe(client, cfg, season, site_id=None):
    club = cfg["club_name_match"].lower()
    out = {"season": str(season), "xis": {}}
    listing = client.matches(site_id, season)
    by_xi = {}
    for m in listing:
        xi = hessle_xi(m, cfg)
        if xi:
            by_xi.setdefault(xi, []).append(m)
    for xi in sorted(set(cfg["teams"].values())):
        x = out["xis"][xi] = {"league_id": None, "division_id": None, "results": None, "error": None, "sample": None, "note": None}
        for m in by_xi.get(xi, [])[:LOOK]:
            if m.get("competition_type") not in (None, "", "League"):
                continue
            try:
                md = client.match_detail(m.get("id"))
            except PlayCricketError as e:
                x["error"] = str(e); continue
            if md and md.get("competition_type") == "League" and md.get("competition_id"):
                x["division_id"] = str(md["competition_id"])
                x["league_id"] = str(m.get("league_id") or md.get("league_id") or "") or None
                break
        if not x["division_id"]:
            x["note"] = x["note"] or "no league division found"; continue
        if not x["league_id"]:
            x["note"] = "no league id"; continue
        x["error"] = None
        try:
            res = client.result_summary(x["league_id"], season, x["division_id"])
        except PlayCricketError as e:
            x["error"] = str(e); continue
        x["results"] = len(res)
        other = next((r for r in res if club not in (r.get("home_club_name") or "").lower() and club not in (r.get("away_club_name") or "").lower()), None)
        if not other:
            x["note"] = "no other club's game to open"; continue
        try:
            md = client.match_detail(other.get("id"))
        except PlayCricketError as e:
            x["note"] = f"couldn't open a scorecard: {e}"; continue
        x["sample"] = _sample(md) if md else None
        if not md:
            x["note"] = "the other club's scorecard came back empty"
    return out


def report_lines(result):
    lines, read, refused = [f"League access probe, season {result['season']}"], False, False
    for xi, x in sorted(result["xis"].items()):
        name = f"{xi} XI"
        if x["error"] and x["results"] is None:
            refused = True
            what = x["error"].split(" refused ", 1)
            lines.append(f"{name}: league site refused {what[1].strip()}" if len(what) == 2 else f"{name}: {x['error']}")
        elif x["results"] is None:
            lines.append(f"{name}: {x['note']}")
        else:
            read = True
            s = x["sample"]
            line = f"{name}: division {x['division_id']} — {x['results']} results"
            if s:
                line += f"; sample scorecard {s['innings']} innings, {s['batters']} batters ({round(100 * s['balls_share'])}% with balls), {s['bowlers']} bowlers"
            elif x["note"]:
                line += f"; {x['note']}"
            lines.append(line)
    lines.append("Answer: the key CAN read league games" if read else
                 "Answer: the key CANNOT read league games" if refused else "Answer: unclear - no division could be asked (see above)")
    return lines


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--season", default="2026")
    ap.add_argument("--fixtures")
    a = ap.parse_args()
    cfg = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "config.json")))
    site_id = os.environ.get("PLAY_CRICKET_SITE_ID") or cfg.get("site_id")
    try:
        client = FixtureClient(a.fixtures) if a.fixtures else PlayCricketClient(os.environ.get("PLAY_CRICKET_API_TOKEN"), cfg.get("pause_seconds", 1.0))
        lines = report_lines(probe(client, cfg, a.season, site_id))
    except PlayCricketError as e:
        print(str(e)); sys.exit(1)
    print("\n".join(lines))
    summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary:
        with open(summary, "a") as f:
            f.write("\n".join(["### " + lines[0]] + ["- " + l for l in lines[1:]]) + "\n")


if __name__ == "__main__":
    main()

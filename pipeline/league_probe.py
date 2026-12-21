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
    """Per XI: league_id, division_id, results (count or None), error (the league site's own failure), sample, note and
    status: read | partly | hessle_only | empty | refused | unreachable | none (no division could be asked)."""
    club = cfg["club_name_match"].lower()
    out = {"season": str(season), "xis": {}}
    listing = client.matches(site_id, season)
    by_xi = {}
    for m in listing:
        xi = hessle_xi(m, cfg)
        if xi:
            by_xi.setdefault(xi, []).append(m)
    for xi in sorted(set(cfg["teams"].values())):
        x = out["xis"][xi] = {"league_id": None, "division_id": None, "results": None, "error": None, "sample": None, "note": None, "status": "none"}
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
            x["note"] = "no league division found" + (f" (a Hessle scorecard failed: {own_error})" if own_error else ""); continue
        if not x["league_id"]:
            x["note"] = "no league id"; continue
        try:
            res = client.result_summary(x["league_id"], season, x["division_id"])
        except PlayCricketError as e:
            x["error"] = str(e)
            x["status"] = "refused" if any(f"(HTTP {c})" in x["error"] for c in (401, 403)) else "unreachable"
            continue
        x["results"] = len(res)
        if not res:
            x["status"] = "empty"
            x["note"] = "the league site returned no results (may mean not allowed, or no games entered for this season)"; continue
        other = next((r for r in res if club not in (r.get("home_club_name") or "").lower() and club not in (r.get("away_club_name") or "").lower()), None)
        if not other:
            x["status"] = "hessle_only"; x["note"] = "no other club's game to open"; continue
        try:
            md = client.match_detail(other.get("id"))
        except PlayCricketError as e:
            x["status"] = "partly"; x["note"] = f"couldn't open another club's scorecard: {e}"; continue
        if not md:
            x["status"] = "partly"; x["note"] = "another club's scorecard came back empty"; continue
        x["sample"] = _sample(md); x["status"] = "read"
    return out


def report_lines(result):
    lines = [f"League access probe, season {result['season']}"]
    seen = set()
    for xi, x in sorted(result["xis"].items()):
        name, st = f"{xi} XI", x["status"]
        seen.add(st)
        if st == "refused":
            lines.append(f"{name}: league site refused {x['error'].split(' refused ', 1)[-1].strip()}")
        elif st == "unreachable":
            lines.append(f"{name}: couldn't reach the league site ({x['error']}) - try again later")
        elif st == "none":
            lines.append(f"{name}: {x['note']}")
        else:
            line = f"{name}: division {x['division_id']} — {x['results']} results"
            s = x["sample"]
            if s:
                line += f"; sample scorecard {s['innings']} innings, {s['batters']} batters ({round(100 * s['balls_share'])}% with balls), {s['bowlers']} bowlers"
            elif x["note"]:
                line += f"; {x['note']}"
            lines.append(line)
    if seen & {"read", "hessle_only"}:
        answer = "Answer: the key CAN read league games"
    elif "partly" in seen:
        answer = "Answer: PARTLY - the key can list league results but not open other clubs' scorecards"
    elif "refused" in seen:
        answer = "Answer: the key CANNOT read league games"
    elif "empty" in seen:
        answer = "Answer: UNCLEAR - the league site answered with no results (it may not allow this key, or nothing is entered yet)"
    else:
        answer = "Answer: UNCLEAR - no division could be asked, or Play-Cricket couldn't be reached (see above)"
    lines.append(answer)
    return lines


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--season", default="2026", type=lambda v: v if v.isdigit() and len(v) == 4 else ap.error("--season must be a year like 2026"))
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

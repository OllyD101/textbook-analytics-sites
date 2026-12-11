"""Man of the Match and Player of the Month by Match Value (from the date in config).

Match Value measures each contribution in runs, judged only against that match:
  Batting  = runs + tempo_weight x (runs - balls x match scoring rate off the bat / 6)
             (innings with no balls recorded, or estimated balls, score on runs only)
  Bowling  = wickets x W + (match run rate x overs - runs conceded)
  Catch / stumping = catch_share x W, taken from the bowler's share of that wicket
  Run-out  = runout_share x W         Caught-and-bowled stays fully with the bowler
  Tie-break: higher Match Value, then more wickets, then more runs.

Rules (agreed with the club):
  * Awards are calculated once and then frozen. Nothing here ever recalculates or
    overwrites an existing award, so a corrected scorecard can't change a winner.
  * Matches before `match_value_from` keep their existing awards (from the Impact formula in
    Hessle2025.xlsx) exactly as they are. Games and months before then with no award at all
    (e.g. seasons before 2018, which the club has no records for) get one by Match Value, once.
  * A captain can override either award via pipeline/manual/*.csv (applied after this).
"""
from collections import defaultdict
from datetime import date, datetime, timedelta

num = lambda v: isinstance(v, (int, float)) and not isinstance(v, bool)


def _no_award_warning(data, m, report):
    """A game with no scorecard rows can't have an award worked out. Say so, unless it's an old team sheet with no
    individual scores (there's nothing to award it on, and nothing to chase)."""
    if any((r["Date"], r["Team"]) == (m["Date"], m["Team"]) for r in data.get("appearances", [])):
        return
    report["warnings"].append(f"{m['Date']} {m['Team']} XI v {m['Opponent']}: no scorecard rows, so no Man of the Match yet")


def _b6(o):
    o = o or 0
    w = int(o)
    return w * 6 + int(round((o - w) * 10))


def _key(r):
    return (r["Date"], r["Team"], r["Opponent"])


# Placeholder names for players the scorecard doesn't name: never a candidate for an award (same list as
# NOT_PLAYERS in fantasy.py and in the dashboard). Their catches still count against the bowler's share.
NOT_PLAYERS = {"Unsure"}


def drop_placeholder_awards(data, report):
    """Remove any Man of the Match / Player of the Month held by a placeholder, so it's re-awarded properly."""
    gone = [r for r in data.get("motm", []) if r.get("MOTM") in NOT_PLAYERS]
    data["motm"] = [r for r in data.get("motm", []) if r.get("MOTM") not in NOT_PLAYERS]
    for r in gone:
        report.setdefault("awards", []).append(f"Man of the Match {r['Date']} {r['Team']} XI was '{r['MOTM']}' (not a player) - re-awarded below")
    months = [m for r in data.get("potm", []) if r.get("player") in NOT_PLAYERS for m in r["months"]]
    data["potm"] = [r for r in data.get("potm", []) if r.get("player") not in NOT_PLAYERS]
    for mo in months:
        report.setdefault("awards", []).append(f"Player of the Month {mo} was a placeholder - re-awarded below")
    return len(gone) + len(months)


def match_value(data, m, cfg):
    """Per-player Match Value for one match: {player: {'bat','bowl','field','total','wkts','runs'}}."""
    W, cs, rs, tw = cfg["wicket_value"], cfg["catch_share"], cfg["runout_share"], cfg["tempo_weight"]
    k = _key(m)
    bat = [r for r in data["batting"] if _key(r) == k]
    bowl = [r for r in data["bowling"] if _key(r) == k]
    fld = [r for r in data["fielding"] if _key(r) == k]
    kp = [r for r in data["keeping"] if _key(r) == k]
    balls = _b6(m.get("Overs Batted")) + _b6(m.get("Overs Bowled"))
    overs = balls / 6 if balls else 0
    off_bat = sum(r["Runs"] for r in bat if num(r.get("Runs"))) + max(
        0, sum(r.get("Runs") or 0 for r in bowl) - sum((r.get("Wides") or 0) + (r.get("No Balls") or 0) for r in bowl))
    bat_rr = off_bat / overs if overs else 0
    rr = ((m.get("Runs Scored") or 0) + (m.get("Runs Conceded") or 0)) / overs if overs else 0
    v = defaultdict(lambda: {"bat": 0.0, "bowl": 0.0, "field": 0.0, "wkts": 0, "runs": 0})
    for r in bat:
        if r.get("Dismissal") == "DNB" or not num(r.get("Runs")):
            continue
        b = r["Balls"] if num(r.get("Balls")) and r["Balls"] > 0 and not r.get("BallsEstimated") else None
        v[r["Batter"]]["bat"] += r["Runs"] + (tw * (r["Runs"] - bat_rr * b / 6) if b else 0)
        v[r["Batter"]]["runs"] += r["Runs"]
    for r in bowl:
        ov = _b6(r.get("Overs")) / 6
        w = r.get("Wickets") or 0
        v[r["Bowler"]]["bowl"] += w * W + (rr * ov - (r.get("Runs") or 0))
        v[r["Bowler"]]["wkts"] += w
    for rows, who in ((fld, "Fielder"), (kp, "Keeper")):
        for r in rows:
            p, bw, dis = r.get(who), r.get("Bowler"), r.get("Dismissal")
            if not p:
                continue
            if dis == "Run Out":
                v[p]["field"] += rs * W
            elif dis in ("Caught", "Stumping", "Stumped") and p != bw:
                v[p]["field"] += cs * W
                if bw:
                    v[bw]["bowl"] -= cs * W
    for p, x in v.items():
        x["total"] = x["bat"] + x["bowl"] + x["field"]
    return {p: x for p, x in v.items() if p not in NOT_PLAYERS}


def ranked(values):
    return sorted(values, key=lambda p: (round(values[p]["total"], 6), values[p]["wkts"], values[p]["runs"]), reverse=True)


def award_match_of_the_match(data, cfg, report, today=None):
    """Add a Match Value MoTM for every eligible match that doesn't have one yet. From match_value_from, an automatic
    award is worked out again on each run for motm_settle_days after the game (scorers' corrections count), then frozen."""
    start = cfg["match_value_from"]
    today = today or date.today()
    settle = timedelta(days=cfg.get("motm_settle_days", 0))
    previous = {}
    if settle:
        keep = []
        for r in data.get("motm", []):
            if (r.get("Source") == "Match Value" and r["Date"] >= start
                    and today < date.fromisoformat(r["Date"]) + settle):
                previous[(r["Date"], r["Team"])] = r["MOTM"]   # still settling: worked out again below
            else:
                keep.append(r)
        data["motm"] = keep
    have = {(r["Date"], r["Team"]) for r in data.get("motm", [])}
    added = 0
    all_seasons = set(cfg.get("match_value_all_seasons_teams", []))   # e.g. the 3rd XI, whose past games have no awards
    for m in sorted(data["matches"], key=lambda m: (m["Date"], m["Team"])):
        if (m["Date"], m["Team"]) in have:
            continue  # existing awards are frozen
        if m["Date"] < start and m["Team"] not in all_seasons:
            continue  # earlier seasons keep their existing award
        vals = match_value(data, m, cfg)
        if not vals:
            _no_award_warning(data, m, report)
            continue
        order = ranked(vals)
        win = order[0]
        data.setdefault("motm", []).append({"Date": m["Date"], "Opponent": m["Opponent"], "Team": m["Team"], "MOTM": win,
                                            "Source": "Match Value", "Match Value": round(vals[win]["total"], 1)})
        before = previous.get((m["Date"], m["Team"]))
        if before == win:
            continue  # unchanged while settling: not a new award
        added += 1
        runner = f"; runner-up {order[1]} {vals[order[1]]['total']:.0f}" if len(order) > 1 else ""
        if before:
            runner += f" (was {before}, scorecard corrected)"
        report.setdefault("awards", []).append(f"Man of the Match {m['Date']} {m['Team']} XI v {m['Opponent']}: {win} ({vals[win]['total']:.0f}{runner})")
    return added


def _month_label(d):
    return datetime.strptime(d, "%Y-%m-%d").strftime("%b %Y")


def award_player_of_the_month(data, cfg, report, today=None):
    """Once a month is over (plus a few days' grace for late scorecards), award it once and freeze it."""
    today = today or date.today()
    start = cfg["match_value_from"]
    grace = timedelta(days=cfg.get("potm_grace_days", 3))
    awarded = {m for r in data.get("potm", []) for m in r["months"]}
    totals = defaultdict(lambda: defaultdict(float))
    games = defaultdict(lambda: defaultdict(int))
    past = cfg.get("match_value_past_months", False)   # months before `start` with no award at all
    for m in data["matches"]:
        lab = _month_label(m["Date"])
        if m["Date"] < start and not (past and lab not in awarded):
            continue
        for p, x in match_value(data, m, cfg).items():
            totals[lab][p] += x["total"]
            games[lab][p] += 1
    added = 0
    for lab in sorted(totals, key=lambda s: datetime.strptime(s, "%b %Y")):
        first = datetime.strptime(lab, "%b %Y").date()
        nxt = (first.replace(day=28) + timedelta(days=4)).replace(day=1)
        if lab in awarded or today < nxt + grace:
            continue
        win = max(totals[lab], key=lambda p: (round(totals[lab][p], 6), games[lab][p]))
        entry = next((r for r in data.setdefault("potm", []) if r["player"] == win), None)
        if entry is None:
            entry = {"player": win, "wins": 0, "months": []}
            data["potm"].append(entry)
        entry["months"].append(lab)
        entry["wins"] = len(entry["months"])
        added += 1
        report.setdefault("awards", []).append(f"Player of the Month {lab}: {win} ({totals[lab][win]:.0f} over {games[lab][win]} matches)")
    data["potm"] = sorted(data.get("potm", []), key=lambda r: (-r["wins"], r["player"]))
    return added


def recheck_potm_for_teams(data, cfg, report):
    """Past months (before match_value_from) that now include games for potm_recheck_teams (the 3rd XI, added later):
    Player of the Month passes to a player who played for one of those XIs that month, if their Match Value total
    across all XIs beats the existing winner's and wouldn't have without those games. Stable: rerunning changes nothing."""
    teams = set(cfg.get("potm_recheck_teams", []))
    if not teams:
        return 0
    start = cfg["match_value_from"]
    owner = {m: r["player"] for r in data.get("potm", []) for m in r["months"]}
    totals = defaultdict(lambda: defaultdict(float))
    from_teams = defaultdict(lambda: defaultdict(float))
    games = defaultdict(lambda: defaultdict(int))
    for m in data["matches"]:
        if m["Date"] >= start:
            continue
        lab = _month_label(m["Date"])
        if lab not in owner:
            continue
        for p, x in match_value(data, m, cfg).items():
            totals[lab][p] += x["total"]; games[lab][p] += 1
            if m["Team"] in teams:
                from_teams[lab][p] += x["total"]
    changed = 0
    for lab, tot in totals.items():
        if not from_teams[lab]:
            continue
        cur = owner[lab]
        best = max(tot, key=lambda p: (round(tot[p], 6), games[lab][p]))
        if best == cur or best not in from_teams[lab]:
            continue
        cur_total = tot.get(cur, 0.0)
        if not (tot[best] > cur_total and tot[best] - from_teams[lab][best] <= cur_total):
            continue
        for r in data["potm"]:
            if r["player"] == cur and lab in r["months"]:
                r["months"].remove(lab); r["wins"] = len(r["months"])
        entry = next((r for r in data["potm"] if r["player"] == best), None)
        if entry is None:
            entry = {"player": best, "wins": 0, "months": []}; data["potm"].append(entry)
        entry["months"].append(lab); entry["wins"] = len(entry["months"])
        changed += 1
        report.setdefault("awards", []).append(
            f"Player of the Month {lab}: {best} ({tot[best]:.0f}, incl. {from_teams[lab][best]:.0f} from {'/'.join(sorted(teams))} XI games) "
            f"replaces {cur} ({cur_total:.0f})")
    data["potm"] = sorted([r for r in data["potm"] if r["wins"] > 0], key=lambda r: (-r["wins"], r["player"]))
    return changed


# ---------------------------------------------------------------- awards from the match ratings
# With "method": "ratings" in config.json (awards), every Man of the Match and Player of the Month comes from the
# match ratings out of 10 that the dashboard shows (pipeline/ratings.py), worked out again on every run so the
# site, the awards and the Form page always agree. A captain's line in pipeline/manual/*.csv still wins (applied after).
from ratings import game_ratings, index_by_game, best as best_rated  # noqa: E402


def award_by_ratings(data, cfg, report, today=None):
    today = today or date.today()
    ix = index_by_game(data)
    before_motm = {(r["Date"], r["Team"]): r for r in data.get("motm", [])}
    before_potm = {m: r["player"] for r in data.get("potm", []) for m in r["months"]}
    motm, changes, kept = [], [], 0
    month_r = defaultdict(lambda: defaultdict(list))
    for m in sorted(data["matches"], key=lambda m: (m["Date"], m["Team"])):
        k = (m["Date"], m["Team"])
        rt = game_ratings(ix[k]) if k in ix else {}
        for p, x in rt.items():
            month_r[_month_label(m["Date"])][p].append(x["rating"])
        if not rt:
            if k in before_motm and before_motm[k].get("Source") != "Captain":
                motm.append(before_motm[k]); kept += 1   # no scorecard to rate: the existing award stays
            else:
                _no_award_warning(data, m, report)
            continue
        order = best_rated(rt)
        win = order[0]
        motm.append({"Date": m["Date"], "Opponent": m["Opponent"], "Team": m["Team"], "MOTM": win, "Source": "Rating", "Rating": rt[win]["rating"]})
        was = before_motm.get(k, {}).get("MOTM")
        if was != win:
            changes.append(f"{m['Date']} {m['Team']} XI v {m['Opponent']}: {win} ({rt[win]['rating']:.1f})" + (f", was {was}" if was else ""))
    data["motm"] = motm
    # Player of the Month: best average rating across all XIs in a finished month (2 games or more if anyone has them)
    grace = timedelta(days=cfg.get("potm_grace_days", 3))
    months = defaultdict(list)
    mchanges = []
    for lab in sorted(month_r, key=lambda s: datetime.strptime(s, "%b %Y")):
        first = datetime.strptime(lab, "%b %Y").date()
        nxt = (first.replace(day=28) + timedelta(days=4)).replace(day=1)
        if today < nxt + grace:
            continue
        pl = month_r[lab]
        pool = {p: v for p, v in pl.items() if len(v) >= 2} or pl
        win = sorted(pool, key=lambda p: (-round(sum(pool[p]) / len(pool[p]), 6), -len(pool[p]), p))[0]
        months[win].append(lab)
        if before_potm.get(lab) != win:
            avg = sum(pool[win]) / len(pool[win])
            mchanges.append(f"{lab}: {win} ({avg:.2f} over {len(pool[win])} games)" + (f", was {before_potm[lab]}" if before_potm.get(lab) else ""))
    # months that had an award but no rated games keep it
    for lab, p in before_potm.items():
        if lab not in month_r and not any(lab in v for v in months.values()):
            months[p].append(lab)
    data["potm"] = sorted([{"player": p, "wins": len(ms), "months": ms} for p, ms in months.items()], key=lambda r: (-len(r["months"]), r["player"]))
    aw = report.setdefault("awards", [])
    if changes:
        aw.append(f"Man of the Match from the ratings: {len(changes)} game(s) changed" + (" (first-time ratings run)" if len(changes) > 20 else ""))
        aw += ["  " + c for c in changes[:20]] + ([f"  ...and {len(changes) - 20} more"] if len(changes) > 20 else [])
    if mchanges:
        aw.append(f"Player of the Month from the ratings: {len(mchanges)} month(s) changed")
        aw += ["  " + c for c in mchanges[:20]] + ([f"  ...and {len(mchanges) - 20} more"] if len(mchanges) > 20 else [])
    if kept:
        aw.append(f"{kept} older game(s) have no scorecard to rate, so they keep their existing Man of the Match")
    return len(changes) + len(mchanges)

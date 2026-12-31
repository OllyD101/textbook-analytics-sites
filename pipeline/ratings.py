"""Match ratings out of 10: the same numbers the dashboard shows in each Match Centre and on the Form page.

Keep in step with _mcPerformers / _mcRating in docs/index.html. Estimated balls faced (BallsEstimated) count as no balls: the innings
scores on runs only, with no strike-rate bonus, as in the Match Value awards. For each Hessle player in a game:
  score = runs (+10 for a fifty)
        + strike-rate bonus: (strike rate - 75) x balls / 250, never below -10
        + 22 a wicket (+15 for five or more)
        - economy penalty: (runs per over - 4.5) x overs x 1.2, when above 4.5
        + 8 for each catch, stumping or run-out (the keeper's too)
  rating = 5.5 + 0.04 x score, easing off above 9 so only exceptional games get near 10; between 3 and 10.
"""
import math
from collections import defaultdict

NOT_PLAYERS = {"Unsure"}


def _num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def _did_bat(r):
    return bool(r.get("Dismissal")) and r.get("Dismissal") not in ("DNB", "Absent", "-") and _num(r.get("Runs"))


def true_overs(o):
    """6.3 is six overs and three balls: 6.5 overs, not 6.3."""
    if not _num(o):
        return 0
    whole = int(o)
    return whole + round((o - whole) * 10) / 6


def rating(score):
    r = 5.5 + 0.04 * score
    if r > 9:
        r = 9 + (1 - math.exp(-(r - 9) / 1.2))
    # round half away from zero, as JavaScript's Math.round does for these positive values
    return max(3.0, min(10.0, math.floor(r * 10 + 0.5) / 10))


def index_by_game(data):
    ix = defaultdict(lambda: {"batting": [], "bowling": [], "fielding": [], "keeping": []})
    for k in ("batting", "bowling", "fielding", "keeping"):
        for r in data.get(k, []):
            ix[(r["Date"], r["Team"])][k].append(r)
    return ix


def game_ratings(g):
    """{player: {'score','rating','runs','balls','w','r','o','ct','st','ro'}} for one game's rows (Hessle players)."""
    P = {}

    def get(n):
        return P.setdefault(n, {"runs": 0, "balls": 0, "out": True, "w": 0, "r": 0, "o": 0, "ct": 0, "st": 0, "ro": 0, "played": False})

    for r in sorted(g["batting"], key=lambda r: r.get("Pos") or 99):
        if r.get("Batter") in NOT_PLAYERS or not _did_bat(r):
            continue
        p = get(r["Batter"]); p["runs"] = r["Runs"]; p["balls"] = r["Balls"] if _num(r.get("Balls")) and not r.get("BallsEstimated") else 0; p["played"] = True
        p["out"] = "not out" not in (r.get("Dismissal") or "").lower()
    for r in g["bowling"]:
        if r.get("Bowler") in NOT_PLAYERS:
            continue
        p = get(r["Bowler"]); p["w"] = r["Wickets"] if _num(r.get("Wickets")) else 0; p["r"] = r["Runs"] if _num(r.get("Runs")) else 0; p["o"] = true_overs(r.get("Overs")); p["played"] = True
    for r in g["fielding"]:
        f, dis = r.get("Fielder"), (r.get("Dismissal") or "").lower()
        if not f or f in NOT_PLAYERS:
            continue
        if "caught" in dis:
            get(f)["ct"] += 1
        elif "run out" in dis:
            get(f)["ro"] += 1
    for r in g["keeping"]:
        k, dis = r.get("Keeper"), (r.get("Dismissal") or "").lower()
        if not k or k in NOT_PLAYERS:
            continue
        if "caught" in dis:
            get(k)["ct"] += 1
        elif "stump" in dis:
            get(k)["st"] += 1
    out = {}
    for n, p in P.items():
        if not (p["balls"] or p["runs"] or p["o"] or p["ct"] or p["st"] or p["ro"]):
            continue
        econ = p["r"] / p["o"] if p["o"] else 0
        s = p["runs"] + (10 if p["runs"] >= 50 else 0)
        if p["balls"]:
            s += max(-10, (p["runs"] / p["balls"] * 100 - 75) * p["balls"] / 250)
        s += p["w"] * 22 + (15 if p["w"] >= 5 else 0)
        if p["o"]:
            s -= max(0, econ - 4.5) * p["o"] * 1.2
        s += (p["ct"] + p["st"] + p["ro"]) * 8
        out[n] = dict(p, score=s, rating=rating(s))
    return out


def best(ratings):
    """The top-rated player: highest score, then more wickets, then more runs, then name."""
    return sorted(ratings, key=lambda n: (-round(ratings[n]["score"], 6), -ratings[n]["w"], -ratings[n]["runs"], n))


def line(x):
    """'29 (31) · 1/18 · 1 ct', the same summary the dashboard shows."""
    bits = []
    if x["balls"] or x["runs"]:
        bits.append(f"{x['runs']}{'' if x['out'] else '*'}" + (f" ({x['balls']})" if x["balls"] else ""))
    if x["o"]:
        bits.append(f"{x['w']}/{x['r']}")
    for k, word in (("ct", "ct"), ("st", "st"), ("ro", "run out")):
        if x[k]:
            bits.append(f"{x[k]} {word}" + ("s" if k == "ro" and x[k] > 1 else ""))
    return " · ".join(bits)


def fantasy_form(data, recent_seasons=3):
    """docs/fantasy-form.json for the fantasy game's player cards: each recent player's last ratings, season and
    career averages, and a record against every opponent he's faced."""
    ix = index_by_game(data)
    games = sorted(data["matches"], key=lambda m: (m["Date"], m["Team"]))
    if not games:
        return {"players": {}}
    last_year = int(games[-1]["Date"][:4])
    per = defaultdict(list)
    for m in games:
        k = (m["Date"], m["Team"])
        if k not in ix:
            continue
        for n, x in game_ratings(ix[k]).items():
            per[n].append((m, x))
    out = {}
    for n, rows in per.items():
        if int(rows[-1][0]["Date"][:4]) <= last_year - recent_seasons:
            continue   # hasn't played for years: not in the fantasy game
        season = [x["rating"] for m, x in rows if int(m["Date"][:4]) == last_year]
        vs = defaultdict(lambda: [0, 0, 0, 0.0, 0.0])
        for m, x in rows:
            v = vs[m["Opponent"]]
            v[0] += 1; v[1] += x["runs"]; v[2] += x["w"]; v[3] += x["rating"]; v[4] = max(v[4], x["rating"])
        out[n] = {
            "g": [[m["Date"], m["Team"], m["Opponent"], x["rating"], line(x)] for m, x in rows[-8:]],
            "season": [last_year, round(sum(season) / len(season), 2) if season else None, len(season)],
            "career": [round(sum(x["rating"] for _, x in rows) / len(rows), 2), len(rows)],
            "vs": {o: [v[0], v[1], v[2], round(v[3] / v[0], 2), v[4]] for o, v in vs.items()},
        }
    return {"players": out}

"""Match ratings out of 10: the same numbers the dashboard shows in each Match Centre and on the Form page.

Keep in step with _mcPerformers / _mcRating in docs/index.html. For each Hessle player in a game:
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
        return P.setdefault(n, {"runs": 0, "balls": 0, "w": 0, "r": 0, "o": 0, "ct": 0, "st": 0, "ro": 0, "played": False})

    for r in sorted(g["batting"], key=lambda r: r.get("Pos") or 99):
        if r.get("Batter") in NOT_PLAYERS or not _did_bat(r):
            continue
        p = get(r["Batter"]); p["runs"] = r["Runs"]; p["balls"] = r["Balls"] if _num(r.get("Balls")) else 0; p["played"] = True
    for r in g["bowling"]:
        if r.get("Bowler") in NOT_PLAYERS:
            continue
        p = get(r["Bowler"]); p["w"] = r["Wickets"] if _num(r.get("Wickets")) else 0; p["r"] = r["Runs"] if _num(r.get("Runs")) else 0; p["o"] = r["Overs"] if _num(r.get("Overs")) else 0; p["played"] = True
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

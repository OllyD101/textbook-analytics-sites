"""WinCast: each side's chance of winning a live limited-overs game, from the league's own completed games.

The core is how often the side batting second wins against a given target, fitted on every finished league game in
docs/league (a logistic curve: chance = 1 / (1 + e^(-beta * (par - target))), par being the 50:50 target).
- First innings: the total is projected from runs so far plus par times the share of the innings' resources left
  (overs and wickets in hand, Duckworth-Lewis style); the chase chance is read off the curve, flatter while more is left.
- Chase: runs needed against par times the resources left; the curve steepens as resources run out, so the chance
  starts exactly on the curve and ends at 0 or 100.
Only scores every few minutes are known (no ball-by-ball), so it shows who's on top, not every swing.
"""
import json
import math
import os
import re

# Share of an innings' scoring resources still to come by wickets lost (Duckworth-Lewis shape), and the decay rate
_F = [1.0, 0.93, 0.85, 0.75, 0.64, 0.52, 0.40, 0.28, 0.17, 0.08]
_B = 0.035


def _sig(x):
    return 1 / (1 + math.exp(-max(-40.0, min(40.0, x))))


def _balls(o):
    a, _, b = str(o or "0").partition(".")
    try:
        return int(a or 0) * 6 + int(b or 0)
    except ValueError:
        return 0


def resources(overs_left, wkts_lost, overs):
    """Share (0-1) of a full innings' resources still to come."""
    if wkts_lost >= 10 or overs_left <= 0:
        return 0.0
    f = _F[max(0, int(wkts_lost))]
    z = lambda u, ff: ff * (1 - math.exp(-_B * u / ff))
    return z(overs_left, f) / z(overs, 1.0)


def fit(hist):
    """hist: [(target_runs_of_first_innings, chase_won)]. Logistic fit by Newton's method -> {par, beta, n}."""
    xs = [float(t) for t, _ in hist]
    ys = [1.0 if w else 0.0 for _, w in hist]
    mu = sum(xs) / len(xs)
    sd = (sum((x - mu) ** 2 for x in xs) / len(xs)) ** 0.5 or 1.0
    zs = [(x - mu) / sd for x in xs]
    a = b = 0.0
    for _ in range(50):
        g0 = g1 = h00 = h01 = h11 = 0.0
        for z, y in zip(zs, ys):
            p = _sig(a + b * z)
            g0 += y - p; g1 += (y - p) * z
            w = p * (1 - p) + 1e-9
            h00 += w; h01 += w * z; h11 += w * z * z
        det = h00 * h11 - h01 * h01
        if abs(det) < 1e-12:
            break
        da, db = (h11 * g0 - h01 * g1) / det, (h00 * g1 - h01 * g0) / det
        a, b = a + da, b + db
        if abs(da) + abs(db) < 1e-9:
            break
    beta = -b / sd                       # chance = sig(a + b (t - mu)/sd) = sig(beta (par - t))
    par = mu + a * sd / -b if b else mu
    return {"par": round(par, 2), "beta": round(beta, 5), "n": len(hist)}


def chase_chance(m, target):
    return _sig(m["beta"] * (m["par"] - target))


def chance(m, overs, inns, first_done=False):
    """The chance (0-1) that the side batting first wins, or None when it can't be worked out yet.
    inns: the innings so far in batting order, each {r, w, o}. first_done: the first innings is over (all out,
    overs up or declared), so its total is final rather than projected. The curve is fitted on 45-over games: for
    another length, par (and its spread) scale with the share of a 45-over innings' resources that length has."""
    inns = [i for i in inns or [] if i.get("r") is not None]
    if not overs or not inns:
        return None
    k = resources(overs, 0, 45) if overs < 45 else 1.0
    par, beta = m["par"] * k, m["beta"] / max(k, 0.05)
    if len(inns) == 1:
        i = inns[0]
        f = 0.0 if first_done else resources(overs - _balls(i["o"]) / 6, i.get("w") or 0, overs)
        projected = i["r"] + par * f + 1
        return 1 - _sig(beta / math.sqrt(1 + f) * (par - projected))
    first, chase = inns[0], inns[1]
    need = first["r"] + 1 - chase["r"]
    if need <= 0:
        return 0.0
    f = resources(overs - _balls(chase["o"]) / 6, chase.get("w") or 0, overs)
    if f <= 0:
        return 0.5 if need == 1 else 1.0     # level at the end: a tie
    return 1 - _sig(beta / math.sqrt(f) * (par * f - need))


def history(league_dir, xi=None):
    """[(first innings total, chase won)] for every finished game in the league files (one XI's, or all)."""
    idx = json.load(open(os.path.join(league_dir, "index.json"))) if os.path.exists(os.path.join(league_dir, "index.json")) else {"files": []}
    out = []
    for f in idx.get("files") or []:
        if xi and f.get("xi") != xi:
            continue
        try:
            d = json.load(open(os.path.join(league_dir, f["file"])))
        except (OSError, ValueError, KeyError):
            continue
        for g in d.get("games") or []:
            inn = [i for i in g.get("inn") or [] if i.get("r") is not None]
            if len(inn) == 2 and re.search(r"\bwon\b", g.get("res") or "", re.I):
                out.append((inn[0]["r"], inn[1]["r"] > inn[0]["r"]))
    return out


def model(league_dir, xi):
    """The fitted curve for an XI's division (all XIs together when that one has too few games); None without data."""
    h = history(league_dir, xi)
    if len(h) < 150:
        h = history(league_dir)
    return fit(h) if len(h) >= 50 else None

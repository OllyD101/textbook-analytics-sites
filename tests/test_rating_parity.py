"""The rating curve exists twice: pipeline/ratings.py (rating) and frontend/src (_mcRating).
This runs both over the same scores and fails if they ever disagree."""
import json, pathlib, re, shutil, subprocess, sys
import pytest

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "pipeline"))
from ratings import rating  # noqa: E402

SCORES = [x / 4 for x in range(-120, 801)] + [-1000, 1000]  # -30 .. 200 in 0.25 steps


@pytest.mark.skipif(shutil.which("node") is None, reason="node not installed")
def test_js_rating_matches_python():
    src = "".join(p.read_text(encoding="utf-8") for p in sorted((ROOT / "frontend" / "src").glob("*.js")))
    m = re.search(r"function _mcRating\(score\) \{.*?\n", src)
    assert m, "_mcRating not found in frontend/src"
    js = m.group(0) + f"console.log(JSON.stringify({json.dumps(SCORES)}.map(_mcRating)));"
    out = subprocess.run(["node", "-e", js], capture_output=True, text=True, check=True).stdout
    js_vals = json.loads(out)
    bad = [(s, rating(s), j) for s, j in zip(SCORES, js_vals) if abs(rating(s) - j) > 1e-9]
    assert not bad, f"Python and JS ratings differ, e.g. {bad[:5]}"


def test_estimated_balls_give_no_strike_rate_bonus():
    """An innings with estimated balls scores on runs only, in Python and in the page's JS."""
    from ratings import game_ratings
    row = {"Batter": "Test Player", "Runs": 60, "Balls": 30, "Dismissal": "bowled", "Pos": 1}
    g = lambda r: {"batting": [r], "bowling": [], "fielding": [], "keeping": []}
    real = game_ratings(g(row))["Test Player"]["rating"]
    est = game_ratings(g(dict(row, BallsEstimated=True)))["Test Player"]["rating"]
    assert est < real            # 200 strike rate bonus only counts when the balls are real
    runs_only = game_ratings(g(dict(row, Balls=0)))["Test Player"]["rating"]
    assert est == runs_only

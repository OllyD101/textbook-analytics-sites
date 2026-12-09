"""Estimated balls faced must never feed a strike rate."""
from conftest import open_site


def test_estimated_balls_ignored_in_strike_rate(browser, site_url):
    page, errors = open_site(browser, site_url)
    r = page.evaluate("""() => {
      const base = {Batter: 'Test Player', Dismissal: 'bowled', Runs: 50};
      const rows = [Object.assign({}, base, {Balls: 50}),
                    Object.assign({}, base, {Runs: 100, Balls: 20, BallsEstimated: true})];
      const s = computeBatStats(rows)[0];
      return {sr: s.sr, runs: s.runs, balls: s.balls, real: [realBalls(rows[0]), realBalls(rows[1])]};
    }""")
    assert r["runs"] == 150          # runs still count
    assert r["balls"] == 50          # only the real balls
    assert r["sr"] == "100.0"        # 50 off 50, not 150 off 70
    assert r["real"] == [True, False]
    assert not errors

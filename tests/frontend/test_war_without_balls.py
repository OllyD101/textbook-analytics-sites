"""Seasons where scorers didn't write down balls faced: they are estimated from the innings, so batting there still counts."""
from conftest import open_site

BAT = """([y, t, p]) => computeWarForScope(y, t).perPlayer[p].bRAR"""


def test_big_seasons_without_balls_count(browser, site_url):
    page, errors = open_site(browser, site_url)
    assert page.evaluate(BAT, ["2015", "1st", "Gaz Nicholls"]) > 100
    assert page.evaluate("() => computeWarLeaderboard('2015', '1st').rows[0].player") == "Gaz Nicholls"
    assert errors == []


def test_an_innings_without_balls_is_judged_on_runs_and_outs(browser, site_url):
    page, _ = open_site(browser, site_url)
    # The same batter in the same game with no balls written down: more runs and staying in are each worth more, and a duck costs something.
    got = page.evaluate("""() => { const g = _warGames().scope['2010|1st'].find(x => x.bat.filter(r => r.Dismissal !== 'DNB' && !realBalls(r)).length > 5);
      const r = g.bat.find(x => x.Dismissal !== 'DNB' && !realBalls(x)); r.Batter = 'A';
      return [[40, 'Not Out'], [40, 'Bowled'], [0, 'Not Out'], [0, 'Bowled']].map(([n, d]) => { r.Runs = n; r.Dismissal = d; _warScopes = {}; return computeWarForScope('2010', '1st').perPlayer.A.bRAR; }); }""")
    a, b, d, c = got
    assert a > b > 0 > c and a > d > c


def test_estimated_balls_do_not_decide_awards(browser, site_url):
    page, _ = open_site(browser, site_url)
    got = page.evaluate("""() => { const v = () => computeWarForScope('2018', '2nd').perPlayer['Ian Dows'].bRAR, a = v();
      CRICKET_DATA.batting.forEach(r => { if (r.BallsEstimated) r.Balls = r.Balls * 3; }); _warScopes = {}; return [a, v()]; }""")
    assert got[0] == got[1]


def test_the_rule_agrees_with_seasons_that_have_balls(browser, site_url):
    """Leave the balls out of seasons that have them: the same players must win."""
    page, _ = open_site(browser, site_url)
    got = page.evaluate("""() => { const out = [], real = realBalls;
      ['2022', '2023', '2024', '2025', '2026'].forEach(y => TEAMS.forEach(t => {
        const b = CRICKET_DATA.batting.filter(r => r.Date.slice(0, 4) === y && r.Team === t && r.Dismissal !== 'DNB');
        if (b.filter(real).length < .9 * b.length) return;
        const top = () => computeWarLeaderboard(y, t).rows[0].player, a = top();
        realBalls = () => false; _warScopes = {}; const c = top(); realBalls = real; _warScopes = {}; out.push([y, t, a, c]); }));
      return out; }""")
    assert len(got) >= 8 and all(a == c for _, _, a, c in got), got


def test_a_winner_has_been_in_at_least_half_the_games(browser, site_url):
    page, _ = open_site(browser, site_url)
    got = page.evaluate("""() => { const W = getPlayerOfSeasonWins(), out = [];
      Object.keys(W).forEach(p => W[p].forEach(w => { const f = (d, t) => t === w.team && d.slice(0, 4) === w.year;
        const all = Object.values(fxGames()).filter(g => f(g.date, g.team)).length;
        out.push([w.year, w.team, p, Object.keys(gamesByPlayer(f)[p] || {}).length, all]); })); return out; }""")
    assert len(got) > 40 and [r for r in got if r[3] * 2 < r[4]] == []

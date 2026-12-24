"""Seasons where scorers didn't write down balls faced: batting counts by runs and how often a player was out, not as nothing."""
from conftest import open_site

BAT = """([y, t, p]) => computeWarForScope(y, t).perPlayer[p].bRAR"""


def test_big_seasons_without_balls_count(browser, site_url):
    page, errors = open_site(browser, site_url)
    assert page.evaluate(BAT, ["2015", "1st", "Gaz Nicholls"]) > 100
    assert page.evaluate("() => computeWarLeaderboard('2015', '1st').rows[0].player") == "Gaz Nicholls"
    assert errors == []


def test_an_innings_without_balls_is_judged_on_runs_and_outs(browser, site_url):
    page, _ = open_site(browser, site_url)
    # Same runs, one of them out more often: the one who was out less is worth more, and a duck costs something.
    got = page.evaluate("""() => {
      const row = (n, r, d) => ({Date: '2001-05-05', Team: '1st', Opponent: 'X', Batter: n, Runs: r, Balls: 0, Dismissal: d});
      CRICKET_DATA.batting.push(row('A', 40, 'Not Out'), row('B', 40, 'Bowled'), row('C', 0, 'Bowled'), row('D', 0, 'Not Out'));
      CRICKET_DATA.bowling.push({Date: '2001-05-05', Team: '1st', Opponent: 'X', Bowler: 'Z', Overs: 10, Runs: 40, Wickets: 2});
      const p = computeWarForScope('2001', '1st').perPlayer; return ['A', 'B', 'C', 'D'].map(n => p[n].bRAR); }""")
    a, b, c, d = got
    assert a > b > d == 0 > c


def test_estimated_balls_do_not_decide_awards(browser, site_url):
    page, _ = open_site(browser, site_url)
    got = page.evaluate("""() => { const v = () => computeWarForScope('2018', '2nd').perPlayer['Ian Dows'].bRAR, a = v();
      CRICKET_DATA.batting.forEach(r => { if (r.BallsEstimated) r.Balls = r.Balls * 3; }); return [a, v()]; }""")
    assert got[0] == got[1]


def test_the_rule_agrees_with_seasons_that_have_balls(browser, site_url):
    """Leave the balls out of seasons that have them: the same players must win."""
    page, _ = open_site(browser, site_url)
    got = page.evaluate("""() => { const out = [], real = realBalls;
      ['2022', '2023', '2024', '2025', '2026'].forEach(y => TEAMS.forEach(t => {
        const b = CRICKET_DATA.batting.filter(r => r.Date.slice(0, 4) === y && r.Team === t && r.Dismissal !== 'DNB');
        if (b.filter(real).length < .9 * b.length) return;
        const top = () => computeWarLeaderboard(y, t).rows[0].player, a = top();
        realBalls = () => false; const c = top(); realBalls = real; out.push([y, t, a, c]); }));
      return out; }""")
    assert len(got) >= 8 and all(a == c for _, _, a, c in got), got


def test_a_winner_has_been_in_at_least_half_the_games(browser, site_url):
    page, _ = open_site(browser, site_url)
    got = page.evaluate("""() => { const W = getPlayerOfSeasonWins(), out = [];
      Object.keys(W).forEach(p => W[p].forEach(w => { const f = (d, t) => t === w.team && d.slice(0, 4) === w.year;
        const all = Object.values(fxGames()).filter(g => f(g.date, g.team)).length;
        out.push([w.year, w.team, p, Object.keys(gamesByPlayer(f)[p] || {}).length, all]); })); return out; }""")
    assert len(got) > 40 and [r for r in got if r[3] * 2 < r[4]] == []

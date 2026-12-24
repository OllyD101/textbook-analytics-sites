"""WAR has to follow results: an XI's players add up to roughly the games it won beyond what stand-ins would have."""
import pytest
from conftest import open_site

SEASONS = """() => { const out = [], RPW = getWarRPW(), X = _warGames().scope;
  Object.keys(X).forEach(k => { const [y, t] = k.split('|'), g = X[k], pts = g.reduce((s, x) => s + ({ W: 1, D: .5, T: .5 }[x.m.Result] || 0), 0);
    out.push({ k, n: g.length, pts, war: computeWarLeaderboard(y, t).rows.reduce((s, r) => s + r.war, 0) }); }); return out; }"""


def _r(a, b):
    ma, mb = sum(a) / len(a), sum(b) / len(b)
    return sum((x - ma) * (y - mb) for x, y in zip(a, b)) / (sum((x - ma) ** 2 for x in a) * sum((y - mb) ** 2 for y in b)) ** .5


def test_war_follows_results(browser, site_url):
    page, errors = open_site(browser, site_url)
    s = page.evaluate(SEASONS)
    full = [x for x in s if x["n"] >= 6]
    per_game = _r([x["war"] / x["n"] for x in full], [x["pts"] / x["n"] for x in full])
    totals = _r([x["war"] for x in full], [x["pts"] for x in full])
    given, earned = sum(x["war"] for x in s), sum(x["pts"] - .1 * x["n"] for x in s)
    print(f"per game {per_game:.3f}, totals {totals:.3f}, WAR {given:.1f} v {earned:.1f} earned")
    assert len(full) > 40 and per_game > .8 and totals > .85
    assert .9 < given / earned < 1.1
    assert not errors


def test_no_balls_recorded_still_uses_the_whole_innings(browser, site_url):
    page, _ = open_site(browser, site_url)
    bad = page.evaluate("""() => Object.values(_warGames().scope).flat().filter(g => { const b = _warBalls(g);
      return b.some(x => !(x.balls >= 0)) || (b.some(x => !realBalls(x.r)) && b.reduce((s, x) => s + x.balls, 0) < g.bf - .01); }).length""")
    assert bad == 0


@pytest.mark.parametrize("part,rows", [("bRAR", "bat"), ("bwRAR", "bowl")])
def test_more_runs_or_fewer_conceded_is_worth_more(browser, site_url, part, rows):
    page, _ = open_site(browser, site_url)
    before, after = page.evaluate("""([part, rows]) => { const y = '2026', t = '1st', g = _warGames().scope[y + '|' + t][0], r = g[rows].find(x => x.Dismissal !== 'DNB'), who = r.Batter || r.Bowler;
      const a = computeWarForScope(y, t).perPlayer[who][part]; r.Runs += rows === 'bat' ? 20 : -5; _warScopes = {}; return [a, computeWarForScope(y, t).perPlayer[who][part]]; }""", [part, rows])
    assert after > before


def test_the_war_table_adds_up(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    page.evaluate("() => { showPage('awards'); showTab('awards', 'war', null); }"); page.wait_for_timeout(400)
    rows = page.evaluate("() => [...document.querySelectorAll('#war-tbody tr')].slice(0, 10).map(r => [...r.cells].slice(2).map(c => parseFloat(c.textContent)))")
    assert len(rows) == 10 and all(len(r) == 4 and abs(sum(r[1:]) - r[0]) < .02 for r in rows)
    assert not errors

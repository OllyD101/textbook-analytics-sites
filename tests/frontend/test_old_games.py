"""Old team sheets with no scores, and abandoned games: appearances count, figures and records don't change."""
from conftest import open_site

# A game already on the site with a result but no scorecard rows (2016 has many), given a team sheet; and an abandoned game.
SETUP = """() => {
  const D = CRICKET_DATA, has = new Set(D.batting.concat(D.bowling, D.fielding, D.keeping).map(r => r.Date + '|' + r.Team));
  const fx = fxGames(), pair = ['Joel Connell', 'Steven Cooper'];
  const on = (k) => pair.some(p => fx[k] && fx[k].players.has(p));
  // a result with no scorecard rows that neither player is already on, so each appearance adds exactly one game
  const g = D.matches.find(m => !has.has(m.Date + '|' + m.Team) && !on(m.Date + '|' + m.Team));
  const key = {Date: g.Date, Team: g.Team, Opponent: g.Opponent, 'Home/Away': g['Home/Away']};
  D.appearances = (D.appearances || []).concat(pair.map(p => Object.assign({Player: p}, key)));
  // an abandoned date with no real 1st XI game (no result, no scorecard, no appearance)
  const real = new Set(D.matches.map(m => m.Date + '|' + m.Team));
  const d = new Date('2026-09-30T12:00:00Z');
  while (real.has(d.toISOString().slice(0, 10) + '|1st') || fx[d.toISOString().slice(0, 10) + '|1st']) d.setUTCDate(d.getUTCDate() + 1);
  const day = d.toISOString().slice(0, 10);
  D.abandoned = (D.abandoned || []).concat([{Date: day, Team: '1st', Opponent: 'Washout CC', 'Home/Away': 'Home'}]);
  D.appearances.push({Date: day, Team: '1st', Opponent: 'Washout CC', 'Home/Away': 'Home', Player: 'Joel Connell'});
  _FX.games = null; _PF2C = null;
  return g;
}"""


def test_appearances_count_as_games(browser, site_url):
    page, errors = open_site(browser, site_url)
    before = page.evaluate("() => { const g = fxGames(); return Object.keys(g).filter(k => g[k].players.has('Joel Connell')).length; }")
    page.evaluate(SETUP)
    r = page.evaluate("""() => {
      const g = fxGames(), joel = Object.keys(g).filter(k => g[k].players.has('Joel Connell')).length;
      const set = (id, v) => { document.getElementById(id).value = v; };
      ['sq-player','sq-team','sq-opponent','sq-homeaway','sq-result','sq-innings','sq-position','sq-yearfrom','sq-yearto'].forEach(id => set(id, ''));
      set('sq-category', 'batting'); set('sq-view', 'leaderboard'); set('sq-groupby', 'player'); sqUpdateOptions(); set('sq-measure', 'matches');
      runStatQueryLeaderboard('batting');
      const lb = window._SQ_LB.find(x => x.name === 'Joel Connell');
      return {joel, lb: lb && +lb.value, matches: CRICKET_DATA.matches.some(m => m.Opponent === 'Washout CC')};
    }""")
    assert r["joel"] == before + 2            # the team sheet game and the abandoned game
    assert r["lb"] == before + 2
    assert not r["matches"]                   # an abandoned game is never a result
    assert not errors


def test_abandoned_game_in_the_results_feed(browser, site_url):
    page, errors = open_site(browser, site_url)
    page.evaluate(SETUP)
    txt = page.evaluate("""() => { showPage('matches'); MT.q = 'Washout'; MT.res = 'all'; renderMatchesPage(); return document.querySelector('#mt2 .mt-feed').innerText; }""")
    assert "Washout" in txt and "Abandoned" in txt, txt
    won = page.evaluate("""() => { MT.res = 'W'; renderMatchesPage(); return document.querySelector('#mt2 .mt-feed').innerText; }""")
    assert "Washout" not in won                # only "All" shows abandoned games
    assert not errors


def test_team_sheet_game_scorecard_says_not_recorded(browser, site_url):
    page, errors = open_site(browser, site_url)
    g = page.evaluate(SETUP)
    txt = page.evaluate("""(g) => { openMatchCentre(g.Date, g.Team, g.Opponent, 'scorecard'); return document.getElementById('page-match').innerText; }""", g)
    assert "Scorecard not recorded on Play-Cricket" in txt, txt[:600]
    assert "Joel Connell" in txt and "Steven Cooper" in txt
    assert not errors

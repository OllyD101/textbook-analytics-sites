"""Matches played can be searched, and it counts games the same way as the player pages."""
from conftest import open_site

# Games per player as the player pages count them: every game he's on the scorecard for
# (batted, did not bat, bowled, fielded or kept), one per date and XI.
PROFILE_GAMES = """(name) => { const g = fxGames(); return Object.keys(g).filter(k => g[k].players.has(name)).length; }"""


def test_ask_matches_played_means_matches_not_innings(browser, site_url):
    page, errors = open_site(browser, site_url)
    r = page.evaluate("""() => ['most matches played', 'most appearances', 'games played for the 2nd XI', 'most innings']
      .map(t => { const q = askParse(t); return q.category + '/' + q.measure; })""")
    assert r == ["batting/matches", "batting/matches", "batting/matches", "batting/innings"]
    assert not errors


def test_matches_leaderboard_agrees_with_player_pages(browser, site_url):
    page, errors = open_site(browser, site_url)
    r = page.evaluate("""(profileGames) => {
      const games = eval(profileGames);
      const set = (id, v) => { document.getElementById(id).value = v; };
      ['sq-player','sq-team','sq-opponent','sq-homeaway','sq-result','sq-innings','sq-position','sq-yearfrom','sq-yearto'].forEach(id => set(id, ''));
      set('sq-category', 'batting'); set('sq-view', 'leaderboard'); set('sq-groupby', 'player');
      sqUpdateOptions();
      const offered = [...document.getElementById('sq-measure').options].map(o => o.value);
      set('sq-measure', 'matches');
      runStatQueryLeaderboard('batting');
      const lb = window._SQ_LB;
      const joel = lb.find(x => x.name === 'Joel Connell');
      set('sq-team', '1st'); runStatQueryLeaderboard('batting');
      const joel1st = window._SQ_LB.find(x => x.name === 'Joel Connell');
      set('sq-view', 'list'); sqUpdateOptions();
      const inList = [...document.getElementById('sq-measure').options].map(o => o.value).includes('matches');
      return {offered: offered.includes('matches'), joel: joel && +joel.value, joel1st: joel1st && +joel1st.value,
              want: games('Joel Connell'), top: lb.slice(0, 5).map(x => [+x.value, games(x.name)]), inList,
              head: document.getElementById('sq-thead').textContent};
    }""", PROFILE_GAMES)
    assert r["offered"]
    assert r["joel"] == r["want"] == 158
    assert r["joel1st"] == 156
    assert all(v == g for v, g in r["top"])     # every leader matches his player page
    assert "Matches Played" in r["head"]
    assert not r["inList"]                      # there's no "every match" list, so leaderboard only
    assert not errors

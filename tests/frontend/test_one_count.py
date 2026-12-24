"""One count of games, catches and WAR: the same person's figure is the same on every page."""
from conftest import open_site

HAND = """() => {   // counted here from the raw rows: anywhere on the scorecard or team sheet
  const D = CRICKET_DATA, g = {}, c = {};
  const add = (n, r) => { if (n && !NOT_PLAYERS.has(n)) (g[n] = g[n] || new Set()).add(r.Date + '|' + r.Team); };
  D.batting.forEach(r => add(r.Batter, r)); D.bowling.forEach(r => add(r.Bowler, r)); D.appearances.forEach(r => add(r.Player, r));
  D.fielding.forEach(r => { add(r.Fielder, r); if (r.Dismissal === 'Caught') c[r.Fielder] = (c[r.Fielder] || 0) + 1; });
  D.keeping.forEach(r => { add(r.Keeper, r); if (r.Dismissal === 'Caught') c[r.Keeper] = (c[r.Keeper] || 0) + 1; });
  return { games: Object.fromEntries(Object.entries(g).map(([n, s]) => [n, s.size])), catches: c };
}"""


def test_games_and_catches_agree_everywhere(browser, site_url):
    page, errors = open_site(browser, site_url)
    hand = page.evaluate(HAND)
    for n in sorted(hand["games"], key=hand["games"].get, reverse=True)[:25] + ["Eddie Dixon", "Gaz Nicholls"]:
        got = page.evaluate("""n => { const pf = _pf2Cache().all[n], hb = qxTally({ only: new Set([n]) })[0], cx = _cxCareer(n);
          return { games: [pf.games, hb.g, cx.nGames, _stGames('', '')[n], sqGamesPlayed('player')[n]], catches: [pf.ct, hb.ct, cx.ct ? cx.ct.v : 0] }; }""", n)
        assert set(got["games"]) == {hand["games"][n]}, (n, got)
        assert set(got["catches"]) == {hand["catches"].get(n, 0)}, (n, got)
    page.evaluate("() => showPage('records')"); page.wait_for_function("() => _pageDeferredPending === 0 && DETAIL_READY"); page.wait_for_timeout(400)
    text = page.evaluate("() => document.getElementById('page-records').textContent")
    top = lambda d: max(d.items(), key=lambda kv: kv[1])
    for label, d in (("Most Games Played", hand["games"]), ("Most Catches Taken", hand["catches"])):
        name, n = top(d)
        after = text.split(label)[1][:60]
        assert after.strip().startswith(str(n)) and name in after, (label, after)
    assert not errors


def test_all_time_war_has_one_answer(browser, site_url):
    page, _ = open_site(browser, site_url)
    board = page.evaluate("() => computeWarLeaderboard('', '').rows.slice(0, 12).map(r => [r.player, r.war.toFixed(2)])")
    page.evaluate("() => { showPage('statquery'); askInit(); document.getElementById('askBox').value = 'career WAR'; askRun(); }"); page.wait_for_timeout(500)
    asked = page.evaluate("() => window._SQ_LB_ALL.slice(0, 12).map(r => [r.name, r.value])")
    assert board == asked
    years = page.evaluate("p => [...new Set(CRICKET_DATA.matches.map(m => m.Date.slice(0, 4)))].reduce((s, y) => { const r = computeWarLeaderboard(y, '').rows.find(x => x.player === p); return s + (r ? r.war : 0); }, 0)", board[0][0])
    assert abs(years - float(board[0][1])) < .006


def test_cards_count_games_the_same_way(browser, site_url):
    page, _ = open_site(browser, site_url)
    hand = page.evaluate(HAND)["games"]
    page.goto(f"{site_url}/cards.html"); page.wait_for_function("() => typeof CARDS !== 'undefined' && CARDS.length > 100", timeout=30000)
    legends = page.evaluate("() => CARDS.filter(c => c.t === 'L').map(c => c.name)")
    club = page.evaluate("() => CARDS.filter(c => c.t === 'C').map(c => [c.name, c.g])")
    assert sorted(legends) == sorted(n for n, g in hand.items() if g >= 150)
    assert sorted(club) == sorted([n, g] for n, g in hand.items() if g >= 100)

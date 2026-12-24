"""Ties are called ties, a retired-hurt batter isn't out, a chase target is one more than they made, and the Team Picker's order."""
import collections

import pytest

from conftest import open_site


@pytest.fixture(scope='module')
def page(browser, site_url):
    p, errors = open_site(browser, site_url, width=390)
    yield p
    assert not errors


def test_a_tie_is_called_a_tie_and_a_draw_a_draw(page):
    r = page.evaluate("""() => { const D = CRICKET_DATA.matches.filter(m => m.Result === 'D'), tie = D.find(isTie), draw = D.find(m => !isTie(m));
      const say = m => { openMatchDetail(m.Date, m.Opponent, m.Team); return _mtMargin(m) + '|' + resKey(m) + '|' + drawnText([m]); };
      return { ties: D.filter(isTie).length, level: D.filter(m => m['Runs Scored'] === m['Runs Conceded']).length, tie: say(tie), draw: say(draw), both: drawnText([tie, draw, draw]),
        rows: [_hbGameRow(tie), _hbGameRow(draw)].map(h => { const d = document.createElement('div'); d.innerHTML = h; return d.querySelector('.mt-res').textContent; }) }; }""")
    assert r['ties'] == r['level'] >= 1
    assert r['tie'] == 'Tied|T|1 tied' and r['draw'] == 'Drawn|D|1 drawn' and r['both'] == '1 tied, 2 drawn' and r['rows'] == ['T', 'D']


def test_retired_hurt_is_not_out_and_retired_is_out_on_every_page(page):
    raw = page.evaluate("() => CRICKET_DATA.batting.map(r => [r.Batter, r.Runs, r.Dismissal])")
    out = collections.Counter(b for b, runs, how in raw if isinstance(runs, (int, float)) and how != 'DNB' and how not in ('Not Out', 'Retired Not Out'))
    who = sorted({b for b, _, how in raw if how in ('Retired', 'Retired Not Out')})
    assert who
    for name in who:
        got = page.evaluate("""n => { const b = CRICKET_DATA.batting.filter(r => r.Batter === n), t = qxTally({ only: new Set([n]) })[0];
          const c = computeBatStats(b).find(x => (x.player || x.name) === n);
          return { profile: _pf2Agg(n, null).out, search: t.bo, rule: b.filter(r => typeof r.Runs === 'number' && r.Dismissal !== 'DNB' && !wasNotOut(r)).length }; }""", name)
        assert set(got.values()) == {out[name]}, (name, out[name], got)


def test_no_page_has_its_own_idea_of_not_out():
    import pathlib
    src = pathlib.Path(__file__).resolve().parents[2] / 'frontend' / 'src'
    bad = [f.name for f in src.glob('*.js') if "Dismissal === 'Not Out'" in f.read_text() or "Dismissal !== 'Not Out'" in f.read_text() or 'not out|retired/' in f.read_text()]
    assert not bad, bad        # use wasNotOut()


def test_a_target_is_one_more_than_they_made(page):
    r = page.evaluate("""() => { showPage('chasing'); const b = _chaseBandData; const g = [].concat(...b.map(x => x.games));
      return { all: g.every(m => m.Target === m['Runs Conceded'] + 1), bands: b.every(x => x.games.every(m => m.Target >= x.min && m.Target <= x.max)), n: g.length }; }""")
    assert r['all'] and r['bands'] and r['n'] > 100


PICK = """xi => { TP.xi = xi; tpBuildSquad(); TP.avail = new Set(); TP.dropped.clear(); tpTickRegulars(true); tpPick();
  return { keeper: TP.keeper, team: TP.team.map(v => ({ n: v.name, bat: v.bat, pos: v.usualPos, bowls: v.bowls })), wk: TP.squad.filter(v => v.role === 'wk').map(v => v.name) }; }"""


@pytest.mark.parametrize('xi', ['1st', '2nd', '3rd'])
def test_the_picker_bats_its_best_batters_high(page, xi):
    r = page.evaluate(PICK, xi)
    team = r['team']
    assert len({v['n'] for v in team}) == 11
    order = [v['n'] for v in sorted(team, key=lambda v: -v['bat'])]
    assert order[0] in [v['n'] for v in team[:4]]                          # the best batter is in the top four
    assert {v['n'] for v in team[:7]} == set(order[:7])                    # and nobody better waits below seven
    assert sum(v['bowls'] and v['n'] != r['keeper'] for v in team) >= 5    # five who can bowl, without the keeper


def test_the_picker_only_calls_someone_a_keeper_if_he_still_keeps(page):
    kept = page.evaluate("() => { const y = seasonsSorted => seasonsSorted[seasonsSorted.length - 1], ly = y([...new Set(CRICKET_DATA.matches.map(m => m.Date.slice(0, 4)))].sort()); const o = {}; CRICKET_DATA.keeping.filter(r => r.Date.startsWith(ly)).forEach(r => { (o[r.Keeper] = o[r.Keeper] || {})[r.Date] = 1; }); return Object.keys(o).filter(k => Object.keys(o[k]).length >= 2); }")
    for xi in ('1st', '2nd', '3rd'):
        r = page.evaluate(PICK, xi)
        assert set(r['wk']) <= set(kept) and r['keeper'] in kept, (xi, r['keeper'], set(r['wk']) - set(kept))

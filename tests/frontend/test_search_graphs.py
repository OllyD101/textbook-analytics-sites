"""Graphs in search answers: the bars are the right heights for the figures (worked out here from the scorecard rows), the best
one is the red one, and asking for a graph never gets in the way of the answer."""
import collections

import pytest

from conftest import open_site
from test_search_numbers import RAW, SKIP

ASK = """qs => { QX.asked = null; const h = document.getElementById('hbAns'); let r; [].concat(qs).forEach(q => { r = qxReply(q); }); h.innerHTML = r.html;
  const c = h.querySelector('.hb-graph');
  return {text: h.textContent, graph: !!c, label: c && c.getAttribute('aria-label'),
    bars: c ? [...c.children].map(d => ({x: (d.querySelector('small') || {}).textContent || '',
      h: [...d.querySelectorAll('i')].map(i => i.classList.contains('none') ? null : parseFloat(i.style.height)),
      top: !!d.querySelector('i.top'), t: (d.querySelector('b') || {}).textContent || ''})) : []}; }"""


@pytest.fixture(scope='module')
def site(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    yield page, page.evaluate(RAW)
    assert not errors


def innings(raw, who):
    xi = {'1st': 1, '2nd': 2, '3rd': 3}
    rows = [r for r in raw['bat'] if r['Batter'] == who and r['Dismissal'].lower() not in ('did not bat', 'dnb')]
    return sorted(rows, key=lambda r: (r['Date'], xi[r['Team']]))


def heights(want):
    top = max(want)
    return [max(2, 100 * v / top) for v in want]


def test_bars_match_the_scorecards(site):
    page, raw = site
    runs, wk = collections.Counter(), collections.defaultdict(collections.Counter)
    for r in innings(raw, 'Jordan Callis'):
        runs[r['Date'][:4]] += r['Runs']
    got = page.evaluate(ASK, 'graph of callis runs')
    years = [str(y) for y in range(int(min(runs)), int(max(runs)) + 1)]
    bars = got['bars']
    assert got['label'] == 'Jordan Callis, runs by season'
    played = [(b, runs[y]) for b, y in zip(bars, [y for y in years][-len(bars):]) if b['h'][0] is not None]
    assert sum(v for _, v in played) == sum(runs.values())
    for (b, v), h in zip(played, heights([v for _, v in played])):
        assert abs(b['h'][0] - h) < 0.1, (b, v)
    red = [b for b in bars if b['top']]
    assert len(red) == 1 and red[0]['t'] == str(max(runs.values()))
    last = innings(raw, 'Jordan Callis')[-10:]
    got = page.evaluate(ASK, 'callis last 10 innings')['bars']
    assert [round(b['h'][0], 1) for b in got] == [round(h, 1) for h in heights([r['Runs'] for r in last])]
    for r in raw['bowl']:
        wk[r['Bowler']][r['Date'][:4]] += r['Wickets'] or 0
    got = page.evaluate(ASK, 'callis and connell wickets by season')
    top = max(max(wk[p].values()) for p in ('Jordan Callis', 'Joel Connell'))
    assert abs(got['bars'][-2]['h'][0] - 100 * wk['Jordan Callis']['2025'] / top) < 0.1
    assert abs(got['bars'][-2]['h'][1] - 100 * wk['Joel Connell']['2025'] / top) < 0.1


def test_words_that_ask_for_a_graph(site):
    page, _ = site
    want = page.evaluate(ASK, 'callis runs by season')['bars']
    for q in ('show me a graph of callis runs by season', 'callis runs graph', 'draw a chart of callis runs', 'plot callis runs by season',
              'callis runs over the years', 'callis runs over time', ['callis runs', 'show that as a graph']):
        assert page.evaluate(ASK, q)['bars'] == want, q
    assert [b['x'] for b in page.evaluate(ASK, 'graph of callis runs in 2026')['bars']] == ['Apr', 'May', 'Jun', 'Jul', 'Aug']
    assert page.evaluate(ASK, 'show me a chart of our wins')['graph']


def test_no_graph_still_gets_an_answer(site):
    page, _ = site
    for q, plain in (('graph of the top scorer each season', 'top scorer each season'), ('graph of callis runs by opponent', 'callis runs by opponent')):
        got = page.evaluate(ASK, q)
        assert not got['graph'] and 'There’s no graph for that one' in got['text'], q
        assert page.evaluate(ASK, plain)['text'][:60] in got['text'], q
    assert 'Most runs' in page.evaluate(ASK, 'most runs over the years')['text']


def test_low_is_best_and_small_seasons_are_not(site):
    page, raw = site
    spells = collections.Counter(r['Date'][:4] for r in raw['bowl'] if r['Bowler'] == 'Jordan Callis')
    assert spells['2026'] < 5
    got = page.evaluate(ASK, 'callis economy by season')
    red = [b for b in got['bars'] if b['top']]
    assert 'Red is the lowest, which is best, from at least 5 spells' in got['text']
    assert len(red) == 1 and red[0] != got['bars'][-1]


def test_it_fits_a_small_phone(site):
    page, _ = site
    page.set_viewport_size({'width': 320, 'height': 700})
    try:
        for q in ('hessle runs by season', 'callis and connell runs by season', 'callis last 20 innings'):
            page.evaluate(ASK, q)
            wide, small = page.evaluate("""() => [document.documentElement.scrollWidth,
              [...document.querySelectorAll('#hbAns .hb-graph b, #hbAns .hb-graph small')].filter(e => e.textContent && parseFloat(getComputedStyle(e).fontSize) < 12).length]""")
            assert wide <= 320 and not small, q
    finally:
        page.set_viewport_size({'width': 390, 'height': 844})

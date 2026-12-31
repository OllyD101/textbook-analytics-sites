"""Match ratings are worked out twice: pipeline/ratings.py decides the awards, the site's _mcPerformers shows them.
Every Hessle player in every game on record has to come out the same both ways."""
import sys

import pytest
from conftest import ROOT, open_site

sys.path.insert(0, str(ROOT / "pipeline"))
from ratings import game_ratings, index_by_game, true_overs  # noqa: E402


@pytest.fixture(scope="module")
def page(browser, site_url):
    page, errors = open_site(browser, site_url, 390, 844, touch=True)
    yield page
    assert not errors
    page.context.close()


def test_every_game_rates_the_same_both_ways(page):
    data = page.evaluate("({batting: CRICKET_DATA._all.batting, bowling: CRICKET_DATA._all.bowling, fielding: CRICKET_DATA._all.fielding, keeping: CRICKET_DATA._all.keeping})")
    js = page.evaluate("""() => { const o = {}, sets = ['batting', 'bowling', 'fielding', 'keeping'], ix = {};
        sets.forEach(s => CRICKET_DATA[s].forEach(r => { const k = r.Date + '|' + r.Team; ((ix[k] = ix[k] || {batting: [], bowling: [], fielding: [], keeping: []})[s]).push(r); }));
        Object.keys(ix).forEach(k => { const g = ix[k]; _mcPerformers({}, { bat: g.batting, bowl: g.bowling, fld: g.fielding, keep: g.keeping, oBat: [], oBowl: [] }).forEach(p => { o[k + '|' + p.name] = p.score; }); }); return o; }""")
    n = 0
    for (d, t), g in index_by_game(data).items():
        for name, r in game_ratings(g).items():
            n += 1
            assert js[f"{d}|{t}|{name}"] == pytest.approx(r["score"], abs=1e-6), (d, t, name)
    assert n > 6000


def test_part_overs_are_balls_not_tenths():
    assert true_overs(6.3) == 6.5 and true_overs(7) == 7 and true_overs(None) == 0 and true_overs(0.1) == pytest.approx(1 / 6)


def test_absent_is_not_a_duck(page):
    got = page.evaluate("CRICKET_DATA.batting.filter(r => r.Batter === 'Scott Page' && r.Date === '2012-06-30').map(r => [r.Dismissal, r.Runs])")
    assert got == [["DNB", None]]


def test_margins_make_sense(page):
    """Batting first and winning is won by runs, and a card with fewer runs than the loser's gives no margin."""
    got = page.evaluate("CRICKET_DATA.matches.map(m => [m.Result, m['Bat/Field First'], resultText(m)])")
    assert not [g for g in got if "-" in g[2] or " 0 " in g[2]]
    assert all("run" in g[2] or g[2] == "Won" for g in got if g[0] == "W" and g[1] == "Bat")
    assert all("wicket" in g[2] or g[2] == "Won" for g in got if g[0] == "W" and g[1] == "Field")
    page.evaluate("showPage('chasing')")
    assert page.evaluate("_trClose(CRICKET_DATA.matches).close.filter(m => m.margin < 1).length") == 0
    page.wait_for_function("document.querySelectorAll('#tblBestDef tbody tr').length > 20")
    t = page.evaluate("[...document.querySelectorAll('#tblBestDef tbody tr .text-green')].map(c => c.textContent)")
    assert t and not [x for x in t if "wicket" in x or "wkt" in x]


def test_a_profile_tab_is_in_the_address(page, browser, site_url):
    page.evaluate("sdOpenProfile('Joel Connell')")
    page.wait_for_selector(".pf2-tabs")
    page.click(".pf2-tabs [data-tab=stats]")
    assert "ptab=stats" in page.url
    page.reload()
    page.wait_for_selector(".pf2-tabs .on")
    assert page.inner_text(".pf2-tabs .on") == "Stats" and "Joel Connell" in page.inner_text(".pf2-id h2")
    page.evaluate("showPage('league')")
    assert "ptab" not in page.url


def test_profile_games_line_up_on_a_phone(page):
    page.evaluate("PF2.tab = 'matches'; sdOpenProfile('Joel Connell')")
    page.wait_for_selector(".pf2-games tbody tr")
    page.evaluate("PF2.tab = 'matches'; pf2Render()")
    x = page.evaluate("[4, 5, 6].map(n => [...new Set([...document.querySelectorAll('.pf2-games td:nth-child(' + n + ')')].map(td => Math.round(td.getBoundingClientRect().left)))].length)")
    assert x == [1, 1, 1]


def test_lettering_in_pictures_is_readable_on_a_phone(page):
    small = """() => [...document.querySelectorAll('.page.active svg text')].filter(t => t.getBoundingClientRect().width).map(t => parseFloat(getComputedStyle(t).fontSize) * Math.abs(t.getScreenCTM().a)).filter(px => px < 11)"""
    page.evaluate("PF2.tab = 'career'; sdOpenProfile('Joel Connell')")
    page.wait_for_selector(".pf2-tabs")
    page.evaluate("PF2.tab = 'career'; pf2Render()")
    page.wait_for_selector(".pf2-line text")
    assert page.evaluate(small) == []
    page.evaluate("showPage('network')")
    page.wait_for_selector("#nw-svg svg text")
    assert page.evaluate(small) == []

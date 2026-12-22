"""The opponent scouting report: the hero card, then their sides, then our history with them (one square a game)."""
from conftest import open_site
from league_fixtures import serve_league

REC = """() => { const ms = getFiltered(CRICKET_DATA.matches).filter(m => /^[WLDT]$/.test(m.Result || '') && m.Opponent === 'Cottingham CC').sort((a, b) => a.Date < b.Date ? -1 : a.Date > b.Date ? 1 : 0);
  const c = { W: 0, L: 0, D: 0, n: ms.length }; ms.forEach(m => { c[m.Result === 'W' || m.Result === 'L' ? m.Result : 'D']++; });
  const last = ms[ms.length - 1].Date.slice(0, 4), inLast = ms.filter(m => m.Date.slice(0, 4) === last);
  c.last = last; c.lastN = inLast.length; c.lastW = inLast.filter(m => m.Result === 'W').length;
  c.years = [...new Set(ms.map(m => m.Date.slice(0, 4)))].length; return c; }"""


def _report(browser, site_url, width=390):
    page, errors = open_site(browser, site_url, width=width)
    serve_league(page)
    page.evaluate("() => openOppDetail('Cottingham CC')")
    page.wait_for_selector("#op-league .sc-xi", timeout=15000)
    return page, errors


def test_hero_has_our_record_and_last_season(browser, site_url):
    page, errors = _report(browser, site_url)
    c = page.evaluate(REC)
    boxes = page.locator(".op-mast .op-box").all_inner_texts()
    assert f"Our record, {c['n']} games" in boxes[0] and f"{c['W']}–{c['L']}" in boxes[0]
    assert f"In {c['last']}" in boxes[1] and f"{c['lastW']} of {c['lastN']}" in boxes[1]
    assert "Last met" in page.inner_text(".op-mast")
    assert errors == []


def test_their_sides_come_before_our_history(browser, site_url):
    page, errors = _report(browser, site_url)
    order = page.evaluate("() => { const a = document.getElementById('op-league'), b = document.querySelector('#op-detail .op-hist'); return !!(a && b && (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)); }")
    assert order
    assert page.inner_text("#op-detail .op-hist") == "Our history with Cottingham CC"
    assert errors == []


def test_one_square_a_game_each_season(browser, site_url):
    page, errors = _report(browser, site_url)
    c = page.evaluate(REC)
    assert page.locator(".op-sq-row").count() == c["years"]
    assert page.locator(".op-sq i").count() == c["n"]
    assert page.locator(".op-sq i.W").count() == c["W"] and page.locator(".op-sq i.L").count() == c["L"]
    assert page.locator(".op-cols").count() == 0                                   # the old win-rate bars are gone
    assert errors == []

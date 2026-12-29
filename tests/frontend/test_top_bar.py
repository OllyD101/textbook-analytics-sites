"""The red top bar: badge, club name and league positions; the calendar, alerts and you."""
import pytest
from conftest import open_site


def seen(page):
    return page.evaluate("() => Object.fromEntries(['.hd-t', '.hdr-ask', '.hd-cal', '.hd-bell', '#hdMe button'].map(s => { const e = document.querySelector('.header ' + s); return [s, !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden']; }))")


def test_phone_home_has_the_name_and_other_pages_the_search_box(browser, site_url):
    page, errors = open_site(browser, site_url, 390, 844, touch=True)
    assert seen(page) == {".hd-t": True, ".hdr-ask": False, ".hd-cal": True, ".hd-bell": True, "#hdMe button": False}
    page.evaluate("() => { meSet('Jordan Callis'); showPage('batting'); }")
    page.wait_for_timeout(300)
    assert seen(page) == {".hd-t": False, ".hdr-ask": True, ".hd-cal": False, ".hd-bell": False, "#hdMe button": True}
    page.click("#hdMe button")
    assert page.evaluate("() => document.getElementById('profileSelect').value") == "Jordan Callis"
    page.evaluate("() => meSet('-')")   # not a player: alerts take that place
    assert seen(page)[".hd-bell"] and not seen(page)["#hdMe button"]
    page.click(".hd-home")
    assert page.evaluate("() => document.querySelector('.page.active').id") == "page-overview"
    assert errors == []


@pytest.mark.parametrize("width", [800, 1024, 1151, 1280, 1440, 1700])
def test_laptop_has_it_all_on_two_rows(browser, site_url, width):
    page, errors = open_site(browser, site_url, width, 800)
    page.evaluate("() => showPage('batting')")
    page.wait_for_timeout(300)
    assert all(seen(page).values())
    tops = page.evaluate("() => ['.hd-home', '.hdr-ask', '.hd-r'].map(s => { const r = document.querySelector('.header ' + s).getBoundingClientRect(); return Math.round((r.top + r.bottom) / 2); })")
    assert max(tops) - min(tops) <= 6
    assert page.evaluate("() => document.querySelector('.header').offsetHeight") <= 125
    assert page.evaluate("() => document.documentElement.scrollWidth <= innerWidth")
    assert errors == []


def test_positions_come_from_the_tables_and_wait_for_a_new_season(browser, site_url):
    page, _ = open_site(browser, site_url, 390, 844, touch=True)
    want = page.evaluate("() => ['1st', LEAGUE_TABLE.find(r => r.isHessle).pos]")
    assert page.inner_text("#hdSub").startswith(f"{want[0]}s {want[1]}")
    page.evaluate("() => { [LEAGUE_TABLE, LEAGUE_TABLE_2ND, ...Object.values(LEAGUE_TABLES)].forEach(t => t.forEach(r => { r.P = 0; })); topBar(); }")
    assert page.inner_text("#hdSub") == "Stats since 2006"

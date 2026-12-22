"""An opponent's page keeps the club in the address, so it can be shared, reloaded and gone back from."""
from conftest import open_site


def test_opening_a_club_puts_it_in_the_address_and_survives_a_reload(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    club = page.evaluate("() => CRICKET_DATA.matches.map(m => m.Opponent).find(o => /Driffield/.test(o)) || CRICKET_DATA.matches[0].Opponent")
    page.evaluate("() => showPage('opponents')")
    page.wait_for_timeout(300)
    page.evaluate("c => openOppDetail(c)", club)
    page.wait_for_timeout(500)
    assert page.evaluate("() => new URL(location.href).searchParams.get('opponent')") == club
    page.reload()
    page.wait_for_function("() => typeof OP !== 'undefined' && OP.sel", timeout=8000)
    assert page.evaluate("() => OP.sel") == club
    assert page.evaluate("() => document.querySelector('.page.active').id") == "page-opponents"
    page.evaluate("() => closeOppDetail()")
    page.wait_for_timeout(200)
    assert page.evaluate("() => new URL(location.href).searchParams.get('opponent')") is None
    assert not errors


def test_back_from_a_club_shows_the_list(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    page.wait_for_function("() => !_navRestoring")
    page.evaluate("() => showPage('opponents')")
    page.wait_for_timeout(1200)
    page.locator("#page-opponents [data-o]").first.click()
    page.wait_for_timeout(1200)
    assert page.evaluate("() => !!OP.sel && new URL(location.href).searchParams.get('opponent') === OP.sel")
    page.go_back()
    page.wait_for_timeout(1500)
    assert page.evaluate("() => OP.sel") is None
    assert page.locator("#page-opponents [data-o]").first.is_visible()
    assert not errors

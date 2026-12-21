"""League section, Task 6: League as its own menu section, and in the phone bottom bar in place of Players."""
from conftest import open_site
from league_fixtures import serve_league

TAB = "() => (document.querySelector('#lg [role=tab][aria-selected=true]') || {}).textContent"


def test_desktop_league_dropdown(browser, site_url):
    page, errors = open_site(browser, site_url, width=1280)
    serve_league(page)
    items = page.evaluate("() => [...document.querySelectorAll('#navDropdown-league .nav-dropdown-menu .nav-btn')].map(b => b.textContent.trim())")
    assert items == ["Tables", "Results", "Leaders"]
    assert page.locator("#navDropdown-matches .nav-btn:has-text('League')").count() == 0
    for label in ("Leaders", "Results", "Tables"):
        page.click("#navDropdown-league .nav-dropdown-btn")
        page.click(f"#navDropdown-league .nav-btn:has-text('{label}')")
        page.wait_for_timeout(300)
        assert page.evaluate("() => document.getElementById('page-league').classList.contains('active')")
        assert page.evaluate(TAB).strip() == label
    assert page.evaluate("() => document.querySelector('#navDropdown-league .nav-dropdown-btn').classList.contains('active')")
    assert errors == []


def test_bottom_bar_has_league_not_players(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    serve_league(page)
    labels = page.evaluate("() => [...document.querySelectorAll('#tabbar button')].map(b => b.textContent.trim())")
    assert labels == ["Home", "Matches", "Watch", "League", "Menu"]
    page.click("#tabbar [data-page=league]")
    page.wait_for_selector("#lg .lgx-tabs")
    assert page.evaluate("() => document.querySelector('#tabbar [data-page=league]').getAttribute('aria-current')") == "page"
    assert errors == []


def test_phone_menu_league_group(browser, site_url):
    page, _ = open_site(browser, site_url, width=390)
    serve_league(page)
    groups = page.evaluate("() => [...document.querySelectorAll('#mobileNavDrawer .mn-gh')].map(g => g.textContent.trim())")
    assert groups[:2] == ["Matches", "League"]
    page.evaluate("() => toggleMobileNav()")
    page.click("#mobileNavDrawer .mobile-nav-item:has-text('Leaders')")
    page.wait_for_selector("#lg .lgx-tabs")
    assert page.evaluate(TAB).strip() == "Leaders"
    act = page.evaluate("() => [...document.querySelectorAll('#mobileNavDrawer .mobile-nav-item.active')].map(b => b.textContent.trim())")
    assert act == ["Leaders"]


def test_players_still_reachable(browser, site_url):
    page, _ = open_site(browser, site_url, width=390)
    page.evaluate("() => toggleMobileNav()")
    page.click("#mobileNavDrawer .mobile-nav-item:has-text('Player Profiles')")
    page.wait_for_timeout(300)
    assert page.evaluate("() => document.getElementById('page-profiles').classList.contains('active')")


def test_home_tile_still_opens_league(browser, site_url):
    page, _ = open_site(browser, site_url, width=390)
    serve_league(page)
    page.evaluate("() => showPage('league')")
    page.wait_for_selector("#lg .lgx-tabs")
    assert page.evaluate(TAB).strip() == "Tables"

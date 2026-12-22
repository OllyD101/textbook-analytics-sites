"""Scouting in depth: the XI on show loads how they play, their danger men, their likely XI and who gets them out, straight away."""
from conftest import open_site
from league_fixtures import serve_league


def _open(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    serve_league(page)
    page.evaluate("() => openOppDetail('Cottingham CC')")
    page.wait_for_selector("#op-league .sc-xi", timeout=15000)
    card = page.locator("#op-league .sc-xi").first
    card.locator(".sc-deep .sd-play").wait_for(timeout=15000)   # no click needed: the report opens on it
    return page, card, errors


def test_likely_xi_in_batting_order(browser, site_url):
    page, card, errors = _open(browser, site_url)
    names = card.locator(".sd-xi .sd-n").all_inner_texts()
    assert names == ["P2000", "P2001", "P2002"]
    assert errors == []


def test_danger_men_and_how_they_get_out(browser, site_url):
    page, card, errors = _open(browser, site_url)
    first = card.locator(".sd-danger .sd-man").first.inner_text()
    assert "P2000" in first and "170 runs" in first          # this season and last
    assert "Caught 1" in first and "Bowled 1" in first
    assert errors == []


def test_our_bowlers_against_them(browser, site_url):
    page, card, errors = _open(browser, site_url)
    t = card.locator(".sd-match").inner_text()
    assert "X Bowler" in t and "2 wickets" in t and "P2000" in t
    assert errors == []


def test_how_they_play(browser, site_url):
    page, card, errors = _open(browser, site_url)
    tiles = card.locator(".sd-play .sd-pt").all_inner_texts()
    assert any("Batting first" in t and "Won 1, lost 1" in t and "average total 166" in t for t in tiles)   # (241 + 90) / 2
    assert any("Home · away" in t and "2–0 · 0–1" in t for t in tiles)
    assert errors == []


def test_only_the_xi_on_show_loads(browser, site_url):
    """Their other XIs wait behind the switcher; picking one loads its depth."""
    page, card, errors = _open(browser, site_url)
    assert page.locator("#op-league .sc-xi:not([hidden])").count() == 1
    assert page.locator("#op-league .sc-xi[hidden] .sd-play").count() == 0
    page.locator("#op-league .sc-pick button").nth(1).click()
    second = page.locator("#op-league .sc-xi").nth(1)
    assert second.is_visible() and not card.is_visible()
    second.locator(".sd-body").wait_for(timeout=15000)
    page.wait_for_function("() => !/Reading/.test(document.querySelectorAll('#op-league .sc-xi')[1].querySelector('.sd-body').textContent)", timeout=15000)
    assert page.locator("#op-league .sc-pick button[aria-pressed=true]").inner_text() == page.locator("#op-league .sc-pick button").nth(1).inner_text()
    assert errors == []


def test_failed_load_says_so_and_can_retry(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    serve_league(page, which="broken")
    page.evaluate("() => openOppDetail('Cottingham CC')")
    page.wait_for_selector("#op-league .sc-xi", timeout=15000)
    card = page.locator("#op-league .sc-xi").first
    page.wait_for_function("() => /Couldn/.test(document.querySelector('#op-league .sd-body').textContent)", timeout=15000)
    assert card.locator(".sd-body").get_attribute("aria-live") == "polite"
    serve_league(page)                                        # the files come back
    card.locator(".sd-retry").click()
    card.locator(".sd-play").wait_for(timeout=15000)
    assert errors == []

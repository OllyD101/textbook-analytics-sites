"""Scouting in depth: 'Their side' on each league card opens their likely XI, their best batters, our bowlers v them and how they play."""
from conftest import open_site
from league_fixtures import serve_league


def _open(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    serve_league(page)
    page.evaluate("() => openOppDetail('Cottingham CC')")
    page.wait_for_selector("#op-league .sc-xi", timeout=15000)
    card = page.locator("#op-league .sc-xi").first
    card.locator(".sc-deep summary").click()
    card.locator(".sc-deep .sd-play").wait_for(timeout=15000)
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
    t = card.locator(".sd-play").inner_text()
    assert "Batting first: won 1, lost 1" in t
    assert "166" in t                                          # average first-innings total, (241 + 90) / 2
    assert "Home: won 2, lost 0" in t and "Away: won 0, lost 1" in t
    assert errors == []


def test_closed_until_asked(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    serve_league(page)
    page.evaluate("() => openOppDetail('Cottingham CC')")
    page.wait_for_selector("#op-league .sc-xi", timeout=15000)
    assert page.locator("#op-league .sc-deep[open]").count() == 0
    assert page.locator("#op-league .sd-play").count() == 0
    assert errors == []


def test_failed_load_says_so_and_can_retry(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    serve_league(page, which="broken")
    page.evaluate("() => openOppDetail('Cottingham CC')")
    page.wait_for_selector("#op-league .sc-xi", timeout=15000)
    card = page.locator("#op-league .sc-xi").first
    card.locator(".sc-deep summary").click()
    page.wait_for_function("() => /Couldn/.test(document.querySelector('#op-league .sd-body').textContent)", timeout=15000)
    assert card.locator(".sc-deep").get_attribute("data-done") == ""
    assert card.locator(".sd-body").get_attribute("aria-live") == "polite"

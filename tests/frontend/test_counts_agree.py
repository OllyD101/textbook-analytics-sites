"""The same count everywhere, and a line that says what's missing."""
import pytest
from conftest import open_site


@pytest.fixture(scope="module")
def page(browser, site_url):
    page, errors = open_site(browser, site_url, 1280, 900)
    yield page
    assert not errors
    page.context.close()


def test_a_fifty_is_50_to_99(page):
    n = page.evaluate("CRICKET_DATA.batting.filter(r => r.Batter === 'Jordan Callis' && r.Runs >= 50 && r.Runs < 100).length")
    h = page.evaluate("CRICKET_DATA.batting.filter(r => r.Batter === 'Jordan Callis' && r.Runs >= 100).length")
    assert h > 0
    lb = "k => stLB('batting', k, '', '').find(r => r.name === 'Jordan Callis').v"
    assert page.evaluate(lb, "fifties") == n and page.evaluate(lb, "fiftyplus") == n + h                 # Compare, and the "50+ scores" list
    assert page.evaluate("_pf2Cache().all['Jordan Callis'].h50") == n                                    # his profile


def test_about_and_records_say_what_is_missing(page):
    page.evaluate("showPage('methodology')")
    t = page.inner_text("#meth-gaps")
    assert "2014 to 2016" in t and "Conceded games" in t
    page.evaluate("showPage('records')")
    page.wait_for_selector("#page-records .st-grid4 ~ .tr-note")
    t = page.inner_text("#page-records .st-grid4 ~ .tr-note")
    assert "show when each wicket fell" in t and "Fours and sixes" in t


def test_season_says_how_the_player_was_picked(page):
    page.evaluate("showPage('season')")
    page.wait_for_selector(".ss-why")
    assert "WAR" in page.inner_text(".ss-why")


def test_advice_needs_a_gap_too_big_for_chance(page):
    e = page.evaluate("[_trEdge({w: 193, n: 449}, {w: 140, n: 367}), _trEdge({w: 60, n: 100}, {w: 40, n: 100}), _trEdge({w: 5, n: 8}, {w: 40, n: 100})]")
    assert e == [0, 1, None]

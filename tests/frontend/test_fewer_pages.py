"""Fewer pages: Weather and Chase & Defend are views of Trends, Streaks of Club Records, the club network opens from a
player's profile, Fingerprints is gone, and there is one search."""
import re

from conftest import DOCS, open_site

ACTIVE = "() => document.querySelector('.page.active').id.replace('page-', '')"
SRC = DOCS.parent / "frontend" / "src"


def test_the_phone_menu(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    names = page.evaluate("() => [...document.querySelectorAll('#mobileNavDrawer .mobile-nav-item span')].map(s => s.textContent.trim())")
    assert names == ["Home", "Results", "Season", "Watch", "Opponents", "Tables", "League results", "Leaders", "Profiles", "Compare", "Form", "Numbers",
                     "Batting", "Bowling", "Fielding", "Stat Query", "Trends", "Team Picker", "Squad Depth", "What to work on", "Drills", "Team nets", "Match day", "Club Records", "Awards", "About"]
    assert not errors


def test_trends_and_records_views(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    row = lambda: page.locator(".page.active .pg-views button")
    on = lambda: page.locator(".page.active .pg-views [aria-current=true]").all_inner_texts()
    page.evaluate("() => showPage('trends')")
    want = ["Bat First vs Second", "Home vs Away", "Net Run Rate", "Close Games", "Chase & Defend", "Weather"]
    assert row().all_inner_texts() == want and on() == ["Bat First vs Second"]
    row().nth(5).click()
    assert page.evaluate(ACTIVE) == "weather" and "page=weather" in page.url
    assert row().all_inner_texts() == want and on() == ["Weather"]
    assert page.evaluate("() => document.activeElement.textContent") == "Weather"      # keyboard focus follows
    assert page.locator(".page.active h1").inner_text() == "Team Trends"
    row().nth(4).click()
    page.locator("#page-chasing .tabs .tab", has_text="Defending").click()             # its own tabs don't disturb the row
    assert on() == ["Chase & Defend"]
    row().nth(2).click()
    assert page.evaluate(ACTIVE) == "trends" and page.locator("#trends-nrr").is_visible() and on() == ["Net Run Rate"]
    page.wait_for_function("() => !_navRestoring"); page.wait_for_timeout(600)   # page changes under half a second apart are one Back step
    page.evaluate("() => showPage('records')")
    assert row().all_inner_texts() == ["All-time records", "Streaks"]
    page.wait_for_timeout(600)
    row().nth(1).click()
    assert page.evaluate(ACTIVE) == "streaks" and on() == ["Streaks"]
    assert page.evaluate("() => [...document.querySelectorAll('.page.active .sec-strip .on')].map(b => b.textContent)") == ["Club Records"]
    page.go_back(); page.wait_for_timeout(1200)
    assert page.evaluate(ACTIVE) == "records"
    assert not errors


def test_the_row_is_right_after_a_page_was_cleared(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    page.evaluate("() => { showPage('trends'); navViewGo('trends', 'close'); }")
    for p in ("overview", "matches", "league", "season", "trends"):
        page.evaluate("p => showPage(p)", p); page.wait_for_timeout(200)
    shown = page.evaluate("() => document.querySelector('#page-trends .sub-page.active').id")
    on = page.locator("#page-trends .pg-views [aria-current=true]").all_inner_texts()
    assert on == [{"trends-batfirst": "Bat First vs Second", "trends-close": "Close Games"}[shown]]
    assert not errors


def test_played_with_most_and_the_club_network(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    page.evaluate("() => { sdOpenProfile('Joel Connell'); PF2.tab = 'career'; pf2Render(); }")
    rows = page.locator(".pf2-mates [data-mate]")
    assert rows.count() == 5
    n = page.evaluate("() => { const C = _pf2Cache(), me = C.games['Joel Connell'], m = document.querySelector('.pf2-mates [data-mate]').dataset.mate; return [...C.games[m]].filter(k => me.has(k)).length; }")
    assert str(n) in rows.first.inner_text()
    page.get_by_role("button", name="See the whole club").click()
    page.wait_for_timeout(600)
    assert page.evaluate(ACTIVE) == "network" and page.locator("#nw-side .nw-name").inner_text() == "Joel Connell"
    # someone with only a few games: the map lowers its limit so they're on it
    few = page.evaluate("() => { const C = _pf2Cache().games; return Object.keys(C).find(p => C[p].size >= 10 && C[p].size < 15); }")
    page.evaluate("p => nwOpen(p)", few); page.wait_for_timeout(400)
    assert page.locator("#nw-side .nw-name").inner_text() == few
    assert page.evaluate("() => document.getElementById('nw-min').value") == "10"
    # and one with fewer still sees the whole club, not an error
    one = page.evaluate("() => { const C = _pf2Cache().games; return Object.keys(C).find(p => C[p].size < 5); }")
    page.evaluate("p => nwOpen(p)", one); page.wait_for_timeout(400)
    assert page.locator("#nw-side .nw-name").count() == 0
    assert not errors


def test_fingerprints_is_gone(browser, site_url):
    left = [f.name for f in SRC.iterdir() if re.search("fingerprint", f.name + f.read_text(encoding="utf-8"), re.I)]
    assert left == []
    page, errors = open_site(browser, site_url, width=390)
    page.goto(site_url + "/index.html?page=fingerprints"); page.wait_for_timeout(2500)
    assert page.evaluate(ACTIVE) == "overview"             # an old link opens Home
    assert not errors


def test_one_search(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    hidden = "() => (s => s.visibility === 'hidden' || s.display === 'none')(getComputedStyle(document.querySelector('.hdr-ask')))"
    page.wait_for_timeout(300)
    assert page.evaluate(hidden)                                                # Home shows its own big box only
    page.mouse.wheel(0, 1500); page.wait_for_timeout(500)
    assert not page.evaluate(hidden)                                            # scrolled past it: the one at the top is there
    page.evaluate("() => showPage('batting')"); page.wait_for_timeout(500)
    assert not page.evaluate(hidden)
    page.fill("#hdrAsk", "joel conell"); page.keyboard.press("Enter"); page.wait_for_timeout(500)
    assert page.evaluate(ACTIVE) == "overview"
    assert page.locator("#hbAns [data-v='Joel Connell']").count() >= 1             # a typo still finds him
    page.evaluate("() => { showPage('statquery'); }"); page.wait_for_timeout(500)
    page.fill("#sqxQ", "Driffield"); page.locator(".sqx-ask [type=submit]").click(); page.wait_for_timeout(500)
    assert page.evaluate(ACTIVE) == "overview" and "Driffield" in page.inner_text("#hbAns")
    page.evaluate("() => showPage('form')")
    page.evaluate("() => toggleMobileNav()"); page.wait_for_timeout(300)
    page.locator("#mobileNavDrawer .mn-search").click(); page.wait_for_timeout(600)
    assert page.evaluate("() => document.activeElement.id") == "hbQ"
    assert page.evaluate(ACTIVE) == "overview" and not page.evaluate("() => _mnavIsOpen()")
    assert not errors


def test_a_misspelt_name_in_a_question_is_read_and_said(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    page.fill("#hbQ", "most runs v drifield"); page.wait_for_timeout(600)
    text = page.inner_text("#hbAns")                             # read as Driffield, and it says so
    assert "I read drifield as Driffield" in text and "v Driffield Town" in text
    assert not errors

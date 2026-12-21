"""League section, Task 4: a game's scorecard, opened over the Results tab."""
from test_league_section import open_league


def _open_card(browser, site_url, nth=0, width=390):
    page, errors = open_league(browser, site_url, query="lgt=results", width=width)
    page.wait_for_selector("#lg-body .lgr-sc")
    btn = page.locator("#lg-body .lgr-sc").nth(nth)
    btn.click()
    page.wait_for_selector("#lgc[open] .lgc-bat")
    return page, errors


def test_card_header_and_innings(browser, site_url):
    page, errors = _open_card(browser, site_url)
    assert page.locator("#lgc .lgc-head .crest img").count() == 2
    assert page.inner_text("#lgc .lgc-head h2") == "Hessle beat Beverley Town"
    assert "Won by 5 wickets" in page.inner_text("#lgc .lgc-head")
    tabs = page.evaluate("() => [...document.querySelectorAll('#lgc .lgc-inns button')].map(b => [b.textContent.trim(), b.getAttribute('aria-pressed')])")
    assert len(tabs) == 2 and tabs[0][0].startswith("Beverley Town") and tabs[0][1] == "true"
    assert "Beverley Town batting" in page.inner_text("#lgc .lgc-body")
    assert errors == []


def test_batting_and_bowling_rows(browser, site_url):
    page, _ = _open_card(browser, site_url)
    bat = page.evaluate("() => [...document.querySelectorAll('#lgc .lgc-bat .lgc-row:not(.lgc-hd):not(.lgc-x2)')].map(r => [...r.children].map(c => c.textContent.trim()))")
    assert bat[0][0].startswith("P3000") and bat[0][-2:] == ["40", "50"]
    bowl = page.evaluate("() => [...document.querySelectorAll('#lgc .lgc-bowl .lgc-row:not(.lgc-hd)')].map(r => [r.querySelector('.lgc-nm').textContent.trim(), !!r.querySelector('.lgc-me'), ...[...r.children].slice(1).map(c => c.textContent.trim())])")
    assert bowl[0] == ["P1000", True, "12", "5", "34", "3"]
    page.click("#lgc .lgc-inns button >> nth=1")
    bat2 = page.evaluate("() => [...document.querySelectorAll('#lgc .lgc-bat .lgc-row:not(.lgc-hd):not(.lgc-x2)')].map(r => [...r.children].map(c => c.textContent.trim()))")
    assert bat2[2][-1] == ""   # balls not recorded
    assert page.locator("#lgc .lgc-bat .lgc-me").count() == 3   # Hessle batting now


def test_match_centre_link_only_for_hessle(browser, site_url):
    page, _ = _open_card(browser, site_url)
    want = page.evaluate("() => (CRICKET_DATA.matches.find(m => m.Date === '2026-09-12' && m.Team === '1st') || {}).Opponent")
    assert want
    page.evaluate("() => { window._mcArgs = null; window.openMatchCentre = function() { window._mcArgs = [...arguments]; }; }")
    page.click("#lgc .lgc-mc")
    assert page.evaluate("() => window._mcArgs") [:3] == ["2026-09-12", "1st", want]
    page2, _ = _open_card(browser, site_url, nth=1)   # Cottingham v Walkington
    assert page2.locator("#lgc .lgc-mc").count() == 0


def test_close_and_focus(browser, site_url):
    page, errors = _open_card(browser, site_url)
    assert page.evaluate("() => getComputedStyle(document.querySelector('#lgc .lgc-sheet')).overflowY") in ("auto", "scroll")
    page.keyboard.press("Escape")
    page.wait_for_timeout(200)
    assert not page.evaluate("() => document.getElementById('lgc').open")
    assert page.evaluate("() => document.activeElement.classList.contains('lgr-sc')")
    page.locator("#lg-body .lgr-sc").first.click()
    page.click("#lgc .lgc-x")
    assert not page.evaluate("() => document.getElementById('lgc').open")
    page.locator("#lg-body .lgr-sc").first.click()
    page.mouse.click(195, 20)   # above the sheet: the backdrop
    page.wait_for_timeout(200)
    assert not page.evaluate("() => document.getElementById('lgc').open")
    assert errors == []

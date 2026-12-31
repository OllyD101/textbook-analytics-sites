"""Scouting: the opponent report's league section, and Scout links from the next fixtures."""
from conftest import open_site
from league_fixtures import serve_league


def _report(browser, site_url, club="Cottingham", width=390):
    page, errors = open_site(browser, site_url, width=width)
    serve_league(page)
    page.evaluate("(c) => openOppDetail(c)", club)
    page.wait_for_selector("#op-league .sc-xi", timeout=15000)
    return page, errors


def test_league_section_on_the_report(browser, site_url):
    page, errors = _report(browser, site_url)
    first = "#op-league .sc-xi >> nth=0"
    t = page.inner_text(first)
    assert "cottingham 1st xi" in t.lower() and "189 pts" in t
    assert page.locator(first).locator(".sc-pos b").inner_text() == "1st" and "of 12" in page.locator(first).locator(".sc-pos").inner_text()
    assert page.inner_text("#op-league .sc-h2") == "Their sides in 2026"
    assert page.evaluate("() => [...document.querySelectorAll('#op-league .sc-xi')[0].querySelectorAll('.lgt-f i')].map(i => i.textContent)") == ["W", "A", "W"]
    assert page.locator(first).locator(".sc-game").count() == 3                     # their last games, against anyone
    bats = page.evaluate("() => [...document.querySelectorAll('#op-league .sc-xi')[0].querySelectorAll('.sc-bat .sc-p b')].map(b => b.textContent)")
    assert bats == ["P2000", "P2001", "P2002"]
    assert page.locator("#op-league .sc-xi").count() == 3                          # Cottingham have a team in each of our divisions
    page.locator(first).locator("button.sc-game").first.click()                    # a game with a scorecard opens it
    page.wait_for_selector("#lgc[open]", timeout=5000)
    assert "Cottingham" in page.inner_text("#lgc")
    assert errors == []


def test_no_section_for_a_club_outside_our_divisions(browser, site_url):
    page, errors = open_site(browser, site_url)
    serve_league(page)
    page.evaluate("() => openOppDetail('Hull Zingari')")
    page.wait_for_timeout(800)
    assert page.locator("#op-league .sc-xi").count() == 0 and "no team in our divisions" in page.inner_text("#op-league")
    assert errors == []


def _fixtures(page, rows):
    body = "Date,XI,Opponent,Home/Away\n" + "\n".join(rows)
    page.route("**/fixtures.csv*", lambda r: r.fulfill(status=200, body=body, content_type="text/csv"))


def test_home_next_up_with_scout_links(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    serve_league(page)
    _fixtures(page, ["2099-05-09,1st,Cottingham,Home", "2099-05-09,2nd,Welton,Away", "2099-05-16,1st,Kirkella,Away"])
    page.evaluate("() => { window.HBX && (HBX.fxAsked = false); renderHub(); }")
    page.wait_for_selector("#hb-next .sc-next", timeout=15000)
    rows = page.evaluate("() => [...document.querySelectorAll('#hb-next .sc-next')].map(r => r.textContent)")
    assert len(rows) == 2 and "Cottingham" in rows[0] and "Welton" in rows[1]     # the next game for each XI
    page.click("#hb-next .sc-next >> nth=0 >> .sc-scout")
    page.wait_for_selector("#op-league .sc-xi", timeout=15000)
    assert page.evaluate("() => document.getElementById('page-opponents').classList.contains('active')")
    assert "No games against" not in page.inner_text("#op-detail")               # "Cottingham" finds Hessle's games v "Cottingham CC"
    assert "HEAD TO HEAD" in page.inner_text("#op-detail")
    assert errors == []


def test_excel_style_fixtures_file(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    body = "\ufeffDate,XI,Opponent,Home/Away\n09/05/2099,1st XI,\"Cottingham\",H\n"
    page.route("**/fixtures.csv*", lambda r: r.fulfill(status=200, body=body, content_type="text/csv"))
    page.evaluate("() => { HBX.fxAsked = false; renderHub(); }")
    page.wait_for_selector("#hb-next .sc-next", timeout=15000)
    t = page.inner_text("#hb-next")
    assert "09 May 99" in t and "1st XI" in t and "XI XI" not in t and "Home" in t
    assert errors == []


def test_search_answer_has_scout_links(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    _fixtures(page, ["2099-05-09,1st,Cottingham,Home"])
    page.evaluate("() => { HBX.fxAsked = false; renderHub(); }")
    page.fill("#hbQ", "next fixtures")
    page.wait_for_selector("#hbNext .sc-scout", timeout=15000)
    assert errors == []


def test_scorecard_from_the_report_leaves_the_league_page_alone(browser, site_url):
    page, errors = _report(browser, site_url)
    page.evaluate("() => { LG.m = '2nd'; }")                                    # the League page was last on the 2nd XI
    btn = page.locator("#op-league button.sc-game").first
    btn.click()
    page.wait_for_selector("#lgc[open]", timeout=5000)
    assert page.evaluate("() => LG.m") == "2nd"
    assert "Cottingham" in page.inner_text("#lgc")                               # the 1st XI game still opened
    assert errors == []


def test_quick_switch_keeps_the_last_club(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    serve_league(page, delay={"2026-1st.json": 600})
    page.evaluate("() => { openOppDetail('Cottingham CC'); openOppDetail('Hull Zingari'); }")
    page.wait_for_timeout(1500)
    assert page.locator("#op-league .sc-xi").count() == 0 and "no team in our divisions" in page.inner_text("#op-league")
    assert errors == []


def test_no_fixtures_no_card(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    _fixtures(page, [])
    page.evaluate("() => { Object.keys(LEAGUE_HISTORY).forEach(y => { if (y > leagueCurrentYear()) delete LEAGUE_HISTORY[y]; }); }")                    # no preview to link to either
    page.evaluate("() => { window.HBX && (HBX.fxAsked = false); renderHub(); }")
    page.wait_for_timeout(800)
    assert page.inner_text("#hb-next").strip() == ""
    assert errors == []


def test_switcher_says_which_xi(browser, site_url):
    page, errors = _report(browser, site_url)
    labels = page.locator("#op-league .sc-pick button").all_inner_texts()
    assert labels[0] == "1st XI" and all("Cottingham" not in x for x in labels)
    assert errors == []

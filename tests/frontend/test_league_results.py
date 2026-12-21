"""League section, Task 3: the Results tab."""
from test_league_section import open_league
from league_fixtures import serve_league


def _res(browser, site_url, **kw):
    page, errors = open_league(browser, site_url, query=kw.pop("query", "lgt=results"), **kw)
    page.wait_for_timeout(300)
    return page, errors


def test_results_newest_first_grouped_by_date(browser, site_url):
    page, errors = _res(browser, site_url)
    heads = page.evaluate("() => [...document.querySelectorAll('#lg-body .lgr-day')].map(h => h.textContent.trim())")
    assert heads[:3] == ["Saturday 12 September", "Saturday 5 September", "Saturday 29 August"]
    assert len(heads) == 10
    assert page.locator("#lg-body .lgr-g").count() == 12
    assert errors == []


def _cards(page):
    return page.evaluate("""() => [...document.querySelectorAll('#lg-body .lgr-g')].map(c => ({
        names: [...c.querySelectorAll('.lgr-n')].map(n => n.textContent.trim()), bold: [...c.querySelectorAll('.lgr-n b')].map(n => n.textContent.trim()),
        badges: c.querySelectorAll('.crest img, .lg-nocr').length, me: c.classList.contains('me'), card: !!c.querySelector('.lgr-sc'),
        line: c.querySelector('.lgr-f span').textContent.trim() }))""")


def test_result_card_badges_scores_winner(browser, site_url):
    page, _ = _res(browser, site_url)
    cs = _cards(page)
    assert all(c["badges"] == 2 for c in cs)
    first = cs[0]   # 12 Sep: Hessle (home) v Beverley Town, Beverley batted first
    assert first["names"] == ["Beverley Town", "Hessle"] and first["bold"] == ["Hessle"] and first["me"]
    assert first["line"] == "Hessle won by 5 wickets"
    assert cs[1]["names"] == ["Cottingham", "Walkington"] and not cs[1]["me"]


def test_club_chip_filters(browser, site_url):
    page, _ = _res(browser, site_url)
    chips = page.evaluate("() => [...document.querySelectorAll('#lg-body .lgr-clubs button')].map(b => b.textContent.trim())")
    assert chips == ["All clubs", "Hessle", "Beverley Town", "Cottingham", "Driffield Town", "Kirkella", "Walkington", "Welton"]
    page.click("#lg-body .lgr-clubs button:has-text('Cottingham')")
    page.wait_for_timeout(200)
    cs = _cards(page)
    assert len(cs) == 4 and all("Cottingham" in c["names"] for c in cs)


def test_no_scorecard_link_for_nosc_and_abandoned(browser, site_url):
    page, _ = _res(browser, site_url)
    cs = _cards(page)
    noc = [c["line"] for c in cs if not c["card"]]
    assert noc == ["Abandoned", "Cottingham won (Kirkella conceded)"]


def test_unreadable_result_not_bold(browser, site_url):
    page, _ = _res(browser, site_url)
    c = next(c for c in _cards(page) if c["line"] == "Result to follow")
    assert c["bold"] == []


def test_empty_states(browser, site_url):
    page, errors = _res(browser, site_url, which="none")
    assert "League results haven't been fetched yet." in page.inner_text("#lg-body")
    page2, _ = _res(browser, site_url, query="lgt=results&lgs=2021")
    assert "League results start in 2025." in page2.inner_text("#lg-body")
    page3, _ = _res(browser, site_url, which="broken")
    assert "Couldn't load the 2026 results." in page3.inner_text("#lg-body")
    page3.unroute("**/league/*.json*")
    serve_league(page3)
    page3.click("#lg-body button:has-text('Try again')")
    page3.wait_for_selector("#lg-body .lgr-g")
    assert errors == []


def test_scores_show_overs_in_brackets(browser, site_url):
    page, _ = _res(browser, site_url)
    s = page.evaluate("() => [...document.querySelectorAll('#lg-body .lgr-g')[0].querySelectorAll('.lgr-s')].map(e => e.textContent.trim())")
    assert s == ["93/4 (45)", "94/1 (40.2)"]


def test_tap_anywhere_on_a_result_opens_its_scorecard(browser, site_url):
    page, errors = _res(browser, site_url)
    page.click("#lg-body .lgr-g >> nth=0 >> .lgr-n >> nth=0")   # a team name, not the Scorecard link
    page.wait_for_selector("#lgc[open] .lgc-bat")
    assert page.inner_text("#lgc .lgc-head h2") == "Hessle beat Beverley Town"
    page.keyboard.press("Escape")
    page.wait_for_timeout(200)
    assert page.evaluate("() => document.activeElement.classList.contains('lgr-sc')")
    abandoned = page.locator("#lg-body .lgr-g:has-text('Abandoned')")
    abandoned.click()                                            # no scorecard: nothing opens
    page.wait_for_timeout(300)
    assert not page.evaluate("() => document.getElementById('lgc') && document.getElementById('lgc').open")
    assert errors == []

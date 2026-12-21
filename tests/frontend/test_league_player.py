"""League polish, Task 4: a player's card from Leaders."""
from test_league_section import open_league


def _open_player(browser, site_url, name="P1000", five=False):
    page, errors = open_league(browser, site_url, query="lgt=leaders")
    page.wait_for_selector("#lg-body .lgl-who")
    if five:
        page.click("#lg-body .lgl-span button:has-text('Last 5 seasons')")
        page.wait_for_timeout(400)
    page.click(f"#lg-body .lgl-list:first-of-type .lgl-who:has-text('{name}')")
    page.wait_for_selector("#lgc[open] .lgp-games")
    return page, errors


def test_player_card_lines_match_leaders(browser, site_url):
    page, errors = _open_player(browser, site_url)
    want = page.evaluate("() => { const p = lgLeaderStats(_LGP.files).find(p => p.id === '1000'); return [p.runs, p.wkts, p.name]; }")
    t = page.inner_text("#lgc .lgc-sheet")
    assert want[2] in t and "Hessle" in t
    assert page.inner_text("#lgc .lgp-bat [data-k=runs] b") == str(want[0])
    assert page.inner_text("#lgc .lgp-bowl [data-k=wkts] b") == str(want[1])
    assert errors == []


def test_player_games_newest_first_with_scorecard_links(browser, site_url):
    page, _ = _open_player(browser, site_url)
    ds = page.evaluate("() => [...document.querySelectorAll('#lgc .lgp-g')].map(g => g.dataset.d)")
    assert ds == sorted(ds, reverse=True) and len(ds) == 6
    page.click("#lgc .lgp-g >> nth=0 >> .lgr-sc")
    page.wait_for_selector("#lgc .lgc-bat")
    assert page.inner_text("#lgc .lgc-head h2") == "Hessle beat Beverley Town"


def test_five_season_card_opens_older_scorecard(browser, site_url):
    page, _ = _open_player(browser, site_url, five=True)
    ds = page.evaluate("() => [...document.querySelectorAll('#lgc .lgp-g')].map(g => g.dataset.d)")
    assert ds[-1].startswith("2025")
    page.click("#lgc .lgp-g >> nth=-1 >> .lgr-sc")
    page.wait_for_selector("#lgc .lgc-bat")
    assert page.inner_text("#lgc .lgc-head h2") == "Hessle beat Cottingham"


def test_card_closes_and_returns_focus(browser, site_url):
    page, errors = _open_player(browser, site_url)
    page.keyboard.press("Escape")
    page.wait_for_timeout(200)
    assert not page.evaluate("() => document.getElementById('lgc').open")
    assert page.evaluate("() => document.activeElement.classList.contains('lgl-who')")
    assert errors == []


def test_games_left_out_of_figures_are_marked(browser, site_url):
    """Review: a game whose totals don't add up is listed but marked as not counted."""
    page, _ = _open_player(browser, site_url, name="P6000")
    rows = page.evaluate("() => [...document.querySelectorAll('#lgc .lgp-g')].map(g => [g.dataset.d, !!g.querySelector('.lgp-nc')])")
    assert ["2026-07-11", True] in rows and all(not nc for d, nc in rows if d != "2026-07-11")

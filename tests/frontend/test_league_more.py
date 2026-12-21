"""League: next season's tables, profile links, Show 50 more, Back from a scorecard, head-to-head strip."""
import json
from conftest import open_site
from league_fixtures import serve_league
from test_league_section import open_league

NEXT = """(p) => { const rows = LEAGUE_HISTORY['2026']['1st'].rows.map((r, i) => Object.assign({}, r, {P: i === 11 ? Math.min(p, 2) : p, W: 0, L: 0, pts: 0, pos: i + 1}));
    LEAGUE_HISTORY['2027'] = {'1st': {division_name: 'Division 1 Holderness', columns_missing: [], rows: rows}}; LG.y = ''; LG.picked = false; }"""


def _with_2027(browser, site_url, played=0, tab=""):
    page, errors = open_site(browser, site_url)
    serve_league(page)
    page.evaluate(NEXT, played)
    page.evaluate("() => showPage('league')")
    if tab:
        page.evaluate(f"() => lgSetTab('{tab}')")
    page.wait_for_selector("#lg .lgx-tabs")
    page.wait_for_timeout(400)
    return page, errors


def test_next_season_in_row_but_page_opens_on_last(browser, site_url):
    page, errors = _with_2027(browser, site_url)
    assert page.evaluate("() => [...document.querySelectorAll('#lg .lgx-years button')].map(b => b.textContent)")[0] == "2027"
    assert page.inner_text("#lg .lgx-years .on") == "2026"
    note = page.inner_text("#lg .lgx-note")
    assert "The 2027 season hasn't started yet, so this shows 2026." in note
    page.click("#lg .lgx-note button")
    page.wait_for_timeout(300)
    assert page.inner_text("#lg .lgx-years .on") == "2027" and page.locator("#lg .lgx-note").count() == 0
    assert errors == []


def test_next_season_table_has_no_positions_yet(browser, site_url):
    page, _ = _with_2027(browser, site_url)
    page.click("#lg .lgx-note button")
    page.wait_for_timeout(300)
    pos = page.evaluate("() => [...document.querySelectorAll('#lg .lgt-r:not(.lgt-h) .lg-pos')].map(p => p.textContent)")
    assert pos and set(pos) == {"–"}
    assert "hasn’t started" in page.inner_text("#lg .lgt-card")
    page.click("#lg [role=tab]:has-text('Results')")
    page.wait_for_timeout(400)
    assert "No 2027 games played yet." in page.inner_text("#lg-body")


def test_after_three_games_each_page_opens_on_new_season(browser, site_url):
    page, _ = _with_2027(browser, site_url, played=3)
    assert page.inner_text("#lg .lgx-years .on") == "2027" and page.locator("#lg .lgx-note").count() == 0


def test_show_fifty_more(browser, site_url):
    page, _ = open_league(browser, site_url, query="lgt=leaders")
    page.wait_for_selector("#lg-body .lgl-more")
    n = page.evaluate("() => _lgRank(lgLeaderStats(_LGP.files), 'bat', {k: 'runs', dir: 0}).length")
    assert page.inner_text("#lg-body .lgl-more").strip() == f"Show {min(50, n - 10)} more ({n - 10} left)"
    page.click("#lg-body .lgl-more")
    page.wait_for_timeout(200)
    assert page.locator("#lg-body .lgl-list:first-of-type tbody tr").count() == min(n, 60)


def test_back_from_scorecard_to_player(browser, site_url):
    page, errors = open_league(browser, site_url, query="lgt=leaders")
    page.click("#lg-body .lgl-list:first-of-type .lgl-who:has-text('P1000')")
    page.wait_for_selector("#lgc .lgp-games")
    page.click("#lgc .lgp-g >> nth=0 >> .lgr-sc")
    page.wait_for_selector("#lgc .lgc-bat")
    assert page.inner_text("#lgc .lgc-back").strip() == "Back to P1000"
    page.click("#lgc .lgc-back")
    page.wait_for_selector("#lgc .lgp-games")
    page.keyboard.press("Escape")
    page.wait_for_timeout(200)
    assert page.evaluate("() => document.activeElement.classList.contains('lgl-who')")
    assert errors == []


def test_profile_link_for_hessle_players(browser, site_url):
    page, errors = open_league(browser, site_url, query="lgt=leaders")
    real = page.evaluate("() => [...document.querySelectorAll('#profileSelect option')].map(o => o.value).filter(Boolean)[0]")
    page.evaluate("(n) => { _LGP.files.forEach(f => f.games.forEach(g => g.inn.forEach(i => { i.bat.forEach(b => { if (b[1] === '1000') b[0] = n; }); i.bowl.forEach(b => { if (b[1] === '1000') b[0] = n; }); }))); lgOpenPlayer('1000'); }", real)
    page.wait_for_selector("#lgc .lgp-games")
    page.click("#lgc .lgp-prof")
    page.wait_for_timeout(400)
    assert page.evaluate("() => document.getElementById('page-profiles').classList.contains('active') && document.getElementById('profileSelect').value") == real
    assert page.evaluate("() => document.getElementById('lgc').open") is False
    page.evaluate("() => lgOpenPlayer('2000')")   # Cottingham: no profile link
    page.wait_for_selector("#lgc .lgp-games")
    assert page.locator("#lgc .lgp-prof").count() == 0
    assert errors == []


def test_scorecard_hessle_names_link_to_profiles(browser, site_url):
    page, _ = open_league(browser, site_url, query="lgt=results")
    real = page.evaluate("() => [...document.querySelectorAll('#profileSelect option')].map(o => o.value).filter(Boolean)[0]")
    page.evaluate("async (n) => { const f = await lgFile('2026', '1st'); f.games[0].inn[0].bowl[0][0] = n; }", real)
    page.locator("#lg-body .lgr-sc").first.click()
    page.wait_for_selector("#lgc .lgc-bowl")
    assert page.locator("#lgc .lgc-bowl .lgc-prof").count() == 1
    assert page.locator("#lgc .lgc-bat .lgc-prof").count() == 0   # Beverley's batters: not ours


def test_head_to_head_strip(browser, site_url):
    page, errors = open_league(browser, site_url, query="lgt=results")
    page.click("#lg-body .lgr-clubs button:has-text('Cottingham')")
    page.wait_for_selector("#lg-body .lgr-h2h .lgr-h2h-in")
    t = page.inner_text("#lg-body .lgr-h2h")
    assert "Hessle v Cottingham" in t
    boxes = page.evaluate("() => [...document.querySelectorAll('#lg-body .lgr-h2h .lgt-f i')].map(i => i.textContent)")
    assert boxes == ["A"]                       # 2026: abandoned (29 Aug)
    assert "Last 5 seasons: won 1, 1 abandoned" in t   # 2025: Hessle beat Cottingham
    page.click("#lg-body .lgr-clubs button:has-text('Hessle')")
    page.wait_for_timeout(300)
    assert page.locator("#lg-body .lgr-h2h").count() == 0
    assert errors == []


def test_one_team_behind_does_not_hold_the_page_back(browser, site_url):
    """Review: a team on 2 games (a withdrawal) while the rest have played 5 doesn't keep the page on last season."""
    page, _ = _with_2027(browser, site_url, played=5)
    assert page.inner_text("#lg .lgx-years .on") == "2027" and page.locator("#lg .lgx-note").count() == 0


def test_preseason_is_not_a_finish(browser, site_url):
    """Review: the pre-season table (Hessle listed 4th by Play-Cricket's order) isn't a finish in the history chart."""
    page, errors = _with_2027(browser, site_url)
    assert "2006–2026" in page.inner_text("#lg .lgt-hist")
    page.evaluate("() => lgOpen('1st')")
    page.wait_for_selector("#lg .lg-back")
    bars = page.evaluate("() => [...document.querySelectorAll('#lg .lg-hist .lg-hb small')].map(s => s.textContent)")
    assert "27" not in bars
    assert errors == []

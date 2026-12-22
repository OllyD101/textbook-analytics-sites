"""League section, Task 2: one page with Season and XI pickers, Tables / Results / Leaders tabs, and the Tables tab."""
from conftest import open_site
from league_fixtures import serve_league

READY = "typeof CRICKET_DATA !== 'undefined' && CRICKET_DATA && CRICKET_DATA.matches && CRICKET_DATA.matches.length > 0"


def open_league(browser, site_url, which="full", query="", width=390, height=900, delay=None):
    page, errors = open_site(browser, site_url, width=width, height=height)
    serve_league(page, which, delay)
    if query:
        page.goto(site_url + "/index.html?page=league&" + query)
        page.wait_for_function(READY, timeout=30000)
    else:
        page.evaluate("() => showPage('league')")
    page.wait_for_selector("#lg .lgx-tabs", timeout=15000)
    page.wait_for_timeout(400)
    return page, errors


def chip(page, group):
    return page.evaluate(f"() => (document.querySelector('#lg .lgx-{group} .on') || {{}}).textContent")


def test_tabs_and_pickers_shared(browser, site_url):
    page, errors = open_league(browser, site_url)
    assert page.evaluate("() => [...document.querySelectorAll('#lg [role=tab]')].map(b => b.textContent.trim())")[:3] == ["Tables", "Results", "Leaders"]   # plus the preview while next season's tables are out
    page.click("#lg .lgx-xis button:has-text('2nd XI')")
    page.click("#lg [role=tab]:has-text('Results')")
    page.wait_for_timeout(300)
    assert chip(page, "xis").strip() == "2nd XI"
    assert page.evaluate("() => document.querySelector('#lg [role=tab][aria-selected=true]').textContent.trim()") == "Results"
    url = page.url
    assert "lgt=results" in url and "lgx=2nd" in url
    assert errors == []


def test_deep_link_opens_tab(browser, site_url):
    page, errors = open_league(browser, site_url, query="lgt=leaders&lgs=2025&lgx=1st")
    assert page.evaluate("() => document.querySelector('#lg [role=tab][aria-selected=true]').textContent.trim()") == "Leaders"
    assert chip(page, "years").strip() == "2025" and chip(page, "xis").strip() == "1st XI"
    assert errors == []


def test_old_lgxi_link_opens_detail(browser, site_url):
    page, errors = open_site(browser, site_url)
    serve_league(page)
    page.goto(site_url + "/index.html?page=league&lgxi=1st")
    page.wait_for_function(READY, timeout=30000)
    page.wait_for_selector("#lg .lg-back", timeout=15000)
    assert page.locator("#lg .lgf-r").count() > 10 and page.locator("#lg .lg-full, #lg .lg-h2h").count() == 0   # the new finishes view, not the old table page
    assert errors == []


def _rows(page):
    return page.evaluate("""() => [...document.querySelectorAll('#lg .lgt-r:not(.lgt-h)')].map(r => ({
        team: r.querySelector('.lgt-team').textContent.trim(), pts: r.querySelector('.lgt-pts').textContent.trim(),
        badge: !!r.querySelector('.crest img, .lg-nocr'), form: [...r.querySelectorAll('.lgt-f i')].map(i => i.textContent) }))""")


def test_table_has_badges_and_last5(browser, site_url):
    page, errors = open_league(browser, site_url)
    rows = _rows(page)
    assert len(rows) == 12 and all(r["badge"] for r in rows)
    hes = next(r for r in rows if r["team"] == "Hessle")
    assert hes["form"] == ["W", "D", "A", "D", "W"]
    assert page.locator("#lg .lgt-h:has-text('Last 5')").count() == 1
    assert errors == []


def test_table_without_file_is_unchanged(browser, site_url):
    page, errors = open_league(browser, site_url, which="none")
    rows = _rows(page)
    want = page.evaluate("() => LEAGUE_TABLE.map(r => [r.isHessle ? 'Hessle' : (r.short || r.team), String(r.pts)])")
    assert [[r["team"], r["pts"]] for r in rows] == want
    assert page.locator("#lg .lgt-h:has-text('Last 5')").count() == 0
    assert all(r["form"] == [] for r in rows)
    assert errors == []


def test_hessle_card(browser, site_url):
    page, _ = open_league(browser, site_url)
    t = page.inner_text("#lg .lgt-card")
    assert "4th" in t and "of 12" in t and "158" in t


def test_where_we_finished_opens_detail(browser, site_url):
    page, _ = open_league(browser, site_url)
    page.click("#lg .lgt-hist")
    page.wait_for_selector("#lg .lg-back")
    page.click("#lg .lg-back")
    page.wait_for_selector("#lg .lgx-tabs")


def test_latest_results_panel_laptop(browser, site_url):
    page, errors = open_league(browser, site_url, width=1280)
    assert page.locator("#lg-side .lgr-g").count() == 5
    page.click("#lg-side .lgx-all")
    page.wait_for_timeout(300)
    assert page.evaluate("() => document.querySelector('#lg [role=tab][aria-selected=true]').textContent.trim()") == "Results"
    page2, _ = open_league(browser, site_url, width=390)
    assert page2.locator("#lg-side .lgr-g").count() == 0 or not page2.is_visible("#lg-side")
    assert errors == []


def test_quick_switch_draws_last_choice(browser, site_url):
    page, errors = open_league(browser, site_url, delay={"2026-1st.json": 900})
    page.click("#lg .lgx-years button:has-text('2025')")
    page.click("#lg .lgx-years button:has-text('2026')")
    page.click("#lg .lgx-years button:has-text('2025')")
    page.wait_for_timeout(1500)
    assert chip(page, "years").strip() == "2025"
    want = page.evaluate("() => LEAGUE_HISTORY['2025']['1st'].rows.map(r => String(r.pts))")
    assert [r["pts"] for r in _rows(page)] == want
    assert errors == []


def test_table_form_for_opponents_from_other_xis(browser, site_url):
    """Review: the 2nd XI table's Humbleton row (a 1st XI side) shows its form, not blank boxes."""
    page, errors = open_league(browser, site_url, query="lgs=2026&lgx=2nd")
    rows = {r["team"]: r["form"] for r in _rows(page)}
    assert rows["Humbleton"] == ["W"] and rows["Hessle"] == ["L", "L", "W"]
    assert errors == []


def test_season_row_has_every_season_and_no_earlier_box(browser, site_url):
    page, _ = open_league(browser, site_url)
    ys = page.evaluate("() => [...document.querySelectorAll('#lg .lgx-years button')].map(b => b.textContent.trim())")
    want = page.evaluate("() => _lgYears()")
    assert ys == want and len(ys) > 5
    assert page.locator("#lg .lgx-earlier").count() == 0
    assert page.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth")


def test_old_season_scrolled_into_view(browser, site_url):
    page, _ = open_league(browser, site_url, query="lgs=2010&lgx=1st")
    vis = page.evaluate("""() => { const r = document.querySelector('#lg .lgx-years'), b = r.querySelector('.on'); const a = r.getBoundingClientRect(), c = b.getBoundingClientRect();
        return c.left >= a.left - 1 && c.right <= a.right + 1; }""")
    assert vis


def test_page_has_one_description_line(browser, site_url):
    page, _ = open_league(browser, site_url)
    assert page.locator("#page-league .pg-head p").count() == 0
    assert "Division" in page.inner_text("#lg .lgx-sub") or "standings" in page.inner_text("#lg .lgx-sub")


def test_tap_team_opens_its_results(browser, site_url):
    page, _ = open_league(browser, site_url)
    page.click("#lg .lgt-r:has-text('Cottingham')")
    page.wait_for_selector("#lg-body .lgr-clubs")
    assert page.evaluate("() => document.querySelector('#lg [role=tab][aria-selected=true]').textContent.trim()") == "Results"
    assert page.inner_text("#lg-body .lgr-clubs .on").strip() == "Cottingham"
    page.keyboard.press("Shift+Tab")   # rows are reachable and work from the keyboard too
    page.click("#lg [role=tab]:has-text('Tables')")
    page.wait_for_selector("#lg .lgt-r .lgt-tn[role=button]")   # the team name is the row's button (rows read as a table)
    page.focus("#lg .lgt-r:has-text('Welton') .lgt-tn[role=button]")
    page.keyboard.press("Enter")
    page.wait_for_selector("#lg-body .lgr-clubs .on")
    assert page.inner_text("#lg-body .lgr-clubs .on").strip() == "Welton"


def test_tap_hessle_card_opens_hessle_results(browser, site_url):
    page, _ = open_league(browser, site_url)
    page.click("#lg .lgt-card")
    page.wait_for_selector("#lg-body .lgr-clubs .on")
    assert page.inner_text("#lg-body .lgr-clubs .on").strip() == "Hessle"


def test_rows_not_tappable_without_results(browser, site_url):
    page, _ = open_league(browser, site_url, which="none")
    assert page.locator("#lg .lgt-r[role=button]").count() == 0


def test_tappable_rows_keep_their_figures_for_screen_readers(browser, site_url):
    page, _ = open_league(browser, site_url)
    assert page.locator("#lg .lgt-r[role=button][aria-label], #lg .lgt-card[aria-label]").count() == 0



def test_where_weve_finished_is_the_new_view(browser, site_url):
    """Fixed: the button opened the old table page; it now shows the finishes chart and season list, and a season opens its table."""
    page, errors = open_league(browser, site_url)
    page.click("#lg .lgt-hist")
    page.wait_for_selector("#lg .lgf-list")
    assert page.locator("#lg .lg-full, #lg .lg-h2h, #lg .lg-hero").count() == 0
    first = page.evaluate("() => [...document.querySelectorAll('#lg .lgf-y')].map(y => y.textContent)")
    assert first[0] > first[-1]                                     # newest first
    page.click("#lg .lgf-r:has-text('2015')")
    page.wait_for_selector("#lg .lgx-tabs")
    assert page.inner_text("#lg .lgx-years .on").strip() == "2015"
    assert page.evaluate("() => document.querySelector('#lg [role=tab][aria-selected=true]').textContent.trim()") == "Tables"
    assert errors == []

"""League › Preview: next season's divisions before a ball is bowled, with last season's finish and key players for each team."""
from conftest import open_site
from league_fixtures import serve_league

NEXT = """() => {
  const row = (t, isH) => ({ pos: 0, team: t, short: t.replace(/ CC$/, ''), P: 0, W: 0, T: 0, L: 0, pts: 0, nrr: 0, isHessle: !!isH, rem: 0 });
  LEAGUE_HISTORY['2027'] = { '1st': { division_name: 'Premier Division', rows: [
    row('Brandesburton CC'), row('Cottingham CC'), row('Hessle CC', true), row('Swanland CC'), row('Zeta CC')] } };
  LG.y = ''; LG.t = 'tables'; renderLg.done = 0;
}"""


def _preview(browser, site_url, width=390):
    page, errors = open_site(browser, site_url, width=width)
    serve_league(page)
    page.evaluate("() => showPage('league')")
    page.evaluate(NEXT)
    page.evaluate("() => lgSetTab('preview')")
    page.wait_for_selector(".lpv-div .lpv-t", timeout=15000)
    return page, errors


def _row(page, name):
    return page.locator(".lpv-t", has_text=name).first.inner_text()


def test_preview_tab_only_with_next_seasons_tables(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    serve_league(page)
    page.evaluate("() => showPage('league')")
    page.wait_for_selector(".lgx-tabs", timeout=15000)
    assert page.locator("#lgtab-preview").count() == 0
    page.evaluate(NEXT)
    page.evaluate("() => renderLg()")
    assert page.locator("#lgtab-preview").inner_text() == "2027 preview"
    assert errors == []


def test_each_team_with_last_seasons_finish(browser, site_url):
    page, errors = _preview(browser, site_url)
    assert "Premier Division" in page.inner_text(".lpv-div")
    assert "1st last season" in _row(page, "Cottingham")
    assert "12th last season" in _row(page, "Brandesburton")
    assert "7th in the 2nd XI division" in _row(page, "Swanland")      # came from another of our divisions
    assert "New" in _row(page, "Zeta")
    names = page.locator(".lpv-div .lpv-t .lpv-n").all_inner_texts()
    assert names[:2] == ["Cottingham", "Hessle"]                         # last season's order first, newcomers after
    assert errors == []


def test_key_players_from_last_season(browser, site_url):
    page, errors = _preview(browser, site_url)
    t = _row(page, "Cottingham")
    assert "P2000" in t and "120 runs" in t
    assert errors == []


def test_tap_a_team_to_scout_it(browser, site_url):
    page, errors = _preview(browser, site_url)
    page.locator("button.lpv-t", has_text="Cottingham").first.click()
    page.wait_for_selector("#op-league .sc-xi", timeout=15000)
    assert errors == []


def test_home_links_to_the_preview_before_fixtures(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    serve_league(page)
    page.route("**/fixtures.csv*", lambda r: r.fulfill(status=200, body="Date,XI,Opponent,Home/Away\n", content_type="text/csv"))
    page.evaluate(NEXT)
    page.evaluate("() => { HBX.fxAsked = false; renderHub(); }")
    page.wait_for_selector("#hb-next .hb-pv", timeout=15000)
    assert "2027 season preview" in page.inner_text("#hb-next")
    page.click("#hb-next .hb-pv")
    page.wait_for_selector(".lpv-div", timeout=15000)
    assert errors == []

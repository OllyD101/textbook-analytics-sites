"""League › Preview: next season's divisions before a ball is bowled, with last season's finish and key players for each team."""
from conftest import open_site
from league_fixtures import serve_league

NEXT = """() => {
  const row = (t, isH) => ({ pos: 0, team: t, short: t.replace(/ CC$/, ''), P: 0, W: 0, T: 0, L: 0, pts: 0, nrr: 0, isHessle: !!isH, rem: 0 });
  LEAGUE_HISTORY['2027'] = { '1st': { division_name: 'Premier Division', rows: [
    row('Brandesburton CC'), row('Cottingham CC'), row('Hessle CC', true), row('Swanland CC'), row('Welton CC'), row('Zeta CC')] },
    '2nd': { division_name: 'Division Two', rows: [row('Hessle CC 2nd XI', true), row('Welton CC'), row('Kirkella CC')] } };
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
    page.evaluate("() => { Object.keys(LEAGUE_HISTORY).forEach(y => { if (y > leagueCurrentYear()) delete LEAGUE_HISTORY[y]; }); }")                    # without next season's tables (the real data has them from December)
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
    assert "7th in Division Two" in _row(page, "Swanland")             # came from another of our divisions, named as the league names it
    assert "New" in _row(page, "Zeta")
    second = page.locator(".lpv-div").nth(1)
    welton2 = second.locator(".lpv-t", has_text="Welton").inner_text()
    assert "New" in welton2 and "Premier" not in welton2                 # their 1st XI is still in the Premier Division
    assert "11th last season" in second.locator(".lpv-t", has_text="Kirkella").inner_text()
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


def test_no_preview_once_some_divisions_have_started(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    serve_league(page)
    page.evaluate("() => showPage('league')")
    page.evaluate(NEXT)
    page.evaluate("() => { LEAGUE_HISTORY['2027']['1st'].rows[0].P = 3; renderLg(); }")
    assert page.locator("#lgtab-preview").count() == 0
    assert errors == []


def test_a_clubs_other_xi_is_not_last_seasons_team(browser, site_url):
    """Olly: Beverley's 3rd XI went up and their 4th XI came into our division; the preview showed the 4ths as the 3rds.
    Rows now say which XI they are; one that wasn't in any of our divisions last season is new, whatever its club did."""
    page, errors = open_site(browser, site_url, width=390)
    serve_league(page)
    page.evaluate("() => showPage('league')")
    page.evaluate("""() => {
      const row = (t, xi, isH) => ({ pos: 0, team: t, short: t.replace(/ CC$/, ''), xi: xi, P: 0, W: 0, T: 0, L: 0, pts: 0, nrr: 0, isHessle: !!isH, rem: 0 });
      LEAGUE_HISTORY['2027'] = { '1st': { division_name: 'Premier Division', rows: [
        row('Cottingham CC', '1st XI'), row('Hessle CC', '1st XI', true), row('Beverley Town CC', '2nd XI')] } };
      renderLg.done = 0; lgSetTab('preview');
    }""")
    page.wait_for_selector(".lpv-div .lpv-t", timeout=15000)
    bev = page.locator(".lpv-t", has_text="Beverley").first.inner_text()
    assert "Beverley Town 2nd XI" in bev and "New" in bev and "last season" not in bev
    cot = page.locator(".lpv-t", has_text="Cottingham").first.inner_text()
    assert "1st last season" in cot and "P2000" in cot
    assert errors == []


def test_division_headers_use_the_leagues_own_names(browser, site_url):
    """Olly: the header said '1st XI · The 1st XI division'. It shows the league's name; with none known, just the XI."""
    page, errors = _preview(browser, site_url)
    heads = page.locator(".lpv-div h3").all_inner_texts()
    assert heads[0] == "1st XI · Premier Division" and heads[1] == "2nd XI · Division Two"
    page.evaluate("() => { delete LEAGUE_HISTORY['2027']['1st'].division_name; LG.req = (LG.req || 0) + 1; renderLg(); }")
    page.wait_for_selector(".lpv-div .lpv-t", timeout=15000)
    heads = page.locator(".lpv-div h3").all_inner_texts()
    assert heads[0] == "1st XI" and "division" not in heads[0].lower()
    assert errors == []


def test_last_seasons_division_named_from_the_league_files(browser, site_url):
    """A team that was in another of our divisions says which, by name, even when league.json lacks the names."""
    page, errors = _preview(browser, site_url)
    page.evaluate("() => { Object.values(LEAGUE_HISTORY).forEach(s => Object.values(s).forEach(t => { if (t) t.division_name = null; })); renderLg(); }")
    page.wait_for_selector(".lpv-div .lpv-t", timeout=15000)
    assert page.evaluate("() => [_lpvDivName('1st', '2026'), _lpvDivName('2nd', '2026'), _lgDiv('1st', '2025')]") == ["Premier Division", "Division Two", "Division One"]
    assert page.locator(".lpv-div h3").all_inner_texts()[0] == "1st XI"
    assert errors == []

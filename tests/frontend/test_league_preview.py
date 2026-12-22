"""League › Preview: next season's divisions before a ball is bowled, with last season's finish and key players for each team."""
from conftest import open_site
from league_fixtures import serve_league

NEXT = """() => {
  const row = (t, isH) => ({ pos: 0, team: t, short: t.replace(/ CC$/, ''), P: 0, W: 0, T: 0, L: 0, pts: 0, nrr: 0, isHessle: !!isH, rem: 0 });
  LEAGUE_HISTORY['2027'] = { '1st': { division_name: 'Premier Division', rows: [
    row('Brandesburton CC'), row('Cottingham CC'), row('Hessle CC', true), row('Swanland CC'), row('Welton CC'), row('Zeta CC')] },
    '2nd': { division_name: 'Division Two', rows: [row('Hessle CC 2nd XI', true), row('Welton CC'), row('Kirkella CC')] } };
  Object.keys(LEAGUE_DIVS).forEach(k => delete LEAGUE_DIVS[k]);   // the fixture league files name the divisions, not the real league.json
  LG.y = ''; LG.t = 'tables'; renderLg.done = 0;
}"""


def _preview(browser, site_url, width=390):
    page, errors = open_site(browser, site_url, width=width)
    serve_league(page)
    page.evaluate("() => showPage('league')")
    page.evaluate(NEXT)
    page.evaluate("() => lgSetTab('preview')")
    page.wait_for_selector(".lpv-div .lpv-tile", timeout=15000)
    return page, errors


def _tile(page, name):
    """A club's badge tile: what it shows and what a screen reader hears."""
    t = page.locator(".lpv-tile", has_text=name).first
    return (t.inner_text() + " | " + (t.get_attribute("aria-label") or ""))


def _open(page, name):
    page.locator("button.lpv-tile", has_text=name).first.click()
    page.wait_for_selector("#lgc[open] .lpv-sheet", timeout=15000)
    return page.inner_text("#lgc .lpv-sheet")


def _xi(page, xi):
    page.evaluate("(x) => lgPick(x)", xi)
    page.wait_for_selector(".lpv-div .lpv-tile", timeout=15000)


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
    assert page.inner_text(".lpv-div h3") == "Premier Division"
    assert "1st last season" in _tile(page, "Cottingham") and _tile(page, "Cottingham").startswith("1st")
    assert "12th last season" in _tile(page, "Brandesburton")
    assert "7th in Division Two" in _tile(page, "Swanland")             # came from another of our divisions, named as the league names it
    assert "from Division Two" in _tile(page, "Swanland")
    assert "New" in _tile(page, "Zeta") and "new to our divisions" in _tile(page, "Zeta")
    names = page.locator(".lpv-div .lpv-tn").all_inner_texts()
    assert names[:2] == ["Cottingham", "Hessle"]                         # last season's order first, newcomers after
    assert page.locator(".lpv-tile.me").count() == 1 and page.locator("button.lpv-tile.me").count() == 0   # our own tile opens nothing
    _xi(page, "2nd")
    welton2 = _tile(page, "Welton")
    assert "New" in welton2 and "Premier" not in welton2                 # their 1st XI is still in the Premier Division
    assert "11th last season" in _tile(page, "Kirkella")
    assert errors == []


def test_dots_are_our_results_against_them_last_season(browser, site_url):
    page, errors = _preview(browser, site_url)
    want = page.evaluate("""() => (CRICKET_DATA.matches || []).filter(m => m.Team === '1st' && _crestKey(m.Opponent) === _crestKey('Cottingham CC')
      && String(m.Date).slice(0, 4) === '2026').sort((a, b) => a.Date < b.Date ? -1 : 1).map(m => m.Result === 'W' || m.Result === 'L' ? m.Result : 'D')""")
    tile = page.locator("button.lpv-tile", has_text="Cottingham").first
    got = tile.locator(".lpv-dots i").evaluate_all("els => els.map(e => e.className)")
    assert got == want
    if want:
        assert "In 2026 we" in tile.get_attribute("aria-label")
    assert page.locator("button.lpv-tile", has_text="Zeta").first.locator(".lpv-dots").count() == 0   # never met: no dots
    assert errors == []


def test_key_players_from_last_season(browser, site_url):
    page, errors = _preview(browser, site_url)
    t = _open(page, "Cottingham")
    assert "P2000" in t and "120" in t and "Players to watch" in t
    assert "1st last season" in t.lower() and "our 1st xi v them" in t.lower()
    assert errors == []


def test_the_preview_slides_up_and_closes_back_to_its_tile(browser, site_url):
    page, errors = _preview(browser, site_url)
    _open(page, "Cottingham")
    assert page.get_attribute("#lgc", "aria-label") == "Cottingham, 2027 preview"
    page.keyboard.press("Escape")
    page.wait_for_function("() => !document.getElementById('lgc').open")
    assert page.evaluate("() => document.activeElement.classList.contains('lpv-tile') && document.activeElement.textContent.includes('Cottingham')")
    page.wait_for_function("() => document.getElementById('lgc').getAttribute('aria-label') === 'Scorecard'")   # the shared sheet is the scorecard's again
    assert errors == []


def test_tap_a_team_to_scout_it(browser, site_url):
    page, errors = _preview(browser, site_url)
    _open(page, "Cottingham")
    page.click("#lgc .lpv-go")
    page.wait_for_selector("#op-league .sc-xi", timeout=15000)
    assert not page.evaluate("() => document.getElementById('lgc').open")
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
    page.wait_for_selector(".lpv-div .lpv-tile", timeout=15000)
    bev = _tile(page, "Beverley")
    assert "Beverley Town 2nd XI" in bev and "New" in bev and "last season" not in bev
    assert "1st last season" in _tile(page, "Cottingham")
    assert "P2000" in _open(page, "Cottingham")
    assert errors == []


def test_division_headers_use_the_leagues_own_names(browser, site_url):
    """Olly: the header said '1st XI · The 1st XI division'. It shows the league's name; with none known, just the XI."""
    page, errors = _preview(browser, site_url)
    assert page.inner_text(".lpv-div h3") == "Premier Division" and page.inner_text(".lpv-eye") == "HESSLE 1ST XI · 2027"
    _xi(page, "2nd")
    assert page.inner_text(".lpv-div h3") == "Division Two"
    _xi(page, "1st")
    page.evaluate("() => { delete LEAGUE_HISTORY['2027']['1st'].division_name; LG.req = (LG.req || 0) + 1; renderLg(); }")
    page.wait_for_selector(".lpv-div .lpv-tile", timeout=15000)
    head = page.inner_text(".lpv-div h3")
    assert head == "1st XI" and "division" not in head.lower()
    assert errors == []


def test_last_seasons_division_named_from_the_league_files(browser, site_url):
    """A team that was in another of our divisions says which, by name, even when league.json lacks the names."""
    page, errors = _preview(browser, site_url)
    page.evaluate("() => { Object.values(LEAGUE_HISTORY).forEach(s => Object.values(s).forEach(t => { if (t) t.division_name = null; })); Object.keys(LEAGUE_DIVS).forEach(k => delete LEAGUE_DIVS[k]); renderLg(); }")   # league.json's own names gone: the league files' index still has them
    page.wait_for_selector(".lpv-div .lpv-tile", timeout=15000)
    assert page.evaluate("() => [_lpvDivName('1st', '2026'), _lpvDivName('2nd', '2026'), _lgDiv('1st', '2025')]") == ["Premier Division", "Division Two", "Division One"]
    assert page.inner_text(".lpv-div h3") == "1st XI"
    assert errors == []


def test_a_shortened_club_name_in_our_scorecards_still_counts(browser, site_url):
    """Our scorecards call Sutton-on-Hull CC just "Sutton": its tile had no dots and its preview no record."""
    page, errors = _preview(browser, site_url)
    before = page.locator("button.lpv-tile", has_text="Cottingham").first.locator(".lpv-dots i").count()
    page.evaluate("""() => { CRICKET_DATA.matches.push({ Team: '1st', Opponent: 'Cotting', Date: '2026-09-30', Result: 'W', 'Home/Away': 'Home',
      'Runs Scored': 150, 'Runs Conceded': 120, 'Wickets Lost': 6, 'Wickets Taken': 10, 'Bat/Field First': 'Bat' }); LG.req = (LG.req || 0) + 1; renderLg(); }""")
    page.wait_for_selector(".lpv-div .lpv-tile", timeout=15000)
    page.wait_for_function("(n) => document.querySelector('button.lpv-tile') && [...document.querySelectorAll('button.lpv-tile')].find(b => b.textContent.includes('Cottingham')).querySelectorAll('.lpv-dots i').length === n + 1", arg=before)
    assert "Won by 30 runs, home" in _open(page, "Cottingham")
    assert errors == []


def test_xi_buttons_pick_the_division(browser, site_url):
    page, errors = _preview(browser, site_url)
    btns = page.locator(".lgx-xis button").all_inner_texts()
    assert btns == ["1st XI", "2nd XI"]                                   # only the XIs with a division next season
    page.locator(".lgx-xis button", has_text="2nd XI").click()
    page.wait_for_function("() => (document.querySelector('.lpv-div h3') || {}).textContent === 'Division Two'")
    assert page.get_attribute(".lgx-xis button.on", "aria-pressed") == "true"
    assert errors == []

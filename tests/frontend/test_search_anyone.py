"""Search finds anyone: Hessle players, every club in our divisions, league players, every page by its section, seasons."""
from conftest import open_site
from league_fixtures import serve_league


def _gs(page, q):
    page.evaluate("() => openGlobalSearch()")
    page.fill("#globalSearchInput", q)
    page.wait_for_timeout(200)


def test_pages_found_by_section(browser, site_url):
    page, errors = open_site(browser, site_url, width=1280)
    _gs(page, "bowling")
    t = page.inner_text("#globalSearchResults")
    assert "Stats › Bowling" in t
    assert errors == []


def test_season_opens_that_season(browser, site_url):
    page, errors = open_site(browser, site_url, width=1280)
    _gs(page, "2019")
    page.locator(".gs-result", has_text="2019 season").first.click()
    page.wait_for_timeout(300)
    assert page.evaluate("() => document.getElementById('page-season').classList.contains('active') && SS.y === '2019'")
    assert errors == []


def test_league_player_found_and_opens_their_card(browser, site_url):
    page, errors = open_site(browser, site_url, width=1280)
    serve_league(page)
    _gs(page, "P2000")
    page.wait_for_selector(".gs-result:has-text('P2000')", timeout=15000)   # league players are read from the files on first search
    row = page.locator(".gs-result", has_text="P2000").first
    assert "league player" in row.inner_text().lower() and "Cottingham" in row.inner_text()
    row.click()
    page.wait_for_selector("#lgc[open]", timeout=10000)
    assert "P2000" in page.inner_text("#lgc")
    assert errors == []


def test_club_never_played_opens_its_scouting_report(browser, site_url):
    page, errors = open_site(browser, site_url, width=1280)
    serve_league(page)
    _gs(page, "Brandesburton")
    row = page.locator(".gs-result", has_text="Brandesburton").first
    row.click()
    page.wait_for_selector("#op-league .sc-xi", timeout=15000)
    assert errors == []


def test_names_are_escaped(browser, site_url):
    page, errors = open_site(browser, site_url, width=1280)
    page.evaluate("() => { openGlobalSearch(); _globalSearchIndex.push({ type: 'Player', label: 'Zz<img src=x id=pwn>' }); renderGlobalSearchResults('zz'); }")
    assert page.locator("#pwn").count() == 0
    assert "Zz<img" in page.inner_text("#globalSearchResults")


def test_home_search_lists_league_players(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    serve_league(page)
    page.fill("#hbQ", "P2000")
    page.wait_for_selector("#hbAns .hb-find[data-go=lgplayer]", timeout=15000)
    assert "Cottingham" in page.inner_text("#hbAns")
    assert errors == []


def test_league_players_survive_the_index_being_rebuilt(browser, site_url):
    page, errors = open_site(browser, site_url, width=1280)
    serve_league(page)
    _gs(page, "P2000")
    page.wait_for_selector(".gs-result:has-text('P2000')", timeout=15000)
    page.evaluate("() => { _globalSearchIndex = null; openGlobalSearch(); }")      # the detail data arriving rebuilds the index
    page.fill("#globalSearchInput", "P2000"); page.wait_for_timeout(200)
    assert page.locator(".gs-result", has_text="P2000").count() >= 1


def test_league_card_from_search_leaves_league_alone(browser, site_url):
    page, errors = open_site(browser, site_url, width=1280)
    serve_league(page)
    page.evaluate("() => { _LGP.files = ['sentinel']; LG.y = '2025'; }")
    _gs(page, "P2000")
    page.locator(".gs-result", has_text="P2000").first.click()
    page.wait_for_selector("#lgc[open]", timeout=10000)
    assert "2026" in page.inner_text("#lgc .lgc-meta")                            # their latest season, labelled as such
    assert page.evaluate("() => [_LGP.files[0], LG.y]") == ["sentinel", "2025"]
    assert errors == []


def test_war_and_season_awards_still_found(browser, site_url):
    page, _ = open_site(browser, site_url, width=1280)
    _gs(page, "WAR")
    assert "WAR Leaderboard" in page.inner_text("#globalSearchResults")

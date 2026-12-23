"""Smaller findings from the site review: links that lead nowhere say so, player counts agree, numbers are explained,
and league live scores only refresh where they're shown."""
import json

from conftest import open_site


def _go(page, site_url, q):
    page.goto(site_url + "/index.html" + q)
    page.wait_for_function("() => typeof _navRestoring !== 'undefined' && !_navRestoring && CRICKET_DATA.matches.length", timeout=20000)
    page.wait_for_timeout(500)


def test_a_link_to_an_unknown_player_says_so(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    _go(page, site_url, "?player=Nobody%20%3Cb%3EHere")
    note = page.locator("#profile-content .pf2g-miss")
    assert "Nobody <b>Here" in note.inner_text()
    page.locator(".pf2g-card").first.click()
    assert page.locator(".pf2-hero").count() == 1
    page.evaluate("() => { document.getElementById('profileSelect').value = ''; pf2Render(); }")
    assert page.locator(".pf2g-miss").count() == 0                       # said once, not for ever
    name = page.evaluate("() => clubPlayers()[0]")
    _go(page, site_url, "?player=" + name.lower().replace(" ", "%20"))     # typed by hand, in small letters
    assert page.evaluate("() => document.getElementById('profileSelect').value") == name
    assert not errors


def test_a_year_with_no_games_offers_every_year(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    assert not page.locator("#noGames").is_visible()
    _go(page, site_url, "?page=batting&year=1999")
    assert "No games" in page.locator("#noGames").inner_text() and "1999" in page.locator("#noGames").inner_text()
    page.locator("#noGames button").click()
    page.wait_for_timeout(400)
    assert not page.locator("#noGames").is_visible()
    assert page.evaluate("() => new URL(location.href).searchParams.get('year')") is None
    assert page.locator("#page-batting .st-row").count() > 3
    assert not errors


def test_everyone_is_counted_the_same_and_opens(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    home = page.evaluate("() => [...document.querySelectorAll('.hb-nums>div')].find(d => /Players/.test(d.textContent)).querySelector('b').textContent")
    page.evaluate("() => { PF2G.scope = 'all'; showPage('profiles'); }")
    page.wait_for_timeout(600)
    names = page.evaluate("() => [...document.querySelectorAll('.pf2g-card')].map(b => b.dataset.p)")
    options = page.evaluate("() => [...document.getElementById('profileSelect').options].map(o => o.value).filter(Boolean)")
    assert int(home) == len(names) and sorted(names) == sorted(options)
    assert not errors


def test_numbers_say_what_they_are(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    assert "W–L–D" in page.locator(".hb-nums").inner_text()
    page.evaluate("() => { const C = _pf2Cache().all; sdOpenProfile(Object.keys(C).sort((a, b) => C[b].rated - C[a].rated)[0]); }")
    assert "out of 10" in page.locator(".pf2-rt").inner_text()
    page.evaluate("() => showPage('compare')"); page.wait_for_timeout(500)
    assert "measures led" not in page.locator("#page-compare").inner_text()
    page.evaluate("() => showPage('form')"); page.wait_for_timeout(500)
    assert "season average" in page.locator("#fx .fx-key").inner_text()
    assert not errors


def test_league_scores_only_refresh_where_they_show(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    calls = []

    def handle(route):
        if "not.like" not in route.request.url:
            calls.append(1)
        date = TODAY[0]
        g = {"key": "L|1", "date": date, "xi": "1st", "div": "Div", "status": "live", "h": "1", "a": "2", "teams": {"1": "A CC", "2": "B CC"}, "inn": []}
        route.fulfill(status=200, content_type="application/json", body=json.dumps([] if "not.like" in route.request.url else [{"data": g, "updated_at": date + "T12:00:00Z"}]))
    TODAY = [page.evaluate("() => _lgToday()")]
    page.route("**/rest/v1/live_scores**", handle)
    page.clock.run_for(3000); page.wait_for_timeout(300)                 # the one load a moment after opening
    assert len(calls) == 1
    calls.clear()
    page.clock.run_for(200000); page.wait_for_timeout(300)               # over three minutes on Home
    assert calls == []
    page.evaluate("() => showPage('watch')"); page.wait_for_timeout(300)  # opening Watch brings them up to date
    assert len(calls) == 1
    page.clock.run_for(130000); page.wait_for_timeout(300)               # and they keep refreshing there
    assert len(calls) >= 2
    assert not errors

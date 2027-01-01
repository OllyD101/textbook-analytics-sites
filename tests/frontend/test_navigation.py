"""Navigation: ten sections (pages that belong together share a row of section links), phone bar, old addresses."""
from conftest import open_site

SEC = "() => [...document.querySelectorAll('#mainNav .nav-btn')].map(b => b.textContent.trim())"
ACTIVE = "(p) => document.getElementById('page-' + p).classList.contains('active')"


def test_desktop_menu_is_eleven_sections_and_two_links(browser, site_url):
    page, errors = open_site(browser, site_url, width=1280)
    assert page.evaluate(SEC) == ["Home", "Matches", "League", "Opponents", "Players", "Stats", "Team", "Coaching", "Records", "Stat Query", "About", "Fantasy Cricket", "Cards"]
    assert page.locator("#mainNav .nav-dropdown").count() == 0
    assert errors == []


def test_section_links_move_between_its_pages(browser, site_url):
    page, errors = open_site(browser, site_url, width=1280)
    page.click("#mainNav [data-sec=stats]")
    assert page.evaluate(ACTIVE, "batting")
    strip = page.locator("#page-batting .sec-strip")
    assert strip.locator("button").all_inner_texts() == ["Batting", "Bowling", "Fielding"]
    assert strip.locator("[aria-current=page]").inner_text() == "Batting"
    strip.locator("button", has_text="Bowling").click()
    assert page.evaluate(ACTIVE, "bowling")
    assert page.evaluate("() => document.querySelector('#mainNav [data-sec=stats]').classList.contains('active')")
    assert errors == []


def test_section_remembers_your_last_page(browser, site_url):
    page, errors = open_site(browser, site_url, width=1280)
    page.click("#mainNav [data-sec=players]")
    assert page.evaluate(ACTIVE, "profiles")
    page.locator("#page-profiles .sec-strip button", has_text="Compare").click()
    page.click("#mainNav [data-sec=overview]")
    page.click("#mainNav [data-sec=players]")
    assert page.evaluate(ACTIVE, "compare")
    assert errors == []


def test_single_page_sections_have_no_strip(browser, site_url):
    page, _ = open_site(browser, site_url, width=1280)
    for p in ("overview", "league", "opponents", "statquery", "coaching", "methodology"):
        assert page.locator(f"#page-{p} .sec-strip").count() == 0, p


def test_every_old_address_still_opens_and_lights_its_section(browser, site_url):
    page, errors = open_site(browser, site_url, width=1280)
    want = {"matches": "matches", "season": "matches", "watch": "matches", "profiles": "players", "compare": "players", "form": "players",
            "network": "players", "numbers": "players", "claims": "players", "coaching": "coaching", "batting": "stats", "bowling": "stats", "fielding": "stats", "trends": "team",
            "chasing": "team", "weather": "team", "bestxi": "team", "squad": "team", "records": "records", "awards": "records", "streaks": "records",
            "league": "league", "opponents": "opponents", "statquery": "statquery", "methodology": "methodology"}
    for p, sec in want.items():
        page.goto(site_url + "/index.html?page=" + p)
        page.wait_for_function("typeof CRICKET_DATA !== 'undefined' && CRICKET_DATA && CRICKET_DATA.matches && CRICKET_DATA.matches.length > 0", timeout=30000)
        page.wait_for_timeout(300)
        assert page.evaluate(ACTIVE, p), p
        assert page.evaluate("(s) => document.querySelector('#mainNav [data-sec=' + s + ']').classList.contains('active')", sec), p
    assert errors == []


def test_phone_bar_players_and_live_matches(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    page.click("#tabbar [data-page=players]")
    assert page.evaluate(ACTIVE, "profiles")
    assert page.evaluate("() => document.querySelector('#tabbar [data-page=players]').getAttribute('aria-current')") == "page"
    page.locator("#page-profiles .sec-strip button", has_text="Form").click()
    assert page.evaluate("() => document.querySelector('#tabbar [data-page=players]').getAttribute('aria-current')") == "page"
    page.evaluate("() => { STREAMS.live = { live: true, id: 'abc', team: '1st', opponent: 'Cottingham' }; syncWatchLive(); }")
    m = page.locator("#tabbar [data-page=matches]")
    assert "live" in m.get_attribute("class") and "live" in m.get_attribute("aria-label").lower()
    m.click()
    assert page.evaluate(ACTIVE, "watch")                                  # while a game is streaming, Matches opens Watch
    assert errors == []


def test_phone_menu_lists_every_section(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    groups = page.evaluate("() => [...document.querySelectorAll('#mobileNavDrawer .mn-gh')].map(g => g.textContent.trim())")
    assert groups == ["Matches", "League", "Players", "Stats", "Team", "Coaching", "Records", "More"]
    page.evaluate("() => toggleMobileNav()")
    page.click("#mobileNavDrawer .mobile-nav-item:has-text('Trends')")
    assert page.evaluate(ACTIVE, "trends")
    assert errors == []


def test_focus_stays_on_the_section_links(browser, site_url):
    page, errors = open_site(browser, site_url, width=1280)
    page.click("#mainNav [data-sec=stats]")
    page.locator("#page-batting .sec-strip button", has_text="Fielding").focus()
    page.keyboard.press("Enter")
    assert page.evaluate("() => document.activeElement.closest('#page-fielding .sec-strip') !== null && document.activeElement.textContent === 'Fielding'")
    assert errors == []


def test_live_without_a_video_id_still_opens_watch_and_shows_on_laptop(browser, site_url):
    page, errors = open_site(browser, site_url, width=1280)
    page.evaluate("() => { STREAMS.live = { live: true }; syncWatchLive(); }")
    assert "live" in page.get_attribute("#mainNav [data-sec=matches]", "class")
    page.click("#mainNav [data-sec=matches]")
    assert page.evaluate(ACTIVE, "watch")
    assert errors == []


def test_laptop_menu_fits_from_tablet_up(browser, site_url):
    for w in (800, 1024, 1280, 1440):
        page, _ = open_site(browser, site_url, width=w, height=300)
        assert page.evaluate("() => { const n = document.getElementById('mainNav'); return n.scrollWidth <= n.clientWidth + 1; }"), w
        assert page.evaluate("() => document.querySelector('.hdr-ask').offsetWidth") >= 250, w
        page.context.close()

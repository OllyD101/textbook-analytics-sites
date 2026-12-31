"""Small polish after launch: no runs-conceded 'record' in Recently broken, headings in order,
bigger tap areas on player names in long lists, and the add-to-home-screen nudge only from the second visit."""
from conftest import open_site, ROOT

AXE = ROOT / "node_modules" / "axe-core" / "axe.min.js"


def test_recently_broken_has_no_runs_conceded(browser, site_url):
    page, errors = open_site(browser, site_url)
    page.evaluate("showPage('records')")
    page.wait_for_timeout(1500)
    page.evaluate("var s = document.getElementById('rb-splits'); if (s) s.style.display = 'block';")
    assert "Runs Conceded" not in page.locator("#recent-records-section").inner_text()
    assert not errors


def test_headings_in_order(browser, site_url):
    page, errors = open_site(browser, site_url)
    page.evaluate(AXE.read_text())
    bad = []
    for name in ["compare", "bestxi", "squad"]:
        page.evaluate(f"showPage('{name}')")
        page.wait_for_timeout(700)
        res = page.evaluate("axe.run(document.querySelector('.page.active'), {runOnly: ['heading-order']}).then(r => r.violations.length)")
        if res:
            bad.append(name)
    assert not bad
    assert not errors


def test_player_names_in_long_lists_are_big_enough_to_tap(browser, site_url):
    page, errors = open_site(browser, site_url, width=390, height=844)
    small = []
    for name in ["streaks", "network"]:
        page.evaluate(f"showPage('{name}')")
        page.wait_for_timeout(900)
        # the tap area of a link is its box plus any ::after hit area
        small += page.evaluate("""() => Array.from(document.querySelectorAll('.page.active a')).filter(function(a) {
            var r = a.getBoundingClientRect(); if (!r.width) return false;
            var after = getComputedStyle(a, '::after'), extra = 0;
            if (after.content !== 'none' && after.position === 'absolute') extra = -2 * (parseFloat(after.top) || 0);
            return r.height + extra < 40; }).map(function(a) { return a.textContent.trim(); }).slice(0, 3)""")
    assert not small, small
    assert not errors


def _phone_visit(browser, site_url, storage):
    page, errors = open_site(browser, site_url, width=390, height=844, storage=storage)
    page.clock.run_for(13000)
    page.wait_for_timeout(300)
    return page, errors


def test_home_screen_nudge_waits_for_a_second_visit(browser, site_url):
    page, errors = _phone_visit(browser, site_url, {})
    assert page.locator(".a2hs").count() == 0                     # first visit: no nudge
    assert page.evaluate("localStorage.getItem('hessle-visits')") == "1"
    page2, errors2 = _phone_visit(browser, site_url, {"hessle-visits": "1"})
    assert page2.locator(".a2hs").count() == 1                    # second visit: shown
    page2.clock.run_for(21000)
    page2.wait_for_timeout(300)
    assert page2.locator(".a2hs").count() == 0                    # and it gets out of the way by itself
    assert not errors and not errors2

"""Notification choices: the teams you follow look picked, the new kinds are there, the bell can be found from the
menu and the Watch page, and iPhone set-up comes first."""
from conftest import open_site


def _panel(page):
    page.evaluate("() => { try { localStorage.removeItem('hessle.alertPrefs'); } catch (e) {} openAlertSettings(); }")
    page.wait_for_selector("#alertModal.on .al-xi", timeout=5000)


def test_followed_teams_look_picked(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    _panel(page)
    look = "b => { const s = getComputedStyle(b); return [b.getAttribute('aria-pressed'), s.borderTopColor, s.backgroundColor]; }"
    on = page.locator(".al-xi", has_text="2nd XI").evaluate(look)
    assert on[0] == "true" and on[1] == "rgb(200, 32, 47)" and on[2] != "rgba(0, 0, 0, 0)"
    page.locator(".al-xi", has_text="2nd XI").click()
    page.wait_for_function("() => document.querySelector('.al-xi[data-xi=\"2nd\"]').getAttribute('aria-pressed') === 'false'")
    off = page.locator(".al-xi", has_text="2nd XI").evaluate(look)
    assert off[1] != "rgb(200, 32, 47)" and off[2] == "rgba(0, 0, 0, 0)"
    assert not errors


def test_match_day_and_club_news_are_choices_and_on_to_start(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    _panel(page)
    for k, name in (("gameday", "Match day"), ("news", "Club news")):
        box = page.locator(f".al-row input[data-k='{k}']")
        assert box.count() == 1 and box.is_checked()
        assert name in page.locator(".al-row", has=page.locator(f"input[data-k='{k}']")).inner_text()
    assert not errors


def test_menu_has_notifications(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    page.evaluate("() => toggleMobileNav()")
    btn = page.locator("#mobileNavDrawer .mn-alerts")
    assert btn.count() == 1 and "Notifications" in btn.inner_text()
    btn.click()
    page.wait_for_selector("#alertModal.on", timeout=5000)
    assert not errors


def test_watch_page_has_the_bell(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    page.evaluate("() => showPage('watch')")
    bell = page.locator("#page-watch .lr-alerts")
    assert bell.count() == 1 and bell.is_visible() and bell.locator("svg").count() == 1
    page.evaluate("() => updateAlertButton()")
    page.wait_for_timeout(300)
    assert bell.inner_text().strip() == "Alert me" and bell.locator("svg").count() == 1
    bell.click()
    page.wait_for_selector("#alertModal.on", timeout=5000)
    assert not errors


def test_iphone_steps_come_before_the_choices(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    page.evaluate("() => { _isIOS = () => true; _isInstalled = () => false; }")
    _panel(page)
    first = page.locator("#alBody > *").first
    assert "al-ios" in (first.get_attribute("class") or "")
    assert first.locator("li").count() == 3 and "Add to Home Screen" in first.inner_text()
    assert page.locator("#alOn").count() == 0
    assert not errors

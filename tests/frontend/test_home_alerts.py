"""The home page keeps a way to turn on notifications and open the fixtures calendar, out of season too."""
from conftest import open_site


def test_home_has_alert_and_calendar_buttons(browser, site_url):
    page, errors = open_site(browser, site_url)
    page.evaluate("() => showPage('overview')")
    bell, cal = page.locator("#hub .lr-alerts"), page.locator("#hub .lr-cal")
    assert bell.count() == 1 and bell.is_visible() and cal.count() == 1 and cal.is_visible()
    assert "Alert me" in bell.inner_text()
    bell.click()
    page.wait_for_selector("#alertModal.on", timeout=5000)
    assert "Notifications" in page.inner_text("#alertModal")
    assert not errors

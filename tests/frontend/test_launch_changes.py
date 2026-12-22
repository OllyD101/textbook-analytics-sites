"""Launch changes: the Data Quality page is gone, and Cards gives one free pack that can be opened any number of times."""
from conftest import open_site


def test_data_quality_page_is_gone(browser, site_url):
    page, errors = open_site(browser, site_url, width=1280)
    assert page.locator("#page-dataquality").count() == 0
    assert page.locator("text=Data Quality").count() == 0           # not in the nav, the phone menu or anywhere else
    assert page.evaluate("typeof renderDataQuality") == "undefined"
    page.fill("#hbQ", "data quality")
    page.wait_for_timeout(300)
    assert "Data Quality" not in page.locator("body").inner_text()  # and not offered by search
    assert not errors


def test_old_data_quality_link_lands_on_home(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    page.goto(site_url + "/index.html?page=dataquality")
    page.wait_for_timeout(1200)
    assert page.evaluate("document.querySelector('.page.active').id") == "page-overview"
    assert not errors


def _cards(browser, site_url):
    page, errors = open_site(browser, site_url, width=390, height=844, init="window.CARDS_OFFLINE = true")   # play on this device: no sign-in
    page.goto(site_url + "/cards.html")
    page.wait_for_timeout(1500)
    page.evaluate("ST.starter = true; save(); setView('pack')")   # starter pack already opened
    page.wait_for_timeout(300)
    return page, errors


def test_free_pack_opens_any_number_of_times(browser, site_url):
    page, errors = _cards(browser, site_url)
    page.evaluate("ST.packs = 0; save(); setView('pack')")        # even someone with no weekly packs left
    page.wait_for_timeout(300)
    body = page.locator("#view, body").first.inner_text()
    assert "NO FREE PACKS LEFT" not in body.upper()
    opened = page.evaluate("ST.opened || 0")
    for _ in range(25):                                            # more than the old weekly 20
        page.evaluate("openPack('weekly', null, true)")
        page.wait_for_timeout(150)
        page.evaluate("closeReveal('pack')")
    assert page.evaluate("ST.opened") == opened + 25
    assert "YOUR PACK IS READY" in page.locator("body").inner_text().upper()
    assert not errors


def test_cards_copy_has_no_weekly_allowance(browser, site_url):
    page, errors = _cards(browser, site_url)
    text = page.locator("body").inner_text()
    assert "every Monday" not in text and "PACKS WAITING" not in text.upper()
    assert "Open all" not in text
    tab = page.locator("#tabs").inner_text()
    assert "Open packs" in tab and not any(ch.isdigit() for ch in tab.split("Collection")[0])
    assert not errors

"""Profiles opens on a searchable grid of players; tapping one opens their profile."""
from conftest import open_site


def test_grid_search_and_open(browser, site_url):
    page, errors = open_site(browser, site_url, width=375, height=812)
    page.evaluate("showPage('profiles')")
    page.wait_for_selector(".pf2g-card")
    total = page.locator(".pf2g-card").count()
    assert total >= 6
    page.click("[data-sc=all]")
    assert page.locator(".pf2g-card").count() > total
    name = page.locator(".pf2g-card .pf2g-name").first.inner_text()
    page.fill(".pf2g-q", name.split()[-1])
    assert page.locator(".pf2g-card", has_text=name).count() >= 1
    page.fill(".pf2g-q", "zzzznotaplayer")
    assert page.locator(".pf2g-none").count() == 1
    page.fill(".pf2g-q", name)
    page.locator(".pf2g-card", has_text=name).first.click()
    page.wait_for_selector(".pf2-hero")
    assert page.locator(".pf2-hero h2").inner_text() == name
    assert not errors

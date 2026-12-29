"""One way to pick a year and an XI, on every page that takes them, and the choice goes with you."""
import pytest
from conftest import open_site

PAGES = ["batting", "bowling", "fielding", "season", "league", "matches", "records", "profiles", "opponents", "form", "trends", "chasing"]


@pytest.fixture()
def page(browser, site_url):
    pg, errors = open_site(browser, site_url, 390, 844, touch=True)
    yield pg
    assert not errors


def label(page):
    return page.evaluate("() => [...document.querySelectorAll('.page.active .yx-y')].filter(e => e.getClientRects().length).map(e => e.innerText.trim())")


def pick(page, year):
    page.locator(".page.active .yx-y:visible").click()
    page.click(f'#sheet [data-v="{year}"]')


def test_every_page_has_the_one_picker(page):
    for p in PAGES:
        page.evaluate("p => showPage(p)", p)
        assert len(label(page)) == 1, p


@pytest.mark.parametrize("start", ["batting", "season", "league", "matches"])
def test_the_year_goes_with_you(page, start):
    page.evaluate("p => showPage(p)", start)
    pick(page, "2024")
    for p in PAGES:
        page.evaluate("p => showPage(p)", p)
        assert label(page) == ["2024"], p


def test_the_xi_goes_with_you(page):
    page.evaluate("() => showPage('season')")
    page.click("#ss .yx-xi button:has-text('2nd')")
    for p in ("batting", "league", "matches"):
        page.evaluate("p => showPage(p)", p)
        assert page.inner_text(".page.active .yx-xi .on") == "2nd", p


def test_a_season_not_played_yet_stays_in_the_league(page):
    page.evaluate("() => { showPage('league'); lgSetY('2027'); }")
    page.evaluate("() => showPage('batting')")
    assert label(page) == ["All years"]


def test_more_than_one_year(page):
    page.evaluate("() => showPage('batting')")
    page.click("#st-bat .yx-y")
    page.click("#sheet .sh-link")
    page.click('#sheet [data-v="2023"]')
    page.click('#sheet [data-v="2025"]')
    page.click('#sheet [data-k="t"][data-v="1st"]')
    page.click("#sheet .sh-go")
    assert label(page) == ["2023, 2025"] and page.evaluate("() => [...selTeams]") == ["1st"]


def test_home_shows_it_only_while_its_on(page):
    assert label(page) == [] and page.locator(".filters").is_hidden()
    page.evaluate("() => { setFilters(['2024'], []); }")
    assert page.locator("#page-overview .yx-y").is_visible()
    pick(page, "")
    assert page.locator(".filters").is_hidden()


def test_still_there_after_old_pages_are_forgotten(page):
    for p in PAGES + ["statquery", "weather", "network", "records", "matches"]:
        page.evaluate("p => showPage(p)", p)
    assert label(page) == ["All years"]


def test_the_sheet_shuts(page):
    page.evaluate("() => showPage('batting')")
    for shut in (lambda: page.keyboard.press("Escape"), lambda: page.click("#sheet .sh-x"), lambda: page.mouse.click(195, 40)):
        page.click("#st-bat .yx-y")
        shut()
        assert page.locator("#sheet").count() == 0

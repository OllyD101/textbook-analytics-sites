"""The page sent to phones is compressed, and Home doesn't download the scorecard file it never uses."""
from conftest import DOCS, open_site

SRC = DOCS.parent / "frontend" / "src"


def test_the_built_page_is_smaller_than_its_source():
    source = sum(p.stat().st_size for p in SRC.iterdir())
    assert (DOCS / "index.html").stat().st_size < source * .87


def test_home_leaves_the_scorecard_file_until_a_page_needs_it(browser, site_url):
    page, errors = open_site(browser, site_url)
    asked = []
    page.on("request", lambda r: asked.append(r.url) if "data-detail" in r.url else None)
    page.clock.run_for(20000); page.wait_for_timeout(500)
    assert not asked and not page.evaluate("() => DETAIL_READY")
    page.evaluate("() => showPage('records')")
    page.wait_for_function("() => DETAIL_READY && CRICKET_DATA.partnerships.length", timeout=20000)
    assert len(asked) == 1 and not errors

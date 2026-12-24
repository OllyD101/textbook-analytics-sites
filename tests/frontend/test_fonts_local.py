"""The site's own font files load, and Chart.js comes from the site (the test browser blocks every other host)."""
from conftest import open_site


def test_site_fonts_and_charts_load_from_the_site(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    page.evaluate("() => loadCharts()"); page.wait_for_function("() => typeof Chart !== 'undefined'")   # not fetched until it's wanted
    got = page.evaluate("""async () => { await document.fonts.ready;
        const want = ["700 16px 'Barlow Condensed'", "400 16px Inter", "800 16px Inter"];
        await Promise.all(want.map(f => document.fonts.load(f)));
        const loaded = [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/["']/g, ''));
        return { fonts: ['Barlow Condensed', 'Inter'].map(n => loaded.includes(n)), chart: typeof Chart }; }""")
    assert got == {"fonts": [True, True], "chart": "function"}
    assert not errors

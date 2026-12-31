"""The site's own font files load (the test browser blocks every other host)."""
from conftest import open_site


def test_site_fonts_load_from_the_site(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    got = page.evaluate("""async () => { await document.fonts.ready;
        const want = ["700 16px 'Barlow Condensed'", "400 16px Inter", "800 16px Inter"];
        await Promise.all(want.map(f => document.fonts.load(f)));
        const loaded = [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/["']/g, ''));
        return { fonts: ['Barlow Condensed', 'Inter'].map(n => loaded.includes(n)) }; }""")
    assert got == {"fonts": [True, True]}
    assert not errors

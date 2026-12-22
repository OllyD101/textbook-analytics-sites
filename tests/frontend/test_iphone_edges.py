"""iPhone screen edges: viewport-fit=cover turns the safe-area spacing on (without it iOS reports every inset as 0).
A browser can't fake a notch, so this checks the tag, and that nothing moves where there's no notch."""
from conftest import DOCS, open_site


def test_safe_areas_are_switched_on():
    head = (DOCS / "index.html").read_text().split("</head>")[0]
    assert 'viewport-fit=cover' in head


def test_no_notch_means_no_change(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    got = page.evaluate("""() => { const b = getComputedStyle(document.body), t = getComputedStyle(document.getElementById('tabbar'));
        return [b.paddingLeft, b.paddingRight, t.left, t.right]; }""")
    assert got == ["0px", "0px", "14px", "14px"]
    assert not errors

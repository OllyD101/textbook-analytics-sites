"""Cards: with unlimited free packs, points come from NEW cards (a finite pool) instead of duplicates.
Visitor counts: Fantasy and Cards are counted too, and only the real site address counts."""
import re
from conftest import open_site, ROOT

DOCS = ROOT / "docs"


def _cards(browser, site_url):
    page, errors = open_site(browser, site_url, width=390, height=844, init="window.CARDS_OFFLINE = true")   # play on this device: no sign-in
    page.goto(site_url + "/cards.html")
    page.wait_for_timeout(1500)
    page.evaluate("ST.starter = true; ST.pts = 0; ST.have = {}; save(); setView('pack')")
    return page, errors


def test_new_cards_earn_points_duplicates_do_not(browser, site_url):
    page, errors = _cards(browser, site_url)
    r = page.evaluate("""() => { var c = CARDS.filter(function(x) { return x.r === 'rare'; })[0];
        var first = addToCollection([c])[0], again = addToCollection([c])[0];
        return { first: first.pts, again: again.pts, total: ST.pts, rare: DUPE_PTS.rare }; }""")
    assert r["first"] == r["rare"] and r["again"] == 0 and r["total"] == r["rare"]
    assert not errors


def test_points_wording_matches(browser, site_url):
    page, errors = _cards(browser, site_url)
    html = (DOCS / "cards.html").read_text()
    assert "duplicates earn points" not in html and "duplicates gave you" not in html
    assert "A duplicate turns into points" not in html
    assert not errors


def test_fantasy_and_cards_are_counted():
    for page in ["fantasy.html", "cards.html"]:
        html = (DOCS / page).read_text()
        assert "textbookanalytics.goatcounter.com/count" in html, page


def test_only_the_real_site_counts():
    for f in [ROOT / "frontend/src/250-visitor-counts.js", DOCS / "fantasy.html", DOCS / "cards.html"]:
        src = f.read_text()
        assert re.search(r"textbookanalytics\\.co\\.uk", src), f"{f.name} should only count on textbookanalytics.co.uk"

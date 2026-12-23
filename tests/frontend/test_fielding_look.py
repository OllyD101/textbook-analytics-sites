"""Fielding in the newer look, and two typefaces across the site."""
import re

from conftest import DOCS, open_site


def _fielding(page, year=None):
    if year:
        page.evaluate("y => setFilters([y], [])", year)
    page.evaluate("() => showPage('fielding')")
    page.wait_for_function("() => DETAIL_READY && _pageDeferredPending === 0", timeout=20000); page.wait_for_timeout(400)


def test_keepers_pairs_and_caught_and_bowled(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    _fielding(page)
    t = page.inner_text("#st-field")
    keep = page.evaluate("() => { const o = {}; CRICKET_DATA.keeping.forEach(r => { if (r.Keeper && !NOT_PLAYERS.has(r.Keeper)) o[r.Keeper] = (o[r.Keeper] || 0) + 1; }); return Object.entries(o).sort((a, b) => b[1] - a[1])[0]; }")
    card = page.locator("#st-field .st-card", has_text="Wicketkeepers").inner_text()
    assert keep[0] in card and str(keep[1]) in card
    pairs = page.locator("#st-field .st-card", has_text="Bowler and catcher").locator(".st-nm b").all_inner_texts()
    assert len(pairs) == 5 and all(re.match(r"c .+ b .+", p) for p in pairs)
    assert all(re.match(r"c (.+) b (.+)", p).group(1) != re.match(r"c (.+) b (.+)", p).group(2) for p in pairs)
    assert "Caught and bowled" in t and "The whole club" in t
    page.locator("#page-fielding .tr-more summary").click(); page.wait_for_timeout(300)
    assert page.locator("#tblBowlField tbody tr", has_text="Caught and bowled").count() >= 1
    assert page.locator("#fielding-kpis").count() == 0
    assert not errors


def test_one_season_too(browser, site_url):
    page, errors = open_site(browser, site_url, width=360)
    _fielding(page, "2026")
    assert page.locator("#st-field .st-card", has_text="Wicketkeepers").count() == 1
    assert page.evaluate("() => document.documentElement.scrollWidth") <= 360
    assert not errors


def test_two_typefaces():
    for f in ("index.html", "fantasy.html", "fantasy-demo.html", "fonts/fonts.css"):
        assert not re.search("Fraunces|Bebas", (DOCS / f).read_text(encoding="utf-8")), f
    assert not [p.name for p in (DOCS / "fonts").iterdir() if re.search("fraunces|bebas", p.name)]

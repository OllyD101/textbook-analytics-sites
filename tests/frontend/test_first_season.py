"""How far back the records go is worked out from the data in one place, never typed in (it said 2006 and 2011)."""
import json

from conftest import DOCS, open_site


def test_every_page_gives_the_same_first_season(browser, site_url):
    page, errors = open_site(browser, site_url)
    first = page.evaluate("() => CRICKET_DATA.matches.reduce((a, m) => m.Date < a ? m.Date : a, '9999').slice(0, 4)")
    assert page.evaluate("() => firstSeason()") == first
    for p in ("opponents", "weather", "network", "overview", "statquery"):
        page.evaluate("p => showPage(p)", p)
        page.wait_for_timeout(500)
        intro = page.evaluate("() => [...document.querySelectorAll('.page.active .pg-head p, .page.active .sqx-eye, .page.active .hb-card, .page.active .hb-tile')].map(e => e.innerText).join(' ')")
        for y in __import__("re").findall(r"[Ss]ince (\d{4})", intro):
            assert y == first, (p, y, intro[:200])
    for sel in ("#wx-from", "#nw-from"):
        page.evaluate("() => showPage('weather')") if sel == "#wx-from" else page.evaluate("() => showPage('network')")
        page.wait_for_timeout(400)
        assert page.evaluate("s => document.querySelector(s + ' option[value=all]').textContent", sel) == "All seasons"
    assert not errors


def test_descriptions_name_no_year(browser, site_url):
    head = (DOCS / "index.html").read_text().split("</head>")[0]
    assert "since 20" not in head.lower()
    assert "since 20" not in json.loads((DOCS / "dashboard.webmanifest").read_text())["description"].lower()
    cards = (DOCS / "cards.html").read_text()
    assert "since 2011" not in cards

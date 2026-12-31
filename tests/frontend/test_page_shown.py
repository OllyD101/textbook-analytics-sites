"""One 'page shown' event: showPage does the switching, then tells everything that registered with onPageShown."""
import re
from pathlib import Path

import pytest
from conftest import CHART_JS, DOCS, open_site

SRC = Path(__file__).resolve().parents[2] / "frontend" / "src"


def test_nothing_wraps_the_page_switcher():
    code = "\n".join(p.read_text(encoding="utf-8") for p in sorted(SRC.glob("*.js")))
    assert not re.findall(r"\bshowPage\s*=[^=]", code), "use onPageShown(fn) instead of replacing showPage"
    assert not re.findall(r"\bshowTab\s*=[^=]", code), "use onTabShown(fn) instead of replacing showTab"
    assert not re.findall(r"\bsyncTabbar\s*=[^=]", code)
    assert len(re.findall(r"function showPage\(", code)) == 1


def test_every_source_file_has_its_own_number():
    nums = [p.name[:3] for p in SRC.iterdir()]
    assert len(nums) == len(set(nums)), "files are joined in name order: two with one number are easy to misorder"


def test_listeners_hear_each_page_once_after_it_is_on_screen(browser, site_url):
    page, errors = open_site(browser, site_url)
    got = page.evaluate("""() => { const seen = []; onPageShown(n => seen.push([n, document.querySelector('.page.active').id]));
      showPage('records'); showPage('batting'); showPage('no-such-page'); return seen; }""")
    assert got == [["records", "page-records"], ["batting", "page-batting"], ["overview", "page-overview"]]
    assert not errors


def test_one_broken_listener_does_not_stop_the_rest(browser, site_url):
    page, _ = open_site(browser, site_url, width=390)
    got = page.evaluate("""() => { const seen = []; onPageShown(() => { throw new Error('broken'); }); onPageShown(n => seen.push(n));
      showPage('matches'); return [seen, document.querySelector('#tabbar button.active').dataset.page]; }""")
    assert got == [["matches"], "matches"]


@pytest.mark.parametrize("old,tab", [("seasonawards", "season"), ("warleaderboard", "war")])
def test_old_addresses_still_open_the_right_awards_tab(browser, site_url, old, tab):
    page, errors = open_site(browser, site_url)
    heard = page.evaluate("(o) => { const s = []; onPageShown(n => s.push(n)); showPage(o); return s; }", old)
    assert heard == ["awards"], "listeners hear the page that's on show, not the old name"
    assert page.evaluate("() => document.querySelector('#page-awards .sub-page.active').id") == f"awards-{tab}"
    assert page.evaluate("() => document.querySelector('.filters').style.display") != "none", "these tabs follow the shared picker"
    page.evaluate("() => showPage('trends')" if page.locator("#page-trends").count() else "() => showPage('overview')")
    assert not errors


def test_leaving_a_match_clears_its_address(browser, site_url):
    page, errors = open_site(browser, site_url)
    page.wait_for_function("() => !_navRestoring", timeout=20000)
    page.evaluate("() => { const m = CRICKET_DATA.matches[CRICKET_DATA.matches.length - 1]; openMatchCentre(m.Date, m.Team, m.Opponent); }")
    page.wait_for_timeout(700)
    assert "d=" in page.url and "page=match" in page.url
    page.evaluate("() => showPage('records')"); page.wait_for_timeout(700)
    assert "page=records" in page.url and not re.search(r"[?&](d|t|o|tab)=", page.url)
    assert not errors


def test_scorecard_detail_waits_for_a_page_that_needs_it(browser, site_url):
    page, errors = open_site(browser, site_url)
    page.evaluate("() => showPage('records')")
    page.wait_for_function("() => DETAIL_READY", timeout=5000)
    assert not errors


def test_visits_are_counted_once_a_page_on_the_real_address(browser):
    """Counting is off everywhere but the real address, so this serves the local files as if they were the real site."""
    base = "https://textbookanalytics.co.uk/"
    ctx = browser.new_context(viewport={"width": 1280, "height": 900}, service_workers="block")

    def route(r):
        u = r.request.url.split("?")[0].split("#")[0]
        if u.startswith(base):
            f = DOCS / (u[len(base):] or "index.html")
            return r.fulfill(path=str(f)) if f.is_file() else r.fulfill(status=404, body="")
        if "gc.zgo.at" in u:
            return r.fulfill(content_type="application/javascript", body="window.__n = []; window.goatcounter.count = x => window.__n.push(x.path);")
        if "chart" in u.lower():
            return r.fulfill(path=str(CHART_JS), content_type="application/javascript")
        return r.abort()
    ctx.route("**/*", route)
    page = ctx.new_page(); page.goto(base)
    page.wait_for_function("() => window.__n && CRICKET_DATA && !_navRestoring", timeout=30000)
    got = page.evaluate("() => { __n.length = 0; showPage('records'); showPage('awards'); showTab('awards', 'war', null); return __n; }")
    assert got == ["/records", "/awards", "/awards/war"]

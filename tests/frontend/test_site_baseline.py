"""Baseline for the dashboard front end: open every page and record what it shows.

This is the safety net for refactoring docs/index.html. Each page's visible text is reduced to a short
summary and compared with tests/frontend/baseline_pages.json, so if a change alters what any page
says, the test names the page. It also fails on any JavaScript error.

  pytest tests/frontend                       compare with the saved baseline
  UPDATE_BASELINE=1 pytest tests/frontend     deliberately accept new output (e.g. after a data update)
Screenshots (mobile and desktop) are written to tests/frontend/_shots/ for a quick look; they aren't compared.
"""
import hashlib
import json
import os
import pathlib
import re

import pytest

from conftest import open_site

HERE = pathlib.Path(__file__).resolve().parent
BASELINE = HERE / "baseline_pages.json"
SHOTS = HERE / "_shots"

PAGES = ["overview", "matches", "watch", "league", "season", "opponents", "profiles", "compare", "form",
         "bestxi", "squad", "batting", "bowling", "fielding", "records", "awards", "streaks", "trends",
         "chasing", "network", "numbers", "claims", "coaching", "weather", "statquery", "methodology"]


# A page is finished when the scorecard detail is in (it loads after the first page other than the overview, then re-renders the
# page on screen), its deferred hidden-tab renders have run, the weather page has its data, and then nothing on the page changes
# for QUIET ms (table polish, row links and similar run on short timers after each change). No fixed sleep: a busy machine waits longer.
READY = """(name) => (name === 'overview' || DETAIL_READY) && _pageDeferredPending === 0 && !(name === 'weather' && (!WX.data || WX.loading))"""
QUIET = """(ms) => new Promise((done) => {
    let t; const stop = () => { obs.disconnect(); clearTimeout(cap); done(); };
    const obs = new MutationObserver(() => { clearTimeout(t); t = setTimeout(stop, ms); });
    obs.observe(document.body, {childList: true, subtree: true, characterData: true});
    t = setTimeout(stop, ms); const cap = setTimeout(stop, 15000);
})"""


def settle(page, name, quiet_ms=300):
    for _ in range(5):
        page.wait_for_function(READY, arg=name, timeout=30000)
        page.evaluate(QUIET, quiet_ms)
        if page.evaluate(READY, name):
            return


def summary(page, name):
    page.evaluate(f"showPage('{name}')")
    settle(page, name)
    info = page.evaluate("""(name) => {
        const el = document.getElementById('page-' + name);
        if (!el) return null;
        return { text: el.innerText, elements: el.querySelectorAll('*').length, canvases: el.querySelectorAll('canvas').length,
                 buttons: el.querySelectorAll('button').length, active: el.classList.contains('active') };
    }""", name)
    if info is None:
        return None
    text = re.sub(r"\s+", " ", info["text"]).strip()
    return {"sha1": hashlib.sha1(text.encode()).hexdigest()[:12], "chars": len(text), "elements": info["elements"],
            "canvases": info["canvases"], "buttons": info["buttons"], "active": info["active"]}


def collect(browser, url):
    page, errors = open_site(browser, url)
    out = {name: summary(page, name) for name in PAGES}
    page.context.close()
    return out, errors


def test_deferred_renders_are_counted(browser, site_url):
    """A page's hidden-tab charts render on timers after it appears: the page counts them, so the baseline can wait for them."""
    page, errors = open_site(browser, site_url)
    assert page.evaluate("() => { showPage('awards'); return _pageDeferredPending; }") > 0
    page.wait_for_function("() => _pageDeferredPending === 0", timeout=10000)
    page.context.close()
    assert not errors


def test_pages_match_baseline(browser, site_url):
    got, errors = collect(browser, site_url)
    assert not errors, "JavaScript errors while loading and visiting pages:\n" + "\n".join(errors[:10])
    if os.environ.get("UPDATE_BASELINE"):
        BASELINE.write_text(json.dumps(got, indent=1, sort_keys=True) + "\n")
        pytest.skip("baseline rewritten")
    want = json.loads(BASELINE.read_text())
    changed = [n for n in PAGES if got.get(n) != want.get(n)]
    assert not changed, "Pages that now look different: " + ", ".join(changed)


def test_screenshots(browser, site_url):
    """Not a comparison: leaves a desktop and mobile picture of the main pages in _shots/ for a human to look at."""
    SHOTS.mkdir(exist_ok=True)
    for label, (w, h) in {"desktop": (1280, 900), "mobile": (390, 844)}.items():
        page, errors = open_site(browser, site_url, w, h)
        for name in ["overview", "matches", "batting", "records", "compare", "form", "profiles"]:
            page.evaluate(f"showPage('{name}')")
            page.wait_for_timeout(500)
            page.screenshot(path=str(SHOTS / f"{label}-{name}.png"))
        page.context.close()
        assert not errors, errors[:5]

"""Shared set-up for the front-end tests: serve docs/ locally and open it in headless Chromium.

The clock is frozen and every outside request is blocked (Chart.js is served from node_modules), so
the same code always produces the same page. Run `npm install` once first, for Chart.js.
"""
import functools
import http.server
import pathlib
import threading

import pytest
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
DOCS = ROOT / "docs"
CHART_JS = ROOT / "node_modules" / "chart.js" / "dist" / "chart.umd.js"
FROZEN_NOW = "2026-12-09T12:00:00"


class _Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


@pytest.fixture(scope="session")
def site_url():
    handler = functools.partial(_Quiet, directory=str(DOCS))
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{srv.server_address[1]}"
    srv.shutdown()


@pytest.fixture(scope="session")
def browser():
    with sync_playwright() as p:
        b = p.chromium.launch()
        yield b
        b.close()


def open_site(browser, url, width=1280, height=900, now=None, storage=None, reduced_motion=False, fantasy_gw=None):
    """Returns (page, errors). errors collects uncaught exceptions and console errors from our own code.

    now: ISO time for the frozen clock (default FROZEN_NOW). storage: dict put in localStorage before the page loads,
    or "blocked" to make every localStorage call throw. reduced_motion: ask for prefers-reduced-motion: reduce.
    fantasy_gw: dict served as fantasy-gw.json; with None that file answers 404."""
    import json
    assert CHART_JS.exists(), "Run `npm install` first (Chart.js is needed so the page works offline)."
    ctx = browser.new_context(viewport={"width": width, "height": height}, service_workers="block",
                              reduced_motion="reduce" if reduced_motion else "no-preference")
    if storage == "blocked":
        ctx.add_init_script("Object.defineProperty(window, 'localStorage', { get: function() { throw new Error('storage blocked'); } });")
    elif storage:
        ctx.add_init_script("(function(s){ for (var k in s) localStorage.setItem(k, s[k]); })(" + json.dumps(storage) + ");")
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
    page.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)

    def route(r):
        u = r.request.url
        if u.split("?")[0].endswith("/fantasy-gw.json"):
            if fantasy_gw is None:
                return r.fulfill(status=404, body="")
            return r.fulfill(body=json.dumps(fantasy_gw), content_type="application/json")
        if u.startswith(url):
            return r.continue_()
        if "Chart.js" in u or "chart.js" in u.lower():
            return r.fulfill(path=str(CHART_JS), content_type="application/javascript")
        return r.abort()

    page.route("**/*", route)
    page.clock.install(time=now or FROZEN_NOW)
    page.goto(url + "/index.html")
    page.wait_for_function("typeof CRICKET_DATA !== 'undefined' && CRICKET_DATA && CRICKET_DATA.matches && CRICKET_DATA.matches.length > 0", timeout=30000)
    page.wait_for_timeout(500)
    return page, errors

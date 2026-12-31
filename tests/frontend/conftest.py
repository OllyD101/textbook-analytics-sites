"""Shared set-up for the front-end tests: serve docs/ locally and open it in headless Chromium.

The clock is frozen, every outside request is blocked (Chart.js is served from node_modules), and the data files
(docs/*.json, docs/league/*.json) come from a frozen snapshot, frozen-data.tar.xz: so the same code always produces
the same page, and a results update doesn't break open pull requests. freeze_data.py takes a new snapshot.
Run `npm install` once first, for Chart.js.
"""
import atexit
import functools
import http.server
import io
import lzma
import os
import pathlib
import shutil
import tarfile
import tempfile
import threading

import pytest
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
DOCS = ROOT / "docs"
CHART_JS = ROOT / "node_modules" / "chart.js" / "dist" / "chart.umd.js"
FROZEN_NOW = "2026-12-09T12:00:00"


def _unfreeze():
    """The frozen data, unpacked once per test run into a temporary folder."""
    out = pathlib.Path(tempfile.mkdtemp(prefix="hessle-frozen-"))
    atexit.register(shutil.rmtree, out, True)
    raw = lzma.decompress((pathlib.Path(__file__).with_name("frozen-data.tar.xz")).read_bytes())
    with tarfile.open(fileobj=io.BytesIO(raw)) as tar:
        tar.extractall(out, filter="data")
    return out


FROZEN = _unfreeze()


def data_file(rel):
    """A data file as the tests see it: the frozen copy if there is one, else the live docs/ file."""
    p = FROZEN / rel
    return p if p.exists() else DOCS / rel


class _Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def translate_path(self, path):
        real = super().translate_path(path)
        rel = os.path.relpath(real, str(DOCS))
        frozen = FROZEN / rel
        return str(frozen) if not rel.startswith("..") and frozen.is_file() else real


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


@pytest.fixture(autouse=True)
def _close_contexts(browser):
    """Tests open contexts with open_site and often don't close them: close each test's afterwards, so dozens of open pages
    don't pile up over the run and slow the later tests (the page baseline among them)."""
    before = set(browser.contexts)
    try:
        yield
    finally:
        for ctx in browser.contexts:
            if ctx not in before:
                ctx.close()


def open_site(browser, url, width=1280, height=900, storage=None, touch=False, init=None, data=None):
    """Returns (page, errors). errors collects uncaught exceptions and console errors from our own code."""
    # storage: a dict put in localStorage before the page loads (a returning visitor, saved settings)
    assert CHART_JS.exists(), "Run `npm install` first (Chart.js is needed so the page works offline)."
    # touch: a touch screen (pointer: coarse); init: a script run before the page's own (e.g. pretend it's the home-screen app)
    # data: changes each data file on its way to the page, data(path, what's in it) -> the new contents
    ctx = browser.new_context(viewport={"width": width, "height": height}, service_workers="block", has_touch=touch, is_mobile=touch)
    if init:
        ctx.add_init_script(init)
    if storage:
        import json
        ctx.add_init_script("(function(s){ for (var k in s) localStorage.setItem(k, s[k]); })(" + json.dumps(storage) + ");")
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
    page.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)

    def route(r):
        u = r.request.url
        if u.startswith(url):
            rel = u[len(url):].split("?")[0].lstrip("/")
            if data and rel.endswith(".json") and data_file(rel).exists():
                import json
                return r.fulfill(body=json.dumps(data(rel, json.loads(data_file(rel).read_text(encoding="utf-8")))), content_type="application/json")
            return r.continue_()
        if "Chart.js" in u or "chart.js" in u.lower():
            return r.fulfill(path=str(CHART_JS), content_type="application/javascript")
        return r.abort()

    page.route("**/*", route)
    page.clock.install(time=FROZEN_NOW)
    page.goto(url + "/index.html")
    page.wait_for_function("() => typeof MORE !== 'undefined' && MORE.ready", timeout=30000)   # the second part of the code (docs/app.js)
    page.wait_for_function("typeof CRICKET_DATA !== 'undefined' && CRICKET_DATA && CRICKET_DATA.matches && CRICKET_DATA.matches.length > 0", timeout=30000)
    page.wait_for_timeout(500)
    return page, errors

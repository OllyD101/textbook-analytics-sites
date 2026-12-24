"""index.html has what Home needs and docs/app.js the rest (frontend/src/098-two-parts.js): Home doesn't wait for it, and nothing tapped early is lost."""
import re

from conftest import open_site

HOME = "() => typeof CRICKET_DATA !== 'undefined' && !!CRICKET_DATA && document.getElementById('page-overview').innerText.length > 300"


def _held(browser, site_url, path="", width=390):
    """The site with app.js held back; returns the page, its errors and a function that lets app.js through"""
    ctx = browser.new_context(viewport={"width": width, "height": 844}, service_workers="block"); p = ctx.new_page(); errors, held = [], []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("console", lambda m: errors.append(m.text) if m.type in ("error", "warning") and "Failed to load" not in m.text else None)
    p.route("**/*", lambda r: r.continue_() if r.request.url.startswith(site_url.rsplit("/index.html", 1)[0]) else r.abort())
    p.route("**/app.js*", lambda r: held.append(r))
    p.goto(site_url + "/index.html" + path, wait_until="commit")
    return p, errors, lambda: [r.continue_() for r in held]


def test_home_is_the_same_without_the_second_part(browser, site_url):
    for width in (390, 1280):
        p, errors, let = _held(browser, site_url, width=width); p.wait_for_function(HOME); p.wait_for_timeout(1500)
        look = "() => document.getElementById('page-overview').innerHTML.replace(/ data-[\\w-]+=\"[^\"]*\"/g, '')"
        early, bar = p.evaluate(look), p.inner_text("header")
        assert not p.evaluate("() => MORE.ready") and errors == []
        let(); p.wait_for_function("() => MORE.ready"); p.evaluate("() => renderPage('overview')"); p.wait_for_timeout(500)
        assert early == p.evaluate(look) and bar == p.inner_text("header") and errors == []


def test_an_early_tap_waits_then_happens(browser, site_url):
    p, errors, let = _held(browser, site_url); p.wait_for_function(HOME)
    p.locator("#tabbar [data-page=matches]").click(); p.wait_for_timeout(200)
    assert p.evaluate("() => document.querySelector('.page.active').id") == "page-overview" and "more-wait" in p.get_attribute("html", "class")
    let(); p.wait_for_function("() => document.querySelector('.page.active').id === 'page-matches'")
    assert "more-wait" not in (p.get_attribute("html", "class") or "") and errors == []


def test_a_question_typed_early_is_answered(browser, site_url):
    p, errors, let = _held(browser, site_url); p.wait_for_function(HOME)
    p.locator("#hbQ").fill("most runs"); p.wait_for_timeout(200)
    let(); p.wait_for_function("() => /Callis/.test((document.getElementById('hbAns') || {}).innerText || '')"); assert errors == []


def test_a_link_to_a_page_waits_for_its_code(browser, site_url):
    p, errors, let = _held(browser, site_url, "?page=profiles&player=Joel+Connell"); p.wait_for_timeout(1500)
    assert p.locator("#data-loading-overlay").is_visible() is True or p.evaluate("() => !MORE.ready")
    let(); p.wait_for_function("() => /Joel Connell/.test(document.getElementById('page-profiles').innerText)"); assert errors == []


def test_it_tries_again_when_the_second_part_is_lost(browser, site_url):
    ctx = browser.new_context(service_workers="block"); p = ctx.new_page(); n = []
    p.route("**/app.js*", lambda r: (n.append(1), r.abort() if len(n) == 1 else r.continue_()))
    p.goto(site_url + "/index.html"); p.wait_for_function("() => MORE.ready", timeout=15000); assert len(n) == 2


def test_parts_from_different_updates_are_fetched_again(browser, site_url):
    ctx = browser.new_context(service_workers="block"); p = ctx.new_page(); n = []

    def page(r):
        n.append(1); res = r.fetch(); body = res.text()
        r.fulfill(response=res, body=re.sub(r'v:"\w{10}"', 'v:"0000000000"', body) if len(n) == 1 else body)
    p.route(re.compile(r"/index\.html$"), page)
    p.goto(site_url + "/index.html"); p.wait_for_function("() => MORE.ready", timeout=20000); assert len(n) >= 2

"""The site opens from the copy saved on the phone, then checks for a newer one (docs/sw.js, 256-result-alerts.js)."""
import functools
import http.server
import json
import os
import shutil
import threading
import time

import pytest

DOCS = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "docs")
HOME = "() => typeof CRICKET_DATA !== 'undefined' && !!CRICKET_DATA && document.getElementById('page-overview').innerText.length > 300"


@pytest.fixture
def site(tmp_path):
    """A copy of the site whose files can be changed and whose answers can be slowed"""
    root = tmp_path / "docs"
    shutil.copytree(DOCS, root)
    state = {"delay": 0, "root": root}

    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass

        def end_headers(self):
            self.send_header("Cache-Control", "no-cache"); super().end_headers()

        def do_GET(self):
            time.sleep(state["delay"])
            try: super().do_GET()
            except (BrokenPipeError, ConnectionResetError): pass
    s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(H, directory=str(root)))
    threading.Thread(target=s.serve_forever, daemon=True).start()
    state["url"] = f"http://localhost:{s.server_port}/"       # service workers need https or localhost
    yield state
    s.shutdown()


def _visit(ctx, site, **kw):
    p = ctx.new_page(); p.goto(site["url"], wait_until="commit"); p.wait_for_function(HOME, **kw); return p


def _change(site):
    """What an update does: the last game's score changes"""
    f = site["root"] / "data.json"; d = json.loads(f.read_text()); d["matches"][-1]["k30"] = 777; f.write_text(json.dumps(d, separators=(",", ":")))


SEVENS = "() => typeof CRICKET_DATA !== 'undefined' && !!CRICKET_DATA && CRICKET_DATA.matches.some(m => Object.values(m).indexOf(777) !== -1)"


def _first(browser, site):
    ctx = browser.new_context(viewport={"width": 390, "height": 844}); p = _visit(ctx, site)
    p.wait_for_function("() => navigator.serviceWorker.controller"); p.wait_for_timeout(2500); p.close()
    return ctx


def test_a_slow_signal_opens_the_saved_copy_then_shows_what_is_new(browser, site):
    ctx = _first(browser, site); _change(site); site["delay"] = 4
    t = time.time(); p = _visit(ctx, site); took = time.time() - t
    assert took < 3.8 and not p.evaluate(SEVENS)           # shown before the network could have answered
    p.wait_for_function(SEVENS, timeout=30000)             # nobody touched it, so it opens the new one by itself
    ctx.close()


def test_it_never_moves_under_a_finger(browser, site):
    ctx = _first(browser, site); _change(site); site["delay"] = 2.5
    p = _visit(ctx, site); p.mouse.click(200, 300)
    p.locator("#newerBar").wait_for(state="visible", timeout=15000)
    assert not p.evaluate(SEVENS)
    p.locator("#newerBar button").click(); p.wait_for_function(SEVENS, timeout=30000)
    ctx.close()


def test_a_good_signal_shows_the_newest_first_time(browser, site):
    ctx = _first(browser, site); _change(site)
    p = _visit(ctx, site)
    assert p.evaluate(SEVENS)
    p.wait_for_timeout(2500); assert p.locator("#newerBar").is_hidden()
    ctx.close()


def test_it_opens_with_no_signal(browser, site):
    ctx = _first(browser, site); ctx.set_offline(True); site["root"].joinpath("data.json").unlink()
    p = _visit(ctx, site); assert p.evaluate("() => CRICKET_DATA.matches.length > 500"); ctx.close()


def test_charts_are_drawn_when_their_code_arrives(browser, site):
    ctx = browser.new_context(); p = _visit(ctx, site)
    assert p.evaluate("() => typeof Chart") == "undefined"   # Home doesn't wait for it
    p.evaluate("() => { const c = document.createElement('canvas'); c.id = 'zz'; document.body.appendChild(c); makeChart('zz', {type: 'bar', data: {labels: ['a'], datasets: [{data: [1]}]}}); }")
    p.wait_for_function("() => typeof Chart !== 'undefined' && !!Chart.getChart('zz')"); ctx.close()

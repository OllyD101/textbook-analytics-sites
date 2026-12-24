"""Phone polish: no zoom when tapping a box, a start-up screen for the home-screen app, swipe back from the edge in it."""
import pathlib, re
from conftest import open_site

ROOT = pathlib.Path(__file__).resolve().parents[2]
STANDALONE = "Object.defineProperty(navigator, 'standalone', { get: () => true });"


def test_boxes_are_16px_on_phones(browser, site_url):
    page, errors = open_site(browser, site_url, width=390, touch=True)
    small = page.evaluate("""() => [...document.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=hidden]),select,textarea')]
        .filter(e => parseFloat(getComputedStyle(e).fontSize) < 16).map(e => e.id || e.className)""")
    assert small == []                                     # iPhone zooms in on any box under 16px when it's tapped
    assert page.evaluate("() => getComputedStyle(document.documentElement).touchAction") == "manipulation"   # no double-tap zoom; pinch still works
    assert errors == []


def test_start_up_screens_exist_for_each_link():
    head = (ROOT / "frontend/src/000-head.html").read_text()
    links = re.findall(r'rel="apple-touch-startup-image"[^>]*href="([^"]+)"', head)
    assert len(links) >= 10
    for h in links:
        assert (ROOT / "docs" / h).exists(), h


def test_fonts_do_not_hold_up_the_first_paint():
    head = re.sub(r"<noscript>.*?</noscript>", "", (ROOT / "frontend/src/000-head.html").read_text(), flags=re.S)   # only without JavaScript
    assert not re.search(r'<link[^>]*rel="stylesheet"', head)
    assert 'rel="preload" as="style"' in head


def test_loading_screen_matches_the_start_up_screen(browser, site_url):
    """The iPhone start-up pictures are the loading screen before its words: same red, same crest (frontend/start_screens.py)"""
    page, errors = open_site(browser, site_url, width=390)
    top = page.evaluate("() => getComputedStyle(document.getElementById('data-loading-overlay')).backgroundImage")
    assert "rgb(125, 20, 32)" in top
    r, g, b = page.evaluate("""async () => { const i = new Image(); i.src = 'icons/splash/splash-1170x2532.png'; await i.decode(); const c = document.createElement('canvas').getContext('2d');
        c.drawImage(i, 0, 0); return [...c.getImageData(4, 4, 1, 1).data].slice(0, 3); }""")
    assert abs(r - 125) < 14 and abs(g - 20) < 14 and abs(b - 32) < 14


def _swipe(page, x0, x1, y=400):
    page.evaluate("""([x0, x1, y]) => {
      const t = (x) => new Touch({ identifier: 1, target: document.body, clientX: x, clientY: y });
      document.body.dispatchEvent(new TouchEvent('touchstart', { touches: [t(x0)], changedTouches: [t(x0)], bubbles: true }));
      for (let i = 1; i <= 6; i++) { const x = x0 + (x1 - x0) * i / 6; document.body.dispatchEvent(new TouchEvent('touchmove', { touches: [t(x)], changedTouches: [t(x)], bubbles: true, cancelable: true })); }
      document.body.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [t(x1)], bubbles: true }));
    }""", [x0, x1, y])


def test_edge_swipe_goes_back_in_the_home_screen_app(browser, site_url):
    page, errors = open_site(browser, site_url, width=390, touch=True, init=STANDALONE)
    page.wait_for_function("() => !_navRestoring")         # page changes count towards Back once the first page has settled
    page.evaluate("() => showPage('records')")
    page.wait_for_timeout(700)
    page.evaluate("() => showPage('awards')")
    page.wait_for_timeout(700)
    _swipe(page, 8, 200)
    page.wait_for_function("() => document.getElementById('page-records').classList.contains('active')", timeout=5000)
    assert errors == []


def test_no_edge_swipe_in_the_browser(browser, site_url):
    page, errors = open_site(browser, site_url, width=390, touch=True)
    page.evaluate("() => showPage('records')")
    page.wait_for_timeout(700)
    page.evaluate("() => showPage('awards')")
    page.wait_for_timeout(700)
    _swipe(page, 8, 200)                                   # the browser's own back swipe does this
    page.wait_for_timeout(600)
    assert page.evaluate("() => document.getElementById('page-awards').classList.contains('active')")


def test_swipe_from_the_middle_does_nothing(browser, site_url):
    page, errors = open_site(browser, site_url, width=390, touch=True, init=STANDALONE)
    page.evaluate("() => showPage('records')"); page.wait_for_timeout(700)
    page.evaluate("() => showPage('awards')"); page.wait_for_timeout(700)
    _swipe(page, 150, 360)                                 # sideways scrolling of tables and chips starts mid-screen
    page.wait_for_timeout(600)
    assert page.evaluate("() => document.getElementById('page-awards').classList.contains('active')")

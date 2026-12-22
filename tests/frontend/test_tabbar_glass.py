"""The phone's bottom bar: a floating glass bar whose red lens slides to the section you're on, follows your finger
along the bar, and shrinks (not hides) while you scroll down."""
from conftest import open_site


def _phone(browser, site_url, width=390, **kw):
    page, errors = open_site(browser, site_url, width=width, height=844, **kw)
    page.evaluate("() => showPage('overview')")
    page.wait_for_timeout(700)
    return page, errors


def _lens_over(page, name):
    """True when the lens's middle is over the named tab."""
    return page.evaluate("""n => { const l = document.querySelector('#tabbar .tb-lens').getBoundingClientRect(),
        b = document.querySelector('#tabbar [data-page=' + n + ']').getBoundingClientRect(), m = l.left + l.width / 2;
        return m > b.left && m < b.right && getComputedStyle(document.querySelector('#tabbar .tb-lens')).opacity === '1'; }""", name)


def test_lens_slides_to_the_section_and_its_icon_fills(browser, site_url):
    page, errors = _phone(browser, site_url)
    assert _lens_over(page, "overview")
    page.click("#tabbar [data-page=players]")
    page.wait_for_timeout(900)
    assert _lens_over(page, "players")
    fill = "n => getComputedStyle(document.querySelector('#tabbar [data-page=' + n + '] .f')).opacity"
    assert page.evaluate(fill, "players") == "1" and page.evaluate(fill, "overview") == "0"
    labels = page.evaluate("() => [...document.querySelectorAll('#tabbar button')].map(b => b.textContent.trim())")
    assert labels == ["Home", "Matches", "Players", "League", "Menu"]
    assert not errors


def test_dragging_along_the_bar_goes_where_you_let_go(browser, site_url):
    page, errors = _phone(browser, site_url, touch=True)
    home = page.locator("#tabbar [data-page=overview]").bounding_box()
    league = page.locator("#tabbar [data-page=league]").bounding_box()
    y = home["y"] + home["height"] / 2
    page.evaluate("""([x0, x1, y]) => {
        const at = (x, t) => document.elementFromPoint(x0, y).dispatchEvent(new PointerEvent(t, { bubbles: true, clientX: x, clientY: y, pointerId: 7, pointerType: 'touch', isPrimary: true }));
        at(x0, 'pointerdown'); for (let k = 1; k <= 8; k++) at(x0 + (x1 - x0) * k / 8, 'pointermove'); at(x1, 'pointerup'); }""",
                  [home["x"] + home["width"] / 2, league["x"] + league["width"] / 2, y])
    page.wait_for_timeout(900)
    assert page.evaluate("() => document.querySelector('#tabbar [data-page=league]').getAttribute('aria-current')") == "page"
    assert page.evaluate("() => document.getElementById('page-league').classList.contains('active')")
    assert _lens_over(page, "league")
    assert not errors


def test_scrolling_down_shrinks_the_bar_and_it_stays_usable(browser, site_url):
    page, errors = _phone(browser, site_url)
    full = page.locator("#tabbar").bounding_box()
    for y in (200, 500, 900):
        page.evaluate("y => window.scrollTo(0, y)", y)
        page.wait_for_timeout(120)
    page.wait_for_timeout(600)
    bar = page.locator("#tabbar")
    assert "tb-small" in bar.get_attribute("class")
    small = bar.bounding_box()
    assert small["width"] < full["width"] and small["height"] < full["height"]
    assert bar.is_visible() and page.evaluate("() => getComputedStyle(document.getElementById('tabbar')).pointerEvents") != "none"
    page.evaluate("() => window.scrollTo(0, window.scrollY - 300)")
    page.wait_for_timeout(600)
    assert "tb-small" not in bar.get_attribute("class")
    assert not errors


def test_still_motion_places_the_lens_without_animating(browser, site_url):
    page, errors = open_site(browser, site_url, width=390, height=844)
    page.emulate_media(reduced_motion="reduce")
    page.evaluate("() => showPage('overview')")
    page.click("#tabbar [data-page=league]")
    assert page.evaluate("() => document.querySelector('#tabbar .tb-lens').getAnimations().length") == 0
    assert _lens_over(page, "league")
    assert not errors


def test_bar_fits_a_narrow_phone(browser, site_url):
    page, errors = _phone(browser, site_url, width=320)
    over = page.evaluate("""() => [...document.querySelectorAll('#tabbar button')].filter(b => b.scrollWidth > b.clientWidth + 1).length""")
    box = page.locator("#tabbar").bounding_box()
    assert over == 0 and box["x"] >= 0 and box["x"] + box["width"] <= 320
    assert not errors


STANDALONE = "Object.defineProperty(navigator, 'standalone', { get: () => true });"   # the back swipe is only in the home-screen app


def _swipe(page, x0, y):
    page.evaluate("""([x0, y]) => {
        const el = document.elementFromPoint(x0, y), t = x => new Touch({ identifier: 1, target: el, clientX: x, clientY: y });
        el.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [t(x0)], changedTouches: [t(x0)] }));
        for (const x of [60, 110, 160]) el.dispatchEvent(new TouchEvent('touchmove', { bubbles: true, touches: [t(x)], changedTouches: [t(x)] }));
        el.dispatchEvent(new TouchEvent('touchend', { bubbles: true, touches: [], changedTouches: [t(160)] })); }""", [x0, y])
    page.wait_for_timeout(800)


def test_a_drag_from_the_bar_edge_is_not_a_back_swipe(browser, site_url):
    page, errors = _phone(browser, site_url, touch=True, init=STANDALONE)
    page.click("#tabbar [data-page=players]")
    page.wait_for_timeout(600)
    before = page.evaluate("() => document.querySelector('.page.active').id")
    _swipe(page, 22, page.locator("#tabbar").bounding_box()["y"] + 30)
    assert page.evaluate("() => document.querySelector('.page.active').id") == before
    assert not errors
    _swipe(page, 10, 400)                     # the same swipe on the page itself still goes back
    assert page.evaluate("() => document.querySelector('.page.active').id") != before

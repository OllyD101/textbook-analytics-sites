"""Cards in the site's newer look: opens on the pack, then your last pack and the sets you're closest to."""
import re

import pytest
from conftest import open_site

OFF = "window.CARDS_OFFLINE = true;"


def _cards(browser, site_url, width=390, packs=1):
    page, errors = open_site(browser, site_url, width=width, height=844, init=OFF)
    page.goto(f"{site_url}/cards.html")
    page.wait_for_function("() => typeof CARDS !== 'undefined' && CARDS.length && typeof ST !== 'undefined' && ST && document.getElementById('pack')", timeout=30000)
    for _ in range(packs):
        page.evaluate("async () => { await openPack('weekly', null, true); closeReveal('pack'); }")
    return page, errors


def test_first_visit_is_the_starter_pack(browser, site_url):
    page, errors = _cards(browser, site_url, packs=0)
    hero = page.locator("#app .fh")
    assert "starter pack" in hero.locator("h2").inner_text().lower() and "10 cards" in hero.inner_text().lower()
    assert page.locator("#me").count() == 1 and page.locator("#lastPack").count() == 0
    page.locator("#me").select_option("Jordan Callis")
    page.evaluate("async () => { await openPack('weekly', null, true); }")
    assert page.evaluate("() => owned('P:Jordan Callis')") == 1
    assert not errors


def test_your_last_pack_is_the_one_you_opened(browser, site_url):
    page, errors = _cards(browser, site_url, packs=3)
    assert "Your pack is ready" in page.locator("#app .fh h2").inner_text()
    page.get_by_role("button", name="Quick open").click()
    page.wait_for_selector("#reveal .sumgrid")
    want = page.evaluate("() => RV.res.map(r => [r.c.name, r.isNew, r.pts])")
    page.evaluate("() => closeReveal('pack')")
    items = page.locator("#lastPack .lpi")
    assert items.count() == 5
    for i, (name, new, pts) in enumerate(want):
        label = items.nth(i).locator("small").inner_text()
        assert (f"New, +{pts}" in label) if new else (label == "You had it"), (name, label)
        assert name in items.nth(i).get_attribute("aria-label")
    # it's still there after a reload
    page.reload(); page.wait_for_selector("#lastPack .lpi", timeout=30000)
    assert page.locator("#lastPack .lpi").count() == 5
    n = page.evaluate("() => [Object.keys(ST.have).length, CARDS.length]")
    assert f"{n[0]} of {n[1]:,}" in page.locator("#nearSets").inner_text()
    assert not errors


def test_phone_bar_and_titles(browser, site_url):
    page, errors = _cards(browser, site_url)
    assert [t.strip() for t in page.locator("#tabbar button").all_inner_texts()] == ["Packs", "Collection", "Sets", "Shop", "Club"]
    for name, title in (("Collection", "Collection"), ("Sets", "Sets"), ("Shop", "Shop"), ("Club", "Club"), ("Packs", "Cards")):
        page.locator("#tabbar button", has_text=name).click()
        page.wait_for_timeout(550)
        assert page.locator("h1").inner_text() == title and page.locator("h1").count() == 1
        lens, btn = page.locator("#tabbar .tb-lens").bounding_box(), page.locator("#tabbar button.active").bounding_box()
        assert abs((lens["x"] + lens["width"] / 2) - (btn["x"] + btn["width"] / 2)) < 4, name
    assert not errors


def test_more_menu(browser, site_url):
    page, errors = _cards(browser, site_url)
    more = page.get_by_role("button", name="More", exact=True)
    more.click()
    menu = page.locator("#more .menu")
    assert menu.is_visible() and more.get_attribute("aria-expanded") == "true"
    menu.get_by_role("button", name=re.compile("^Sound")).click()
    assert page.evaluate("() => [SND.on, document.getElementById('sndBtn').textContent]") in ([True, "Sound: on"], [False, "Sound: off"])
    page.keyboard.press("Escape")
    assert not menu.is_visible()
    more.click(); menu.get_by_role("button", name="How it works").click()
    assert not menu.is_visible() and page.locator("h1").inner_text() == "How it works"
    assert page.locator("#tabbar .tb-lens.off").count() == 1
    assert not errors


def test_the_edition_out_now_leads_the_sets(browser, site_url):
    page, _ = _cards(browser, site_url)
    page.evaluate("() => { const e = SPECIALS[2], t = todayISO(); SPECIALS.forEach(x => { x.from = '2099-01-01'; x.to = '2099-01-08'; }); e.from = t; e.to = t; setView('sets'); }")
    name = page.evaluate("() => SPECIALS[2].name")
    sets = page.locator(".set h3").all_inner_texts()
    assert sets[0] == name and "Every hundred" in sets[1:-1]
    page.evaluate("() => setView('pack')")
    assert name in page.locator("#nearSets .near").first.inner_text()


def test_the_shop_says_what_really_earns_points(browser, site_url):
    page, _ = _cards(browser, site_url)
    page.evaluate("() => setView('shop')")
    t = page.inner_text("#app")
    assert "duplicate earns points" not in t.lower() and "new card" in t.lower()


@pytest.mark.parametrize("width", [360, 1280])
def test_every_screen_fits(browser, site_url, width):
    page, errors = _cards(browser, site_url, width=width, packs=2)
    for v in ("pack", "col", "sets", "shop", "club", "how"):
        page.evaluate("v => setView(v)", v)
        page.wait_for_timeout(150)
        assert page.evaluate("() => document.documentElement.scrollWidth") <= width, v
        if width == 360:
            small = page.evaluate("""() => [...document.querySelectorAll('#app button, #tabbar button, #app select, .top button')].filter(b => b.offsetParent && !b.matches('.lnk'))
                .map(b => [(b.innerText || '').slice(0, 30) || b.getAttribute('aria-label'), b.getBoundingClientRect().height]).filter(x => x[1] < 40)""")
            assert not small, (v, small)
    assert not errors

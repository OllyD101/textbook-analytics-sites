"""Accessibility fixes from the December 2026 review: focus in the menu and panels, the Menu button's name, a skip link,
a league table screen readers can read, readable result colours, and tap targets big enough on the dense pages."""
from conftest import open_site

INSIDE = "id => { const d = document.getElementById(id); return !!d && d.contains(document.activeElement); }"


def test_the_menu_takes_focus_keeps_it_and_gives_it_back(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    page.focus("#tabbar [data-page=menu]")
    page.keyboard.press("Enter")
    page.wait_for_timeout(300)
    assert page.evaluate(INSIDE, "mobileNavDrawer")
    for _ in range(45):
        page.keyboard.press("Tab")
    assert page.evaluate(INSIDE, "mobileNavDrawer")
    page.keyboard.press("Shift+Tab")
    assert page.evaluate(INSIDE, "mobileNavDrawer")
    page.evaluate("() => closeMobileNav()")
    page.wait_for_timeout(300)
    assert page.evaluate("() => document.activeElement.getAttribute('data-page')") == "menu"
    assert not errors


def test_the_notifications_panel_takes_focus_and_gives_it_back(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    page.evaluate("() => showPage('watch')")
    page.focus("#page-watch .lr-alerts")
    page.keyboard.press("Enter")
    page.wait_for_selector("#alertModal.on")
    page.wait_for_timeout(200)
    assert page.evaluate(INSIDE, "alertModal")
    for _ in range(30):
        page.keyboard.press("Tab")
    assert page.evaluate(INSIDE, "alertModal")
    page.keyboard.press("Escape")
    page.wait_for_timeout(200)
    assert page.evaluate("() => document.activeElement.classList.contains('lr-alerts')")
    assert not errors


def test_the_menu_button_is_called_menu(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    assert page.evaluate("() => document.querySelector('#tabbar [data-page=menu]').getAttribute('aria-label')") in (None, "Menu")
    assert page.get_by_role("button", name="Menu", exact=True).count() >= 1
    assert not errors


def test_a_skip_link_comes_first(browser, site_url):
    page, errors = open_site(browser, site_url, width=1280)
    page.keyboard.press("Tab")
    assert page.evaluate("() => document.activeElement.textContent.trim()") == "Skip to content"
    page.keyboard.press("Enter")
    assert page.evaluate("() => document.activeElement.id") == "main"
    assert not errors


def test_the_league_table_reads_as_a_table(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    page.evaluate("() => showPage('league')")
    page.wait_for_selector(".lgt .lgt-r:not(.lgt-h)", timeout=8000)
    t = page.locator("[role=table].lgt")
    assert t.count() == 1
    heads = page.evaluate("() => [...document.querySelectorAll('.lgt [role=columnheader]')].map(h => h.getAttribute('aria-label') || h.textContent)")
    assert heads[:4] == ["Position", "Team", "Played", "Won"] and heads[-1] == "Points"
    bad = page.evaluate("() => [...document.querySelector('.lgt').children].filter(c => c.getAttribute('role') !== 'row').length")
    assert bad == 0
    assert not errors


def _contrast(page, sel):
    return page.evaluate("""s => { const e = document.querySelector(s); if (!e) return null; const c = getComputedStyle(e);
        const rgb = v => v.match(/\\d+(\\.\\d+)?/g).slice(0, 3).map(Number).map(x => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; });
        const L = a => .2126 * a[0] + .7152 * a[1] + .0722 * a[2];
        const a = L(rgb(c.color)), b = L(rgb(c.backgroundColor)); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05); }""", sel)


def test_result_colours_are_readable(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    page.evaluate("""() => { const d = document.createElement('div'); d.innerHTML = '<div class="mt-verdict mt-verdict-W" id="tv">Hessle won</div><span class="mc2-res mc2-w" id="tb">WON</span><span class="mc2-res mc2-l" id="tl">LOST</span>'; document.body.appendChild(d); }""")
    for sel in ("#tv", "#tb", "#tl"):
        assert _contrast(page, sel) >= 4.5, sel
    assert page.evaluate("() => parseFloat(getComputedStyle(document.getElementById('tb')).fontSize)") >= 11
    assert not errors


def _hit(page, sel, limit=40, reach=20):
    """How many of the controls a tap `reach` px above or below the middle would miss (20: about a 44 px target)."""
    return page.evaluate("""([s, limit, reach]) => [...document.querySelectorAll(s)].filter(e => e.getClientRects().length).slice(0, limit).filter(e => {
        e.scrollIntoView({ block: 'center', inline: 'center' }); const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
        return [y - reach, y + reach].some(yy => { const h = document.elementFromPoint(x, yy); return !h || !(h === e || e.contains(h)); }); }).length""", [sel, limit, reach])


def test_small_controls_are_easy_to_tap(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    count = lambda s: page.evaluate("s => [...document.querySelectorAll(s)].filter(e => e.getClientRects().length).length", s)
    page.evaluate("() => { showPage('records'); document.querySelectorAll('.page.active details.tr-more').forEach(d => { d.open = true; }); }"); page.wait_for_timeout(800)
    assert count(".rb-share") > 0 and _hit(page, ".rb-share", reach=16) == 0   # 36 px buttons already
    page.evaluate("() => { showPage('form'); document.querySelectorAll('.page.active details.tr-more').forEach(d => { d.open = true; }); }"); page.wait_for_timeout(800)
    assert count(".fm-pill") > 0 and _hit(page, ".fm-pill") == 0
    for pg in ("form", "streaks", "network"):   # player names in dense lists: a box at least 24 px tall
        page.evaluate("p => showPage(p)", pg); page.wait_for_timeout(700)
        hs = page.evaluate("() => [...document.querySelectorAll('.page.active a.sdl')].filter(e => e.getClientRects().length).map(e => e.getBoundingClientRect().height)")
        assert hs and min(hs) >= 24, (pg, min(hs) if hs else None)
    page.evaluate("() => showPage('teampicker')"); page.wait_for_timeout(800)
    assert page.evaluate("() => { const c = document.querySelector('.tp-row input[type=checkbox]'); return c ? c.getBoundingClientRect().width : 99; }") >= 20
    assert not errors


def test_search_boxes_have_names(browser, site_url):
    page, errors = open_site(browser, site_url, width=1280)
    missing = []
    for p in ("batting", "bowling", "fielding", "network"):
        page.evaluate("p => showPage(p)", p); page.wait_for_timeout(500)
        missing += page.evaluate("""p => [...document.querySelectorAll('.page.active input[type=search], .page.active input[type=text]')]
            .filter(i => i.getClientRects().length && !i.getAttribute('aria-label') && !(i.labels && i.labels.length) && !i.getAttribute('aria-labelledby'))
            .map(i => p + ': ' + (i.id || i.placeholder))""", p)
    assert missing == []
    assert not errors

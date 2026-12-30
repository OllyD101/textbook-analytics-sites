"""Compare: both players' names can be read in full, on every phone, whoever is picked."""
import pytest
from conftest import open_site


@pytest.mark.parametrize("width", [320, 360, 390, 768, 1280])
def test_every_name_fits(browser, site_url, width):
    page, errors = open_site(browser, site_url, width, 844, touch=width < 769)
    page.evaluate("() => showPage('compare')")
    page.wait_for_selector(".cx-pn")
    bad = page.evaluate("""() => { const e = document.querySelector('.cx-pick.a .cx-pn'), box = e.closest('.cx-pick'), out = [], rg = document.createRange();
      for (const n of _cxPlayers()) { e.textContent = n; const b = box.getBoundingClientRect(); let from = 0;
        const split = n.split(' ').some(w => { const i = n.indexOf(w, from); from = i + w.length; rg.setStart(e.firstChild, i); rg.setEnd(e.firstChild, i + w.length); return new Set([...rg.getClientRects()].map(r => Math.round(r.top))).size > 1; });
        const r = e.getBoundingClientRect(); if (split || e.scrollWidth > e.clientWidth + 1 || r.bottom > b.bottom + 1) out.push(n); }
      return out; }""")
    assert bad == []
    assert page.evaluate("() => document.documentElement.scrollWidth <= innerWidth")
    assert errors == []


def test_picking_still_works(browser, site_url):
    page, errors = open_site(browser, site_url, 390, 844, touch=True)
    page.evaluate("() => showPage('compare')")
    page.select_option(".cx-pick.a select", "James Adams")
    assert page.inner_text(".cx-pick.a .cx-pn") == "James Adams" and page.evaluate("() => CX.a") == "James Adams"
    hit = page.evaluate("() => { const r = document.querySelector('.cx-pick.b .cx-pn').getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2).tagName; }")
    assert hit == "SELECT" and errors == []

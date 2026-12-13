"""Scrolling table areas get a tab stop and a name (for keyboard and screen-reader users), without checking every
element on the page: on a phone, checking each of the Batting page's thousands of cells took about ten seconds."""
from conftest import open_site

PAGES = ["overview", "matches", "players", "batting", "bowling", "fielding", "records", "awards", "trends", "league", "teams", "watch"]

# The rule, applied to every element: what the helper must find, however it finds it
REFERENCE = """() => [...document.querySelectorAll('.page.active *')].filter(w => {
  if (w.tagName === 'svg' || w.closest('svg')) return false;
  const cs = getComputedStyle(w);
  if (!/auto|scroll/.test(cs.overflowX + cs.overflowY)) return false;
  return w.scrollWidth > w.clientWidth + 1 || w.scrollHeight > w.clientHeight + 1;
})"""


def test_every_scrolling_area_is_reachable_and_named(browser, site_url):
    page, errors = open_site(browser, site_url, width=390, height=844)
    page.wait_for_function("() => typeof DETAIL_READY !== 'undefined' && DETAIL_READY", timeout=60000)
    for name in PAGES:
        page.evaluate("(n) => showPage(n)", name)
        page.wait_for_timeout(900)                     # the helper runs 60 ms and 600 ms after a page change
        missed = page.evaluate("(ref) => (eval(ref))().filter(w => w.getAttribute('tabindex') !== '0' || w.getAttribute('role') !== 'region' || !w.getAttribute('aria-label')).map(w => w.tagName + '.' + w.className)", REFERENCE)
        assert not missed, f"{name}: scrolling areas without a tab stop and name: {missed[:5]}"
    assert not errors


def test_checks_only_boxes_that_can_scroll(browser, site_url):
    page, errors = open_site(browser, site_url, width=390, height=844)
    page.wait_for_function("() => typeof DETAIL_READY !== 'undefined' && DETAIL_READY", timeout=60000)
    page.evaluate("() => showPage('batting')")
    page.wait_for_timeout(900)
    calls = page.evaluate("""() => { let n = 0; const g = window.getComputedStyle; window.getComputedStyle = function() { n++; return g.apply(this, arguments); };
      try { _focusableScrollers(); } finally { window.getComputedStyle = g; } return [n, document.querySelectorAll('.page.active *').length]; }""")
    assert calls[1] > 3000, calls                      # Batting really is big
    assert calls[0] < calls[1] / 5, calls             # ...but only a small share of it is checked
    assert not errors

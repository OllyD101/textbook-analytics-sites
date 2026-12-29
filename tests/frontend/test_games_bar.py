"""Fantasy and Cards have the main site's red top bar, and it fits every width."""
import pytest
from test_cards_look import _cards
from test_fantasy_look import _demo

BAR = """() => { const t = document.querySelector('.top'), h = t.querySelector('h1'), box = e => e.getBoundingClientRect(), kids = [...t.querySelectorAll('img, .bar-t, .chip, .acct, a.dash')].filter(e => e.getClientRects().length && !e.closest('.menu')).map(box);
  return { red: /linear-gradient/.test(getComputedStyle(t).backgroundImage), cut: h.scrollWidth > h.clientWidth + 1, small: t.querySelector('.bar-t small').textContent, height: t.offsetHeight,
    clash: kids.some((a, i) => kids.slice(i + 1).some(b => a.right > b.left + 1 && b.right > a.left + 1)), wide: document.documentElement.scrollWidth > innerWidth }; }"""


@pytest.mark.parametrize("width", [320, 375, 768, 1280])
def test_the_red_bar_fits(browser, site_url, width):
    for page in (_cards(browser, site_url, width=width)[0], _demo(browser, site_url, width=width)[0]):
        b = page.evaluate(BAR)
        assert b == {**b, "red": True, "cut": False, "small": "Hessle CC", "clash": False, "wide": False} and b["height"] <= 78, (width, page.url, b)


def test_the_badge_goes_back_to_the_site(browser, site_url):
    for page in (_cards(browser, site_url)[0], _demo(browser, site_url)[0]):
        page.click(".top img")
        page.wait_for_url("**/index.html")

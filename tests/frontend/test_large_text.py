"""A phone set to large text (150%): the bottom bar, the tabs and club names stay readable."""
import pytest
from conftest import open_site


@pytest.fixture(scope="module")
def page(browser, site_url):
    page, errors = open_site(browser, site_url, 390, 844, touch=True)
    page.add_style_tag(content="html{font-size:150%!important}")
    yield page
    assert not errors
    page.context.close()


CUT = "s => [...document.querySelectorAll(s)].filter(e => e.offsetParent && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 3)).map(e => e.textContent)"


def test_bottom_bar_labels_are_whole_and_apart(page):
    box = page.evaluate("[...document.querySelectorAll('.tabbar small')].map(e => { const g = document.createRange(); g.selectNodeContents(e); const r = g.getBoundingClientRect(); return [r.left, r.right]; })")
    assert len(box) == 5 and all(a[1] + 2 < b[0] for a, b in zip(box, box[1:])), box
    assert page.evaluate(CUT, ".tabbar small") == []


@pytest.mark.parametrize("where,names", [("league", ".lgt-tn>span:last-child"), ("matches", ".mt-bn"), ("opponents", ".op-tile-name"), ("overview", ".hb-sl>span:nth-child(2)")])
def test_club_names_are_not_cut(page, where, names):
    page.evaluate("p => showPage(p)", where)
    page.wait_for_function("s => [...document.querySelectorAll(s)].some(e => e.offsetParent)", arg=names)
    assert page.evaluate(CUT, names) == []


def test_league_tabs_do_not_run_together(page):
    page.evaluate("showPage('league')")
    page.wait_for_selector(".lgx-tabs button")
    assert page.evaluate("[...document.querySelectorAll('.lgx-tabs button')].every(b => b.scrollWidth <= b.clientWidth + 1 && b.scrollHeight <= b.clientHeight + 3)")

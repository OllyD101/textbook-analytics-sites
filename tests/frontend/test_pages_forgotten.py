"""Pages you've left are cleared after a while (phones were holding 50,000+ page elements), and come back exactly as before."""
from conftest import open_site

HEAVY = ["records", "batting", "bowling", "fielding", "awards", "fingerprints", "network", "streaks", "form", "chasing", "trends", "weather"]
OTHER = ["overview", "matches", "league", "season", "profiles"]


def _text(page, name):
    page.evaluate("p => showPage(p)", name)
    page.wait_for_function("() => typeof _pageDeferredPending === 'undefined' || _pageDeferredPending === 0", timeout=15000)
    page.wait_for_timeout(250)
    return page.evaluate("p => document.getElementById('page-' + p).innerText", name)


def test_a_cleared_page_comes_back_the_same(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    page.wait_for_function("() => typeof DETAIL_READY === 'undefined' || DETAIL_READY", timeout=20000)
    for name in HEAVY:
        first = _text(page, name)
        for o in OTHER[:4]:
            _text(page, o)
        assert page.evaluate("p => document.getElementById('page-' + p).getElementsByTagName('*').length", name) < 400, name
        assert _text(page, name) == first, name
    assert not errors


def test_the_last_few_pages_stay_drawn(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    for name in ["records", "overview", "batting"]:
        _text(page, name)
    assert page.evaluate("() => document.getElementById('page-records').getElementsByTagName('*').length") > 400
    assert not errors


def test_choices_and_menus_survive_being_cleared(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    _text(page, "awards")
    year = page.evaluate("() => { const s = document.getElementById('saYear'); s.value = s.options[1].value; renderSeasonAwards(); return s.value; }")
    title = page.evaluate("() => document.getElementById('sa-toty-title').textContent")
    _text(page, "fingerprints")
    page.evaluate("() => { const s = document.getElementById('fp-sort'); s.value = 'name'; s.onchange(); }")
    _text(page, "batting")
    for o in OTHER[:4]:
        _text(page, o)
    assert page.evaluate("() => document.getElementById('page-awards').getElementsByTagName('*').length") < 400
    _text(page, "awards")
    assert page.evaluate("() => [document.getElementById('saYear').value, document.getElementById('sa-toty-title').textContent]") == [year, title]
    _text(page, "fingerprints")
    assert page.evaluate("() => [document.getElementById('fp-sort').value, FP.sort]") == ["name", "name"]
    _text(page, "batting")                                   # the charts fold still opens, and says so
    assert page.evaluate("""async () => { const d = document.querySelector('#page-batting details.chart-fold'); d.open = true;
        await new Promise(r => setTimeout(r, 200)); return d.querySelector('summary').textContent; }""").startswith("Charts (")
    assert not errors

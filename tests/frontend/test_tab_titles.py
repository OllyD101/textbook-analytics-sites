"""The browser tab says which page you're on."""
from conftest import open_site


def test_each_page_has_its_own_title(browser, site_url):
    page, errors = open_site(browser, site_url)
    assert page.title() == "Hessle CC Stats"
    seen, last = {}, page.title()
    for n in ("matches", "awards", "records", "compare", "methodology", "bestxi", "squad"):
        page.evaluate("n => showPage(n)", n); page.wait_for_function("t => document.title !== t", arg=last); seen[n] = last = page.title()
    assert len(set(seen.values())) == len(seen) and all(t.endswith(" · Hessle CC Stats") for t in seen.values()), seen
    page.evaluate("() => goToPlayer('Joel Connell')"); page.wait_for_function("() => document.title === 'Joel Connell · Hessle CC Stats'")
    page.evaluate("() => showPage('overview')"); page.wait_for_function("() => document.title === 'Hessle CC Stats'")
    assert not errors


def test_fantasy_says_which_tab(browser, site_url):
    p = browser.new_page(); p.goto(site_url.rsplit("/index.html", 1)[0].rstrip("/") + "/fantasy-demo.html"); p.wait_for_selector(".start")
    assert p.title() == "Hessle CC Fantasy Cricket"
    p.evaluate("() => go('league')"); assert p.title() == "League · Hessle Fantasy"

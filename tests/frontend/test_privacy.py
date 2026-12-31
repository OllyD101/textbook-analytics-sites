"""The privacy page: there, linked from every part of the site, served from the site alone; Fantasy can delete an account."""
import re

from conftest import DOCS, open_site


def test_privacy_page_reads_and_loads_nothing_from_elsewhere(browser, site_url):
    html = (DOCS / "privacy.html").read_text()
    assert not re.search(r"""<(script|link)[^>]+(src|href)=["']https?://""", html)
    page, errors = open_site(browser, site_url)
    page.goto(f"{site_url}/privacy.html")
    heads = page.evaluate("() => [...document.querySelectorAll('h2')].map(h => h.textContent)")
    assert heads == ["Who runs it", "What the site publishes", "What it keeps about visitors", "Being removed"]
    assert page.evaluate("() => document.querySelectorAll('a[href=\"mailto:textbookanalytics@outlook.co.uk\"]').length") == 2
    assert page.evaluate("() => { document.body.style.width = '320px'; return document.body.scrollWidth <= 320; }")
    assert not errors


def test_privacy_is_linked_from_the_menu_about_fantasy_and_cards(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    assert page.evaluate("() => !!document.querySelector('#mobileNavDrawer a[href=\"privacy.html\"]')")
    assert page.evaluate("() => !!document.querySelector('#page-methodology a[href=\"privacy.html\"]')")
    for f in ("fantasy.html", "cards.html"):
        assert 'href="privacy.html"' in (DOCS / f).read_text(), f
    assert not errors


def test_fantasy_can_delete_an_account():
    html = (DOCS / "fantasy.html").read_text()
    assert "rpc('fantasy_delete_my_account')" in html and "async function deleteAccount()" in html
    assert 'onclick="closeModal();deleteAccount()">Delete my account</button>' in html


def test_a_phone_with_alerts_on_checks_in_once_a_month(browser, site_url):
    page, errors = open_site(browser, site_url)
    calls = page.evaluate("""async () => {
        const out = []; window._alertsRpc = (fn, b) => { out.push([fn, Object.keys(b).sort().join(',')]); return Promise.resolve(); };
        const sub = { toJSON: () => ({ endpoint: 'https://push.example/1', keys: { p256dh: 'k', auth: 'a' } }) };
        localStorage.removeItem('hessle.alertsSeen'); _alertsStillHere(sub); await new Promise(r => setTimeout(r, 50));
        _alertsStillHere(sub); await new Promise(r => setTimeout(r, 50));
        return out; }""")
    assert calls == [["push_subscribe", "p_auth,p_endpoint,p_p256dh"]]
    assert not errors

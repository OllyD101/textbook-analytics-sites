"""The × in each question box: there only when something's typed, and one tap empties the box and takes the answer away."""
from conftest import open_site

SHOWN = "id => { const b = document.getElementById(id).parentNode.querySelector('.q-x'); return b.getBoundingClientRect().width; }"


def try_box(page, box):
    assert page.evaluate(SHOWN, box) == 0
    page.fill(f'#{box}', 'most runs in 2026')
    assert page.evaluate(SHOWN, box) >= 40
    page.click(f'#{box} + .q-x')
    assert page.input_value(f'#{box}') == '' and page.evaluate(SHOWN, box) == 0
    assert page.evaluate('() => document.activeElement.id') == box


def test_clear_on_a_phone(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    page.fill('#hbQ', 'most runs in 2026')
    page.wait_for_selector('#hbAns .hb-card')
    page.click('#hbQ + .q-x')
    assert page.inner_text('#hbAns') == '' and page.input_value('#hbQ') == ''
    try_box(page, 'hbQ')
    page.evaluate("() => showPage('matches')")
    try_box(page, 'hdrAsk')
    page.evaluate("() => showPage('statquery')")
    page.wait_for_selector('#sqxQ')
    try_box(page, 'sqxQ')
    assert not errors

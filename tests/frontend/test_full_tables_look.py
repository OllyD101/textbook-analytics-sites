"""The full tables, charts and lists behind each page's front look like the fronts: bars as rows with faces, no old chart canvases."""
from conftest import open_site

OPEN = """n => { showPage(n); document.querySelectorAll('#page-' + n + ' details').forEach(d => d.open = true); }"""


def test_every_bar_chart_is_rows_and_agrees_with_its_table(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    page.evaluate(OPEN, "batting"); page.wait_for_selector("#batting-charts .cb-r", state="attached")
    top = page.evaluate("""() => { const r = document.querySelector('#batting-charts .cb-r'), t = document.querySelector('#tblBatStats tbody tr');
        return [r.querySelector('.cb-n').textContent, r.querySelector('.st-v').textContent, t.cells[0].textContent, t.cells[2].textContent]; }""")
    assert top[:2] == top[2:]
    for n, tab in (("batting", ""), ("bowling", ""), ("fielding", ""), ("trends", ""), ("trends", "homeaway"), ("trends", "nrr"), ("trends", "close"), ("chasing", "")):
        page.evaluate(OPEN, n)
        if tab:
            page.evaluate("([n, t]) => showTab(n, t)", [n, tab]); page.evaluate(OPEN, n); page.wait_for_timeout(300)
        page.wait_for_function("n => document.querySelector('#page-' + n + ' .cb-r')", arg=n)
        left = page.evaluate("n => [...document.querySelectorAll('#page-' + n + ' .chart-wrap canvas')].filter(c => !c.hidden && (n !== 'trends' || c.closest('.sub-page.active'))).map(c => c.id)", n)
        assert left == [], (n, left)
    won = page.evaluate("""() => [...document.querySelectorAll('#chasing-bands .chart-card:first-child .cb-r')].map(r => r.querySelector('.cb-n').textContent + r.querySelector('.st-v').textContent)""")
    assert won == page.evaluate("() => [...document.querySelectorAll('#tblChaseBands tbody tr')].map(r => r.cells[0].textContent + r.cells[4].textContent)")
    assert not errors


def test_a_season_with_no_games_says_so_and_older_seasons_fold(browser, site_url):
    page, errors = open_site(browser, site_url)
    got = page.evaluate("""() => { const h = document.createElement('div'); h.className = 'chart-wrap'; h.innerHTML = '<canvas></canvas>'; document.body.appendChild(h);
        const y = Array.from({ length: 10 }, (_, i) => String(2017 + i));
        cbDraw(h.firstChild, { type: 'bar', data: { labels: y, datasets: [{ label: 'NRR', data: y.map((v, i) => i ? i - 5 : null), backgroundColor: '#2fa35a' }] }, options: {} });
        const r = [...h.querySelectorAll('.cb-r')]; return [r[0].textContent, r[9].textContent, r[6].textContent, r.filter(x => x.offsetParent).length, h.querySelector('.cb-all').textContent]; }""")
    assert got == ["20264", "2017–", "2020−2", 8, "All 10 seasons"]
    assert not errors


def test_tapping_a_position_filters_the_table(browser, site_url):
    page, errors = open_site(browser, site_url)
    page.evaluate(OPEN, "batting"); page.evaluate("showTab('batting', 'positions')")
    page.locator("#batting-positions .cb-r", has_text="No. 3").first.click()
    shown = page.evaluate("() => [...new Set([...document.querySelectorAll('#tblPosBat tbody tr:not(.show-more-row)')].map(r => r.cells[0].textContent.trim()))]")
    assert shown == ["3"] and page.locator("#batting-positions .cb-r.off").count() == 20
    assert not errors


def test_table_faces_leave_the_name_as_it_was(browser, site_url):
    page, errors = open_site(browser, site_url)
    page.evaluate(OPEN, "batting"); page.wait_for_selector("#tblBatStats .tf")
    cell = page.evaluate("() => { const c = document.querySelector('#tblBatStats tbody td'); return [c.textContent, c.querySelector('a').textContent]; }")
    assert cell[0] == cell[1]                                   # initials and photos add no words, so sorting and search still work
    page.evaluate("showMoreRows('tblBatStats')"); page.wait_for_timeout(300)
    assert page.evaluate("() => [...document.querySelectorAll('#tblBatStats tbody tr:not(.show-more-row)')].filter(r => r.offsetParent && !r.querySelector('.tf')).length") == 0
    assert not errors

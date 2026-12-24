"""The two biggest tables (every innings, every spell since 2006) draw their first rows straight away and the rest
only when someone sorts, searches or shows more: sorting and searching must still see every row."""
from conftest import open_site

TABLES = [("batting", "tblBatInnings", "batting", 4), ("bowling", "tblBowlSpells", "bowling", None)]


def _rows(page, tid):
    return page.evaluate("(t) => document.querySelectorAll('#' + t + ' tbody tr:not(.show-more-row)').length", tid)


def test_only_the_first_rows_are_drawn_until_needed(browser, site_url):
    page, errors = open_site(browser, site_url)
    for pg, tid, key, _ in TABLES:
        page.evaluate("(n) => { showPage(n); document.querySelectorAll('.page.active details.tr-more').forEach(d => { d.open = true; }); }", pg)
        page.wait_for_timeout(300)
        total = page.evaluate("(k) => getFiltered(CRICKET_DATA[k]).length", key)
        assert total > 1000 and _rows(page, tid) == 200
        # the button still counts every row, drawn or not
        assert f"of {total - 25} remaining" in page.inner_text(f"#{tid} .show-more-btn")
    assert not errors


def test_sorting_sees_every_innings(browser, site_url):
    page, errors = open_site(browser, site_url)
    page.evaluate("() => showPage('batting')")
    page.wait_for_timeout(300)
    best = page.evaluate("() => Math.max(...getFiltered(CRICKET_DATA.batting).map(r => typeof r.Runs === 'number' ? r.Runs : 0))")
    page.evaluate("() => { sortTable('tblBatInnings', 4); }")   # first tap: highest first
    top = page.evaluate("() => document.querySelector('#tblBatInnings tbody tr').cells[4].textContent")
    assert int(top) == best
    assert _rows(page, "tblBatInnings") == page.evaluate("() => getFiltered(CRICKET_DATA.batting).length")
    assert not errors


def test_search_finds_old_innings(browser, site_url):
    page, errors = open_site(browser, site_url)
    page.evaluate("() => showPage('batting')")
    page.wait_for_timeout(300)
    # someone who only batted long ago, so their innings are past the first 200 rows
    old = page.evaluate("""() => { const rows = [...getFiltered(CRICKET_DATA.batting)].sort((a, b) => a.Date < b.Date ? 1 : -1);
      const recent = new Set(rows.slice(0, 400).map(r => r.Batter)); const r = rows.slice(400).find(r => !recent.has(r.Batter)); return r ? r.Batter : null; }""")
    assert old
    page.evaluate("(q) => filterTableSearch('tblBatInnings', q)", old)
    shown = page.evaluate("() => [...document.querySelectorAll('#tblBatInnings tbody tr:not(.show-more-row)')].filter(r => r.style.display !== 'none').map(r => r.cells[3].textContent)")
    assert shown and all(n == old for n in shown)
    assert not errors


def test_show_more_keeps_going_past_the_drawn_rows(browser, site_url):
    page, errors = open_site(browser, site_url)
    page.evaluate("() => showPage('bowling')")
    page.wait_for_timeout(300)
    for _ in range(9):                                  # 25 + 9 x 25 = 250 rows, beyond the first 200 drawn
        page.evaluate("() => showMoreRows('tblBowlSpells')")
    visible = page.evaluate("() => [...document.querySelectorAll('#tblBowlSpells tbody tr:not(.show-more-row)')].filter(r => r.style.display !== 'none').length")
    assert visible == 250
    assert not errors

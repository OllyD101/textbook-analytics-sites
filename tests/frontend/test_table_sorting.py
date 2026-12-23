"""Sorting the big tables: best first on the first tap, blanks last, one-innings averages below the regulars, and by keyboard."""
import pytest
from conftest import open_site

ROWS = "t => [...document.querySelectorAll('#' + t + ' tbody tr:not(.show-more-row)')].map(r => [...r.cells].map(c => c.textContent.trim()))"


def _open(browser, site_url, name, width=1280):
    page, errors = open_site(browser, site_url, width=width)
    page.evaluate("n => { showPage(n); document.querySelectorAll('#page-' + n + ' details').forEach(d => d.open = true); }", name)
    page.wait_for_function("() => _pageDeferredPending === 0"); page.wait_for_timeout(300)
    return page, errors


def _tap(page, table, head):
    page.evaluate("([t, h]) => [...document.querySelectorAll('#' + t + ' thead th')].find(x => x.textContent.trim() === h).querySelector('button').click()", [table, head])
    return page.evaluate(ROWS, table)


def test_batting_average_best_first_then_the_other_way_with_blanks_last(browser, site_url):
    page, errors = _open(browser, site_url, "batting")
    for turn in (1, 2):
        rows = _tap(page, "tblBatStats", "Avg")
        reg = [r for r in rows if int(r[1]) >= 20 and r[4] not in ("-", "NO")]
        assert rows[:len(reg)] == reg                                         # the regulars come first, both ways
        v = [float(r[4]) for r in reg]
        assert v == sorted(v, reverse=turn == 1) and len(v) > 40
        blank = [r[4] in ("-", "NO") for r in rows]
        assert blank == sorted(blank)                                         # and people with no average last
    assert "20 or more innings first" in page.inner_text("#tblBatStatsNote")
    page.evaluate("() => { document.getElementById('batMinInnings').value = 5; renderBatStats(); }")
    assert not page.evaluate("() => document.querySelector('#tblBatStats th[aria-sort]') || document.getElementById('tblBatStatsNote')")
    rows = _tap(page, "tblBatStats", "Avg")
    v = [float(r[4]) for r in rows if r[4] not in ("-", "NO")]
    assert v == sorted(v, reverse=True)                                       # their own minimum is enough
    assert not errors


def test_strike_rate_goes_by_innings_with_balls(browser, site_url):
    page, _ = _open(browser, site_url, "batting")
    first = _tap(page, "tblBatStats", "SR")[0]
    assert first[0] == page.evaluate("() => stLB('batting', 'sr', '', '', 20)[0].name")


def test_bowling_lowest_average_and_best_figures_first(browser, site_url):
    page, _ = _open(browser, site_url, "bowling")
    rows = _tap(page, "tblBowlStats", "Avg")
    v = [float(r[5]) for r in rows if int(r[1]) >= 20 and r[5] != "-"]
    assert v == sorted(v) and rows[0][5] == f"{v[0]:.2f}"
    best = [r[9] for r in _tap(page, "tblBowlStats", "Best")]
    figs = [tuple(int(x) for x in b.split("/")) for b in best if "/" in b]
    assert figs == sorted(figs, key=lambda f: (-f[0], f[1])) and figs[0][0] == 8


def test_words_go_from_a_and_dates_newest_first(browser, site_url):
    page, _ = _open(browser, site_url, "batting")
    names = [r[0] for r in _tap(page, "tblBatStats", "Player")]
    assert names == sorted(names, key=str.lower) or names[0][0] == "A"
    page.wait_for_timeout(300)
    _tap(page, "tblBatInnings", "Runs"); page.wait_for_timeout(300)
    _tap(page, "tblBatInnings", "Date")
    d = page.evaluate("() => [...document.querySelectorAll('#tblBatInnings tbody tr:not(.show-more-row)')].slice(0, 300).map(r => _cellSortText(r.cells[0]))")
    assert d == sorted(d, reverse=True) and d[0].startswith("2026")


def test_headings_work_from_the_keyboard_and_say_so(browser, site_url):
    page, _ = _open(browser, site_url, "batting")
    page.focus("#tblBatStats thead th:nth-child(3) button")
    page.keyboard.press("Enter")
    assert page.get_attribute("#tblBatStats thead th:nth-child(3)", "aria-sort") == "descending"
    page.keyboard.press("Space")
    assert page.get_attribute("#tblBatStats thead th:nth-child(3)", "aria-sort") == "ascending"
    assert page.evaluate("() => document.querySelectorAll('#tblBatStats th[aria-sort]').length") == 1


@pytest.mark.parametrize("name,table,col", [("batting", "tblBatStats", 0), ("batting", "tblBatInnings", 3), ("bowling", "tblBowlStats", 0), ("bowling", "tblBowlSpells", 3), ("fielding", "tblFielding", 0)])
def test_a_name_opens_the_player(browser, site_url, name, table, col):
    page, errors = _open(browser, site_url, name, width=390)
    who = page.evaluate("([t, c]) => { const a = document.querySelector('#' + t + ' tbody tr').cells[c].querySelector('a'); a.click(); return a.textContent; }", [table, col])
    page.wait_for_timeout(500)
    assert page.evaluate("() => [document.querySelector('.page.active').id, document.getElementById('profileSelect').value]") == ["page-profiles", who]
    assert not errors


def test_an_innings_with_no_balls_recorded_shows_a_dash(browser, site_url):
    page, _ = _open(browser, site_url, "batting")
    page.evaluate("() => tableFull('tblBatInnings')")
    bad = [r for r in page.evaluate(ROWS, "tblBatInnings") if r[4] not in ("-", "0") and r[5] == "0"]
    assert not bad, bad[:3]

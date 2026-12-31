"""The four redrawn Awards tabs: Man of the Match by weekend, the honours board, the team in formation, and WAR's bars."""
import re

import pytest
from conftest import open_site


@pytest.fixture(scope="module")
def page(browser, site_url):
    page, errors = open_site(browser, site_url, 390, 844, touch=True)
    page.evaluate("() => { showPage('awards'); }")
    page.wait_for_function("() => DETAIL_READY && _pageDeferredPending === 0", timeout=20000)
    yield page
    assert not errors
    page.context.close()


def tab(page, t, years=("2026",), xis=()):
    page.evaluate("([t, y, x]) => { AW.who = ''; AW.weeks = 6; AW.all = false; AW.sort = 'total'; AW.board = 10; AW.war = 10; setFilters(y, x); showPage('awards'); stAwTab(t); }", [t, list(years), list(xis)])
    page.wait_for_function("() => _pageDeferredPending === 0")


def test_every_award_is_there_weekend_by_weekend(page):
    tab(page, "motm")
    while page.locator("#aw-weeks > .aw-more").count():
        page.locator("#aw-weeks > .aw-more").click()
    got = page.evaluate("() => [...document.querySelectorAll('.aw-g')].map(g => g.querySelector('b').textContent + '|' + g.querySelector('.aw-xi').textContent.slice(0, 3)).sort()")
    want = page.evaluate("() => CRICKET_DATA.motm.filter(r => r.Date.startsWith('2026')).map(r => r.MOTM + '|' + r.Team).sort()")
    assert got == want
    wk = page.locator(".aw-wk").first.inner_text()
    assert wk.startswith("12–13 September") and "Beat Beverley Town" in wk and "4/39" in wk and "9.3" in wk


def test_find_a_player_and_open_the_game(page):
    tab(page, "motm", years=())
    page.fill("#awWho", "leighton")
    names = set(page.locator(".aw-g > b").all_inner_texts())
    assert names == {"Jonny Leighton"}
    page.locator(".aw-g").first.click()
    assert page.evaluate("() => document.querySelector('.page.active').id") == "page-match"
    tab(page, "motm")
    page.fill("#awWho", "zzz")
    assert "No awards for “zzz” in 2026" in page.inner_text("#aw-weeks")


def test_most_awards_squares_match_the_number(page):
    tab(page, "motm")
    rows = page.evaluate("() => [...document.querySelectorAll('#aw-most .st-row')].map(r => [r.querySelectorAll('.aw-sq i').length, +r.querySelector('.st-v').textContent])")
    assert len(rows) == 5 and all(a == b for a, b in rows)
    page.locator("#aw-most .aw-more").click()
    assert page.locator("#aw-most .st-row").count() == int(re.search(r"(\d+) winners", page.inner_text("#aw-motm h2"))[1])


def test_the_honours_board_sorts_and_drops_the_month_for_one_xi(page):
    tab(page, "leaderboard", years=())
    for k, i in (("pos", 2), ("motm", 0), ("potm", 1)):
        page.locator(f'#tblHonours [data-k="{k}"]').click()
        v = page.evaluate("i => [...document.querySelectorAll('#tblHonours tbody tr')].map(r => +r.querySelectorAll('.aw-c')[i].textContent)", i)
        assert v == sorted(v, reverse=True) and v[0] == page.evaluate("k => Math.max(...awHonours().map(r => r[k]))", k)
    tab(page, "leaderboard", years=(), xis=("2nd",))
    assert page.locator("#tblHonours th").count() == 3 and "whole club" in page.inner_text("#aw-honours")


def test_the_team_stands_in_formation(page):
    tab(page, "season")
    team = page.evaluate("() => _seasonTeamData.xi.map(x => x.player)")
    shown = [t.split(",")[0] for t in page.evaluate("() => [...document.querySelectorAll('.aw-field button')].map(b => b.title)")]
    assert sorted(shown) == sorted(team) and len(team) == 11
    assert max(page.evaluate("() => [...document.querySelectorAll('.aw-field > div')].map(d => d.children.length)")) <= 3
    page.locator(".aw-card-b", has_text="Bowler of the Season").click()
    assert "Bowler of the Season" in page.inner_text("#lb-overlay") and "Jonny Leighton" in page.inner_text("#lb-overlay")
    page.keyboard.press("Escape")
    assert page.locator(".aw-card-s").count() == page.locator(".aw-card-b").count()


def test_wars_bars_show_the_parts(page):
    tab(page, "war")
    rows = page.evaluate("() => [...document.querySelectorAll('#aw-war [data-war]')].map(r => ({ v: r.dataset.war.split(',').map(Number), w: [...r.querySelectorAll('.aw-bar i')].map(i => parseFloat(i.style.width)) }))")
    big = max(sum(max(x, 0) for x in r["v"][:3]) for r in rows)
    for r in rows:
        for v, w in zip(r["v"], r["w"]):
            assert abs(w - 100 * max(v, 0) / big) < 1
    assert [r["v"][3] for r in rows] == sorted((r["v"][3] for r in rows), reverse=True)


@pytest.mark.parametrize("t", ["motm", "leaderboard", "season", "war"])
def test_every_season_and_xi_draws(page, t):
    for y in page.evaluate("yxYears()"):
        for x in ("1st", "2nd", "3rd"):
            tab(page, t, (y,), (x,))
            s = page.inner_text(f"#awards-{t}")
            assert s.strip() and not re.search(r"undefined|NaN|null|Infinity", s), (y, x, s[:200])
    assert page.evaluate("() => document.documentElement.scrollWidth") <= 390

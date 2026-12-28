"""This is me: the strip on Home, picking a name, and your row marked on the leaderboards."""
import pytest
from conftest import open_site

ME = "Jordan Callis"


@pytest.fixture()
def page(browser, site_url):
    pg, errors = open_site(browser, site_url, 390, 844, touch=True)
    yield pg
    assert not errors


def nums(page):
    return page.evaluate("() => [...document.querySelectorAll('#hub .me-n > span')].map(s => [s.querySelector('b').textContent, s.querySelector('small').textContent])")


def test_pick_your_name_once(page):
    page.click("#hub .me-in")
    page.fill("#meQ", "jordan cal")
    page.click(f'.me-list button[data-n="{ME}"]')
    want = page.evaluate("n => { const y = _hbSeason(), r = stLB('batting', 'runs', y, ''), i = r.findIndex(x => x.name === n); return [r[i].d, stLB('batting', 'avg', y, '', 1).find(x => x.name === n).d, _stOrd(i + 1)]; }", ME)
    assert [n[0] for n in nums(page)] == want
    page.reload()
    page.wait_for_function("() => MORE.ready && document.querySelector('#hub .me-n')")
    page.click("#hub .mestrip")
    assert page.evaluate("() => [document.querySelector('.page.active').id, document.getElementById('profileSelect').value]") == ["page-profiles", ME]
    page.click(".me-btn.on")   # not me any more: Home asks again
    page.evaluate("() => showPage('overview')")
    assert page.locator("#hub .me-ask").count() == 1


def test_not_a_player(page):
    page.click("#hub .me-x")
    assert page.locator("#hub .mestrip").count() == 0 and page.locator(".me-tag").count() == 0
    page.reload()
    page.wait_for_function("() => MORE.ready && document.querySelector('.hb-hero')")
    assert page.locator("#hub .mestrip").count() == 0


def test_a_name_no_longer_in_the_club_list_is_nobody(page):
    page.evaluate("() => meSet('Somebody Removed')")
    assert page.evaluate("() => meName()") == "" and page.locator("#hub .me-ask").count() == 1


def test_for_a_week_after_a_game_the_game_comes_first(page):
    got = page.evaluate("""n => { const rows = CRICKET_DATA.batting.filter(r => r.Batter === n && r.Dismissal !== 'DNB').sort((a, b) => a.Date < b.Date ? 1 : -1), r = rows[0], now = Date.now;
        Date.now = () => new Date(r.Date + 'T20:00:00').getTime(); const a = meNums(n); Date.now = now; return [a, r.Runs, r.Opponent.replace(/ CC$/, ''), CRICKET_DATA.bowling.some(b => b.Bowler === n && b.Date === r.Date)]; }""", "James Adams")
    line, runs, opp, _ = got
    assert line[0][1] == "v " + opp and line[0][0].startswith(str(runs)) and line[1][1].startswith("runs")


def test_everyone_has_three_numbers(page):
    bad = page.evaluate("() => clubPlayers().filter(n => { const k = meNums(n); return k.length !== 3 || k.some(x => /NaN|undefined|null/.test(x.join(' '))); })")
    assert bad == []


def test_marked_on_the_leaderboards(page):
    page.evaluate("n => { meSet(n); showPage('batting'); }", ME)
    cards = page.evaluate("""() => [...document.querySelectorAll('#st-bat .st-card')].map(c => { const r = [...c.querySelectorAll('.st-row')], m = r.filter(x => x.classList.contains('me-row'));
        return { t: c.querySelector('h3').textContent, n: m.length, name: m[0] && m[0].querySelector('.st-nm b').firstChild.textContent, rk: m[0] && +m[0].querySelector('.st-rk').textContent, pos: m[0] && r.indexOf(m[0]) + 1, gap: !!c.querySelector('.me-gap') }; })""")
    assert len(cards) == 6 and all(c["n"] == 1 and c["name"] == ME for c in cards)
    assert all(c["gap"] == (c["rk"] > 5) and (c["pos"] == c["rk"] or c["pos"] == 6) for c in cards)
    assert any(c["gap"] for c in cards) and page.locator("#st-bat .st-pod .me-tag").count() == 1
    page.evaluate("() => { showPage('awards'); showTab('awards', 'leaderboard'); }")
    page.wait_for_function("() => document.querySelectorAll('#tblMotmLeaderboard tr.me-tr').length === 1")
    page.evaluate("() => meSet('-')")
    assert page.locator(".page.active .me-tag").count() == 0


def test_the_strip_style_leaves_hessles_own_rows_alone(page):
    """The site already marks Hessle's rows with the class "me"; the strip once used the same name and stretched them."""
    page.evaluate("() => showPage('matches')")
    assert page.evaluate("() => { const e = document.querySelector('#mt2 .mt-bs.me'); return e && getComputedStyle(e).backgroundImage; }").count("repeating") == 0

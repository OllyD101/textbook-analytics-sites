"""Where a figure turns from one thing into another: 49 and 50, 99 and 100, four wickets and five, one wicket and two."""
import pytest
from conftest import open_site

DAYS = []


def _add(rel, d):
    """Someone made up, with a score either side of every line"""
    if rel == "data.json":
        ms = [m for m in d["matches"] if m["k8"].startswith("2026") and m["k33"] == "1st"][:7]
        DAYS[:] = [m["k8"] for m in ms]
        for m, runs, wk in zip(ms, (49, 50, 99, 100, 0, 101, 30), (4, 5, 6, 0, 1, 2, 3)):
            base = {"Date": m["k8"], "Team": "1st", "Opponent": m["k22"]}
            d["batting"].append({**base, "Batter": "Zed Edge", "Runs": runs, "Balls": 100, "Dismissal": "Bowled", "Pos": 5, "4s": 1, "6s": 1})
            d["bowling"].append({**base, "Bowler": "Zed Edge", "Overs": 5.3, "Runs": 20, "Wickets": wk, "Maidens": 0})
    return d


@pytest.fixture(scope="module")
def page(browser, site_url):
    page, errors = open_site(browser, site_url, 390, 844, touch=True, data=_add)
    yield page
    assert not errors
    page.context.close()


def test_fifties_hundreds_and_five_fors(page):
    lb = lambda cat, k: page.evaluate("([c, k]) => { const r = stLB(c, k, '', '').find(r => r.name === 'Zed Edge'); return r ? r.v : 0; }", [cat, k])
    assert (lb("batting", "fifties"), lb("batting", "fiftyplus"), lb("batting", "hundreds")) == (2, 4, 2)
    assert lb("bowling", "fivewkts") == 2
    a = page.evaluate("(({ h50, h100, w5, w3, wk, runs, ducks, balls }) => ({ h50, h100, w5, w3, wk, runs, ducks, balls }))(_pf2Cache().all['Zed Edge'])")
    assert a == {"h50": 2, "h100": 2, "w5": 2, "w3": 4, "wk": 21, "runs": 429, "ducks": 1, "balls": 231}
    q = page.evaluate("(a => [a.f50, a.f100, a.dk, a.br, a.w])(qxTally({ only: new Set(['Zed Edge']) })[0])")
    assert q == [4, 2, 1, 429, 21]                                                                      # search's "scores of 50 or more" counts the hundreds


def test_the_batting_table_agrees(page):
    row = page.evaluate("Object.values(computeBatStats(CRICKET_DATA.batting)).find(r => r.name === 'Zed Edge')")
    assert (row["fifties"], row["hundreds"], row["runs"]) == (2, 2, 429)


def margin(m):
    us, th, wl, wt, bat = m["Runs Scored"], m["Runs Conceded"], m["Wickets Lost"], m["Wickets Taken"], m["Bat/Field First"] == "Bat"
    if m["Result"] not in "WL" or us is None or th is None:
        return None
    won = m["Result"] == "W"
    n, w = (abs(us - th), "run") if bat == won else (10 - (wt if bat else wl), "wicket")
    if (us > th) != won or n == 0:
        return None
    return f"{'Won' if won else 'Lost'} by {n} {w}{'' if n == 1 else 's'}"


def test_every_margin_on_record(page):
    """Runs when the side batting first wins, wickets in hand when the chasers do. Worked out again here for all of them."""
    n = 0
    for m, text in page.evaluate("CRICKET_DATA.matches.map(m => [m, resultText(m)])"):
        want = margin(m)
        if want and m.get("Wickets Lost") is not None and m.get("Wickets Taken") is not None:
            n += 1
            assert text == want, m
    assert n > 700


def test_a_league_margin(page):
    js = """([a, b, first]) => _lgMargin({ h: '1', a: '2', inn: first === 'h' ? [{ t: '1', r: a[0], w: a[1] }, { t: '2', r: b[0], w: b[1] }] : [{ t: '2', r: b[0], w: b[1] }, { t: '1', r: a[0], w: a[1] }] }, 'h')"""
    assert page.evaluate(js, [[200, 6], [150, 10], "h"]) == "by 50 runs" and page.evaluate(js, [[151, 6], [150, 10], "h"]) == "by 1 run"
    assert page.evaluate(js, [[151, 6], [150, 10], "a"]) == "by 4 wickets" and page.evaluate(js, [[151, 9], [150, 10], "a"]) == "by 1 wicket"
    assert page.evaluate(js, [[140, 6], [150, 10], "a"]) == ""                                          # the scores don't show the win


def test_won_lost_and_tied_sit_in_their_own_columns(page):
    """Every row of our tables: won + lost + tied never comes to more than played, and the page shows the file's numbers."""
    page.evaluate("showPage('league')")
    page.wait_for_selector(".lgt-r .lgt-pts")
    rows = page.evaluate("_lgRows('1st', _lgCur()).map(r => [r.P, r.W, r.L, r.T || 0, r.pts])")
    assert rows and all(p >= w + l + t for p, w, l, t, _ in rows)
    shown = page.evaluate("[...document.querySelectorAll('.lgt-r:not(.lgt-h)')].slice(0, 12).map(r => [2, 3, r.children.length - 1].map(i => +r.children[i].textContent))")
    assert shown == [[r[0], r[1], r[4]] for r in rows][:len(shown)] and len(shown) >= 8

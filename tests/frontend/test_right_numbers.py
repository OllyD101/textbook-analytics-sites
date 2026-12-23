"""Figures the December 2026 review found wrong, checked against sums done here from the raw rows."""
import collections
import json
from conftest import data_file, open_site


def test_league_wickets_are_every_wicket_on_every_scorecard(browser, site_url):
    page, errors = open_site(browser, site_url)
    for xi in ("1st", "2nd", "3rd"):
        want = collections.Counter()
        for g in json.loads(data_file(f"league/2026-{xi}.json").read_text(encoding="utf-8"))["games"]:
            for i in ([] if g.get("nosc") else g.get("inn") or []):
                for b in i.get("bowl") or []:
                    if b[1]:
                        want[str(b[1])] += b[5] or 0
        got = page.evaluate("async xi => lgLeaderStats([await lgFile('2026', xi)]).map(p => [String(p.id), p.wkts])", xi)
        assert {k: v for k, v in got if v} == {k: v for k, v in want.items() if v}, xi
    assert not errors


def _overs(o):
    whole, _, part = str(o or 0).partition(".")
    return int(whole or 0) + int(part or 0) / 6


def test_run_rates_use_only_games_with_overs(browser, site_url):
    page, _ = open_site(browser, site_url)
    M = page.evaluate("() => CRICKET_DATA.matches.map(m => [m.Date.slice(0, 4), m['Runs Scored'], m['Overs Batted'], m['Runs Conceded'], m['Overs Bowled']])")
    page.evaluate("() => showPage('trends')"); page.wait_for_function("() => _pageDeferredPending === 0"); page.wait_for_timeout(300)
    page.evaluate("() => renderNRR()")
    rows = page.evaluate("() => [...document.querySelectorAll('#tblNRR tbody tr')].map(r => [...r.cells].map(c => c.textContent.trim()))")
    for r in rows:
        g = [m for m in M if m[0] == r[0] and _overs(m[2]) and _overs(m[4])]
        assert int(r[1]) == len(g)
        assert abs(float(r[4]) - sum(m[1] or 0 for m in g) / sum(_overs(m[2]) for m in g)) < .002, r
        assert abs(float(r[7]) - sum(m[3] or 0 for m in g) / sum(_overs(m[4]) for m in g)) < .002, r
        assert 2 < float(r[4]) < 7, r                         # 2007 used to say 11.7 an over
    assert "both sides’ overs recorded" in page.evaluate("() => document.getElementById('tr-nrr').textContent")


def test_a_strike_rate_needs_enough_innings_with_balls_recorded(browser, site_url):
    page, _ = open_site(browser, site_url)
    rows = page.evaluate("""() => stLB('batting', 'sr', '', '', 20).map(r => ({ name: r.name, c: r.c, d: r.d,
        real: CRICKET_DATA.batting.filter(b => b.Batter === r.name && b.Dismissal !== 'DNB' && realBalls(b)) .map(b => [b.Runs || 0, b.Balls]) }))""")
    assert len(rows) > 5
    for r in rows:
        assert r["c"] == len(r["real"]) >= 20, r["name"]
        assert r["d"] == f"{sum(x[0] for x in r['real']) / sum(x[1] for x in r['real']) * 100:.1f}", r["name"]
    page.evaluate("() => stSQ('batting', 'sr', '', '', '20')"); page.wait_for_timeout(600)
    lb = page.evaluate("() => window._SQ_LB_ALL.map(r => [r.name, r.count])")
    assert dict(lb) == {r["name"]: r["c"] for r in rows}

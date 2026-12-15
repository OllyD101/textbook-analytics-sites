"""Stat Query: Partnerships. Hessle partnerships from games with full scorecards, as leaderboards, by season, by opponent
and as a list of every stand, with the usual filters plus the wicket."""
from conftest import open_site

ROWS = "() => [...document.querySelectorAll('#sqx .sqx-tbl .sqx-tr:not(.sqx-th)')].map(r => [...r.children].map(c => c.innerText.trim().split('\\n').pop()))"


def _open(browser, site_url, **kw):
    page, errors = open_site(browser, site_url, **kw)
    page.evaluate("() => _loadDetailData()")
    page.wait_for_function("() => DETAIL_READY && (CRICKET_DATA.partnerships || []).length", timeout=30000)
    page.evaluate("() => showPage('statquery')")
    page.wait_for_selector("#sqx .sqx-main", timeout=30000)
    page.evaluate("() => { sqxReset(); sqxSet('sq-category', 'partnerships'); }")
    return page, errors


def _pairs(page):
    """runs, stands, completed and best per pair, worked out here from the rows"""
    return page.evaluate("""() => { const t = {}; sqPartnershipRows().forEach(r => { const a = t[r.Pair] = t[r.Pair] || { runs: 0, n: 0, done: 0, best: -1, bestUn: false };
      a.runs += r.Runs || 0; a.n++; if (!r.Unbroken) a.done++; if ((r.Runs || 0) > a.best) { a.best = r.Runs || 0; a.bestUn = !!r.Unbroken; } }); return t; }""")


def test_rows_are_normalised(browser, site_url):
    page, errors = _open(browser, site_url)
    chk = page.evaluate("""() => { const rows = sqPartnershipRows(), raw = CRICKET_DATA.partnerships.filter(r => !NOT_PLAYERS.has(r.Batter1) && !NOT_PLAYERS.has(r.Batter2));
      return { n: rows.length, raw: raw.length,
        badPair: rows.filter(r => r.Pair !== [r.Batter1, r.Batter2].sort().join(' & ')).length,
        badInn: rows.filter(r => r.Innings !== 1 && r.Innings !== 2).length,
        badHA: rows.filter(r => r['Home/Away'] !== 'Home' && r['Home/Away'] !== 'Away').length,
        np: rows.filter(r => NOT_PLAYERS.has(r.Batter1) || NOT_PLAYERS.has(r.Batter2)).length }; }""")
    assert chk["n"] == chk["raw"] and chk["n"] > 1000
    assert chk["badPair"] == 0 and chk["badInn"] == 0 and chk["badHA"] == 0 and chk["np"] == 0
    assert not errors


def test_runs_together_leaderboard(browser, site_url):
    page, errors = _open(browser, site_url)
    t = _pairs(page)
    top = max(t.items(), key=lambda kv: kv[1]["runs"])
    row = page.evaluate(ROWS)[0]
    assert row[1] == top[0] and int(row[2]) == top[1]["runs"] and int(row[3]) == top[1]["n"]
    assert page.evaluate("() => document.querySelector('#sq-thead th:nth-child(4)').textContent") == "Stands"
    assert not errors


def test_average_stand_uses_completed_stands(browser, site_url):
    page, errors = _open(browser, site_url)
    page.evaluate("() => sqxSet('sq-measure', 'avg')")
    t = _pairs(page)
    rows = page.evaluate(ROWS)
    assert rows and all(int(r[3]) >= 10 for r in rows)
    a = t[rows[0][1]]
    assert float(rows[0][2]) == round(a["runs"] / a["done"], 1)
    page.evaluate("() => sqxSet('sq-min', '1')")
    names = [r["name"] for r in page.evaluate("() => _SQ_LB_ALL")]
    assert not [n for n, a in t.items() if a["done"] == 0 and n in names]        # only unbroken stands: no average
    assert not errors


def test_highest_stand_marks_unbroken(browser, site_url):
    page, errors = _open(browser, site_url)
    page.evaluate("() => sqxSet('sq-measure', 'highest')")
    t = _pairs(page)
    row = page.evaluate(ROWS)[0]
    a = t[row[1]]
    assert row[2] == str(a["best"]) + ("*" if a["bestUn"] else "")
    assert a["best"] == max(x["best"] for x in t.values())
    assert not errors


def test_wicket_and_player_filters(browser, site_url):
    page, errors = _open(browser, site_url)
    page.evaluate("() => { sqxMode('list'); sqxSet('sq-wicket', '1'); }")
    wk = page.evaluate("() => _SQ_LIST.rows.map(r => r.Wicket)")
    assert wk and set(wk) == {1}
    pair = page.evaluate("() => sqPartnershipRows()[0]")
    page.evaluate("(p) => { sqxSet('sq-wicket', ''); sqxSet('sq-player', p); }", pair["Batter1"])
    assert all(pair["Batter1"] in (r["Batter1"], r["Batter2"]) for r in page.evaluate("() => _SQ_LIST.rows"))
    page.evaluate("(p) => sqxSet('sq-player', p)", pair["Pair"])
    got = page.evaluate("() => _SQ_LIST.rows.map(r => r.Pair)")
    assert got and set(got) == {pair["Pair"]}
    assert not errors


def test_site_year_filter_applies(browser, site_url):
    page, errors = _open(browser, site_url)
    page.evaluate("() => { setFilters(['2024'], []); sqxMode('list'); }")
    dates = page.evaluate("() => _SQ_LIST.rows.map(r => r.Date)")
    assert dates and all(d.startswith("2024") for d in dates)
    assert not errors


def test_before_detail_loads(browser, site_url):
    page, errors = open_site(browser, site_url)
    page.evaluate("() => _loadDetailData()")
    page.wait_for_function("() => DETAIL_READY && (CRICKET_DATA.partnerships || []).length", timeout=30000)
    page.evaluate("""() => { window.__keep = CRICKET_DATA.partnerships; CRICKET_DATA.partnerships = []; DETAIL_READY = false;
      window.__asked = 0; window._loadDetailData = async () => { window.__asked++; }; }""")
    page.evaluate("() => { showPage('statquery'); sqxReset(); sqxSet('sq-category', 'partnerships'); }")
    page.wait_for_selector("#sqx .sqx-main", timeout=30000)
    assert "Loading scorecards" in page.inner_text("#sqx .sqx-main") and page.evaluate("() => window.__asked") >= 1
    page.evaluate("() => { CRICKET_DATA.partnerships = window.__keep || []; DETAIL_READY = true; runStatQuery(); }")
    assert page.evaluate(ROWS)
    assert not errors

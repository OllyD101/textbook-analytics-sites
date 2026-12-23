"""Stat Query: Partnerships. Hessle partnerships from games with full scorecards, as leaderboards, by season, by opponent
and as a list of every stand, with the usual filters plus the wicket."""
from conftest import open_site

ROWS = "() => [...document.querySelectorAll('#sqx .sqx-tbl .sqx-tr:not(.sqx-th)')].map(r => [...r.children].map(c => { const t = c.querySelector('[title]'); return t ? t.title : c.innerText.trim().split('\\n').pop(); }))"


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


# ── Task 2: the page

HEADS = "() => [...document.querySelectorAll('#sqx .sqx-th > span')].map(s => s.textContent.replace(/[▲▼]/g, '').trim())"
NOTE = "games whose scorecards show when each wicket fell (mostly 2017 onwards)."


def test_partnerships_tab_on_screen(browser, site_url):
    page, errors = _open(browser, site_url)
    assert page.locator('#sqx [data-set="sq-category"][data-v="partnerships"]').count() == 1
    assert page.inner_text("#sqx h1").strip() == "Most runs together"
    assert page.evaluate(HEADS)[1:] == ["Pair", "Runs", "Stands", "Per stand"]
    assert NOTE in page.inner_text("#sqx .sqx-main")
    # a pair row shows both players' faces
    assert page.locator("#sqx .sqx-tbl .sqx-tr:not(.sqx-th)").first.locator(".hb-face").count() == 2
    assert not errors


def test_drill_into_pair(browser, site_url):
    page, errors = _open(browser, site_url)
    page.locator("#sqx .sqx-tbl .sqx-tr:not(.sqx-th)").first.click()
    assert " & " in page.evaluate("() => _sqv('sq-player')")
    assert page.evaluate("() => _sqv('sq-groupby')") == "season"
    assert page.locator("#sqx .sqx-chart .sqx-bar").count() > 0
    assert page.locator("#sqx .sqx-who .hb-face").count() == 2
    assert NOTE in page.inner_text("#sqx .sqx-main")
    assert not errors


def test_every_stand_list(browser, site_url):
    page, errors = _open(browser, site_url)
    tab = page.locator('#sqx [data-mode="list"]')
    assert tab.inner_text().strip() == "Every stand"
    tab.click()
    assert page.inner_text("#sqx h1").startswith("Every stand")
    first = page.locator("#sqx .sqx-li").first
    txt = first.inner_text()
    assert " & " in txt and "wkt" in txt
    assert NOTE in page.inner_text("#sqx .sqx-main")
    page.evaluate("() => { window.__mc = null; window.openMatchCentre = function() { window.__mc = [...arguments]; }; }")
    first.click()
    mc = page.evaluate("() => window.__mc")
    assert mc and mc[0] and mc[1]
    assert not errors


def test_wicket_select_replaces_position(browser, site_url):
    page, errors = _open(browser, site_url)
    assert page.locator('#sqx select[data-sel="sq-wicket"]').count() == 1
    assert page.locator('#sqx select[data-sel="sq-position"]').count() == 0
    page.select_option('#sqx select[data-sel="sq-wicket"]', "1")
    assert page.evaluate("() => _sqv('sq-wicket')") == "1"
    assert "1st wicket" in page.inner_text("#sqx .sqx-head p")
    page.evaluate("() => sqxSet('sq-category', 'batting')")
    assert page.locator('#sqx select[data-sel="sq-wicket"]').count() == 0
    assert not errors


def test_partnerships_fit_a_phone(browser, site_url):
    page, errors = _open(browser, site_url, width=390, height=844)
    over = """() => { const W = document.documentElement.clientWidth;
      return [...document.querySelectorAll('#sqx *')].filter(e => { const r = e.getBoundingClientRect(); if (!r.width || r.right <= W + 1) return false;
        for (let p = e.parentElement; p && p.id !== 'sqx'; p = p.parentElement) { const s = getComputedStyle(p); if (/(auto|scroll|hidden)/.test(s.overflowX)) return false; } return true; })
        .map(e => e.tagName + '.' + e.className).slice(0, 3); }"""
    for mode in ["player", "season", "opponent", "list"]:
        page.evaluate(f"() => sqxMode('{mode}')")
        assert page.evaluate(over) == [], mode
    page.evaluate("() => sqxMode('player')")
    page.locator("#sqx .sqx-tbl .sqx-tr:not(.sqx-th)").first.click()
    assert page.evaluate(over) == [], "drilled"
    assert not errors


# ── Task 3: the Ask box

def test_ask_partnerships(browser, site_url):
    page, errors = _open(browser, site_url)
    got = page.evaluate("""() => ['highest partnership for the 1st wicket', 'most runs together since 2020', 'opening stands',
        'most fifty partnerships for the 2nd xi', 'biggest stand for the third wicket']
      .map(t => { const q = askParse(t); return { c: q.category, m: q.measure, w: q.wicket || '', yf: q.yearfrom || '', team: q.team || '', pos: q.position || '', chips: askChips(q) }; })""")
    hi, rt, op, fifty, third = got
    assert (hi["c"], hi["m"], hi["w"], hi["team"]) == ("partnerships", "highest", "1", "")
    assert "Wicket" in hi["chips"] and "1st" in hi["chips"]
    assert (rt["c"], rt["m"], rt["yf"]) == ("partnerships", "runs", "2020")
    assert (op["c"], op["m"], op["w"], op["pos"]) == ("partnerships", "stands", "1", "")
    assert (fifty["c"], fifty["m"], fifty["team"]) == ("partnerships", "fifty", "2nd")
    assert (third["m"], third["w"]) == ("highest", "3")
    # asking sets the page: category, measure and wicket
    page.evaluate("() => { document.getElementById('sqxQ').value = 'highest partnership for the 1st wicket'; sqxAsk(); }")
    assert page.evaluate("() => [_sqv('sq-category'), _sqv('sq-measure'), _sqv('sq-wicket')]") == ["partnerships", "highest", "1"]
    assert page.locator("#sqx .sqx-tbl .sqx-tr:not(.sqx-th)").count() > 0
    assert not errors


# ── Final review fixes

def _held_detail(page):
    """hold the real data-detail.json request until release() is called"""
    held = []
    page.route("**/data-detail.json", lambda r: held.append(r))
    return held


def test_partnerships_fill_in_when_the_real_scorecards_arrive(browser, site_url):
    page, errors = open_site(browser, site_url)
    held = _held_detail(page)
    page.evaluate("() => showPage('statquery')")
    page.wait_for_selector("#sqx .sqx-main", timeout=30000)
    page.evaluate("() => { sqxReset(); sqxSet('sq-category', 'partnerships'); }")
    page.wait_for_function("() => true")
    assert "Loading scorecards" in page.inner_text("#sqx .sqx-main")
    for _ in range(50):
        if held: break
        page.wait_for_timeout(100)
    assert held, "the page never asked for the scorecards"
    for r in held: r.continue_()
    page.wait_for_function("() => document.querySelectorAll('#sqx .sqx-tbl .sqx-tr:not(.sqx-th)').length > 0", timeout=30000)
    assert "Loading scorecards" not in page.inner_text("#sqx .sqx-main")
    assert not errors


def test_ask_fills_in_when_the_real_scorecards_arrive(browser, site_url):
    page, errors = open_site(browser, site_url)
    held = _held_detail(page)
    page.evaluate("() => showPage('statquery')")
    page.wait_for_selector("#sqx .sqx-main", timeout=30000)
    page.evaluate("() => { document.getElementById('sqxQ').value = 'highest partnership for the 1st wicket'; sqxAsk(); }")
    for _ in range(50):
        if held: break
        page.wait_for_timeout(100)
    assert held
    for r in held: r.continue_()
    page.wait_for_function("() => document.querySelectorAll('#sqx .sqx-tbl .sqx-tr:not(.sqx-th)').length > 0", timeout=30000)
    assert "Loading scorecards" not in page.inner_text("#sqx .sqx-main")
    assert not errors


def test_war_after_partnerships_while_loading_is_not_loading(browser, site_url):
    page, errors = open_site(browser, site_url)
    _held_detail(page)
    page.evaluate("() => showPage('statquery')")
    page.wait_for_selector("#sqx .sqx-main", timeout=30000)
    page.evaluate("() => { sqxReset(); sqxSet('sq-category', 'partnerships'); sqxSet('sq-category', 'war'); }")
    assert "Loading scorecards" not in page.inner_text("#sqx .sqx-main")
    assert page.locator("#sqx .sqx-tbl .sqx-tr:not(.sqx-th)").count() > 0
    assert not errors


def test_ask_for_one_players_partnerships_names_the_leading_pair(browser, site_url):
    page, errors = _open(browser, site_url)
    page.evaluate("() => { document.getElementById('sqxQ').value = 'most runs together for james adams'; sqxAsk(); }")
    ans = page.inner_text("#askAnswer") if page.locator("#askAnswer").count() else ""
    assert " & " in ans and "leads with" in ans
    assert not ans.startswith("James Adams:")
    assert not errors


def test_ask_opening_partnership_keeps_the_measure(browser, site_url):
    page, errors = _open(browser, site_url)
    got = page.evaluate("""() => ['highest opening partnership', 'average opening partnership', 'biggest opening stands since 2020', 'best opening stand']
      .map(t => { const q = askParse(t); return [q.category, q.measure, q.wicket || '']; })""")
    assert got == [["partnerships", "highest", "1"], ["partnerships", "avg", "1"], ["partnerships", "highest", "1"], ["partnerships", "highest", "1"]]
    assert not errors


def test_leaving_partnerships_clears_a_pair_from_the_player_filter(browser, site_url):
    page, errors = _open(browser, site_url)
    page.locator("#sqx .sqx-tbl .sqx-tr:not(.sqx-th)").first.click()
    assert " & " in page.evaluate("() => _sqv('sq-player')")
    page.evaluate("() => sqxSet('sq-category', 'batting')")
    assert page.evaluate("() => _sqv('sq-player')") == ""
    assert "No results" not in page.inner_text("#sqx .sqx-main")
    assert not errors

"""Stat Query: balls faced and golden ducks, counted only from innings with a real ball count."""
from conftest import open_site

NOTE = "Balls are only fully recorded from 2025 (most innings from 2021, few before 2017)."
HEADS = "() => [...document.querySelectorAll('#sqx .sqx-th > span')].map(s => s.textContent.replace(/[▲▼]/g, '').trim())"


def _open(browser, site_url, **kw):
    page, errors = open_site(browser, site_url, **kw)
    page.evaluate("() => showPage('statquery')")
    page.wait_for_selector("#sqx .sqx-main", timeout=30000)
    page.evaluate("() => sqxReset()")
    return page, errors


def _truth(page, golden=False):
    """per batter: [value, innings with real balls]"""
    return page.evaluate("""(golden) => { const t = {}; CRICKET_DATA.batting.forEach(r => { if (!realBalls(r) || NOT_PLAYERS.has(r.Batter)) return;
        const a = t[r.Batter] = t[r.Batter] || [0, 0]; a[1]++;
        if (golden) { if (r.Runs === 0 && r.Balls === 1 && !/not out/i.test(r.Dismissal || '')) a[0]++; } else a[0] += r.Balls; });
      return t; }""", golden)


def test_balls_faced_leaderboard(browser, site_url):
    page, errors = _open(browser, site_url)
    page.evaluate("() => sqxSet('sq-measure', 'balls')")
    t = _truth(page)
    best = max(t.items(), key=lambda kv: kv[1][0])
    top = page.evaluate("() => _SQ_LB_ALL[0]")
    assert top["name"] == best[0] and int(top["value"]) == best[1][0] and int(top["count"]) == best[1][1]
    heads = page.evaluate(HEADS)
    assert heads[-2:] == ["Innings", "Balls per inns"]
    assert NOTE in page.inner_text("#sqx .sqx-main")
    assert not errors


def test_golden_ducks_leaderboard_and_list(browser, site_url):
    page, errors = _open(browser, site_url)
    page.evaluate("() => sqxSet('sq-measure', 'goldenducks')")
    t = _truth(page, golden=True)
    assert int(page.evaluate("() => _SQ_LB_ALL[0].value")) == max(v[0] for v in t.values())
    assert NOTE in page.inner_text("#sqx .sqx-main")
    page.evaluate("() => sqxMode('list')")
    rows = page.evaluate("() => _SQ_LIST.rows.map(r => [r.Runs, r.Balls, r.Date, r.Dismissal, !!r.BallsEstimated])")
    assert rows and all(r[0] == 0 and r[1] == 1 and not r[4] and "not out" not in (r[3] or "").lower() for r in rows)
    dates = [r[2] for r in rows]
    assert dates == sorted(dates, reverse=True)
    assert NOTE in page.inner_text("#sqx .sqx-main")
    assert not errors


def test_balls_faced_list_longest_first(browser, site_url):
    page, errors = _open(browser, site_url)
    page.evaluate("() => { sqxSet('sq-measure', 'balls'); sqxMode('list'); }")
    rows = page.evaluate("() => _SQ_LIST.rows.map(r => [r.Balls, realBalls(r)])")
    assert rows and all(r[1] for r in rows)
    balls = [r[0] for r in rows]
    assert balls == sorted(balls, reverse=True)
    assert not errors


def test_no_zero_ball_players(browser, site_url):
    page, errors = _open(browser, site_url)
    page.evaluate("() => sqxSet('sq-measure', 'balls')")
    assert page.evaluate("() => _SQ_LB_ALL.filter(r => !(+r.value > 0)).length") == 0
    assert not errors


def test_old_season_filter(browser, site_url):
    page, errors = _open(browser, site_url)
    page.evaluate("() => { setFilters(['2010'], []); sqxSet('sq-measure', 'balls'); }")
    main = page.inner_text("#sqx .sqx-main")
    assert NOTE in main
    assert page.locator("#sqx .sqx-tbl .sqx-tr:not(.sqx-th)").count() > 0 or "No results" in main
    assert not errors


def test_flag_does_not_leak(browser, site_url):
    page, errors = _open(browser, site_url)
    page.evaluate("() => sqxSet('sq-measure', 'innings')")
    fresh = page.evaluate("() => _SQ_LB_ALL[0].value")
    page.evaluate("() => { sqxSet('sq-measure', 'balls'); sqxSet('sq-measure', 'innings'); }")
    assert page.evaluate("() => _SQ_LB_ALL[0].value") == fresh
    assert NOTE not in page.inner_text("#sqx .sqx-main")
    assert not errors


def test_fits_a_phone(browser, site_url):
    page, errors = _open(browser, site_url, width=390, height=844)
    over = """() => { const W = document.documentElement.clientWidth;
      return [...document.querySelectorAll('#sqx *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > W + 1; }).map(e => e.className).slice(0, 3); }"""
    for m in ["balls", "goldenducks"]:
        page.evaluate(f"() => sqxSet('sq-measure', '{m}')")
        assert page.evaluate(over) == [], m
    assert not errors


# ── Task 2: the Ask box

def test_ask_balls_and_golden_ducks(browser, site_url):
    page, errors = _open(browser, site_url)
    got = page.evaluate("""() => ['most golden ducks', 'first-ball ducks since 2020', 'most balls faced for the 2nd xi', 'longest innings', 'most ducks']
      .map(t => { const q = askParse(t); return { m: q.measure, yf: q.yearfrom || '', team: q.team || '', view: q.view || '' }; })""")
    gd, fb, bf, li, du = got
    assert gd["m"] == "goldenducks"
    assert (fb["m"], fb["yf"]) == ("goldenducks", "2020")
    assert (bf["m"], bf["team"]) == ("balls", "2nd")
    assert (li["m"], li["view"]) == ("balls", "list")
    assert du["m"] == "ducks"
    page.evaluate("() => { document.getElementById('sqxQ').value = 'most golden ducks'; sqxAsk(); }")
    assert page.evaluate("() => _sqv('sq-measure')") == "goldenducks"
    assert NOTE in page.inner_text("#sqx .sqx-main")
    assert not errors


# ── Final review fixes

def test_reset_goes_back_to_total_runs(browser, site_url):
    page, errors = _open(browser, site_url)
    page.evaluate("() => { sqxSet('sq-category', 'bowling'); sqxSet('sq-measure', 'avg'); sqxReset(); }")
    assert page.evaluate("() => [_sqv('sq-category'), _sqv('sq-measure')]") == ["batting", "runs"]
    page.evaluate("() => { sqxSet('sq-measure', 'balls'); sqxReset(); }")
    assert page.evaluate("() => _sqv('sq-measure')") == "runs"
    assert not errors


def test_ask_balls_phrases_fully_understood(browser, site_url):
    page, errors = _open(browser, site_url)
    got = page.evaluate("""() => ['most balls faced', 'most balls faced since 2025 min 20 innings', 'most balls bowled', '1st ball ducks']
      .map(t => { const q = askParse(t); return [q.category, q.measure, q.unknown, q.team || '']; })""")
    assert got[0][:3] == ["batting", "balls", []]
    assert got[1][:3] == ["batting", "balls", []]
    assert got[2][0] == "bowling"
    assert got[3] == ["batting", "goldenducks", [], ""]
    assert not errors


def test_golden_ducks_leaderboard_has_no_zero_rows(browser, site_url):
    page, errors = _open(browser, site_url)
    for yrs in (["2010"], ["2025"], []):
        page.evaluate("(y) => { setFilters(y, []); sqxSet('sq-measure', 'goldenducks'); runStatQuery(); }", yrs)
        assert page.evaluate("() => (_SQ_LB_ALL || []).filter(r => +r.value === 0).length") == 0, yrs
        assert "Paul Leeman 0" not in page.inner_text("#sqx .sqx-main")
    assert not errors

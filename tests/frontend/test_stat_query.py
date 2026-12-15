"""Stat Query page: WAR shows real WAR, filters survive changing tab, every column sorts over every player,
fielding counts games like the rest of the site, the Ask box doesn't mangle a question, and it fits a phone."""
from conftest import open_site

STATE = "() => Object.fromEntries(['sq-category','sq-view','sq-measure','sq-groupby','sq-team','sq-yearfrom','sq-yearto','sq-min','sq-player'].map(k => [k, _sqv(k)]))"
ROWS = "() => [...document.querySelectorAll('#sqx .sqx-tbl .sqx-tr:not(.sqx-th)')].map(r => [...r.children].map(c => c.innerText.trim().split('\\n').pop()))"


def _open(browser, site_url, **kw):
    page, errors = open_site(browser, site_url, **kw)
    page.evaluate("() => showPage('statquery')")
    page.wait_for_selector("#sqx .sqx-main", timeout=30000)
    page.evaluate("() => sqxReset()")
    return page, errors


def _war_truth(page, comp="total"):
    """WAR per player over all seasons and XIs, worked out the way the WAR page does it"""
    return page.evaluate("""(comp) => { const yrs = [...new Set(CRICKET_DATA.matches.map(m => m.Date.slice(0, 4)))], teams = TEAMS.slice(), RPW = getWarRPW(), t = {};
      yrs.forEach(y => teams.forEach(tm => { const s = computeWarForScope(y, tm); Object.keys(s.perPlayer).forEach(p => { const e = s.perPlayer[p];
        t[p] = (t[p] || 0) + (comp === 'total' ? (e.bRAR || 0) + (e.bwRAR || 0) + (e.fRAR || 0) : (e[comp] || 0)); }); }));
      return Object.entries(t).map(([p, v]) => [p, (v / RPW).toFixed(2)]).sort((a, b) => b[1] - a[1]); }""", comp)


# ── 1. WAR
def test_war_shows_war_not_the_last_table(browser, site_url):
    page, errors = _open(browser, site_url)
    page.evaluate("() => sqxSet('sq-category', 'war')")
    truth = _war_truth(page)
    rows = page.evaluate(ROWS)
    assert rows[0][1] == truth[0][0] and rows[0][2] == truth[0][1]
    assert page.inner_text("#sqx h1") == "Most WAR"
    page.evaluate("() => sqxSet('sq-measure', 'warbat')")
    assert page.evaluate(ROWS)[0][2] == _war_truth(page, "bRAR")[0][1] and page.inner_text("#sqx h1") == "Most batting WAR"
    assert not errors


def test_war_has_no_by_opponent_and_a_player_by_season_charts_each_year(browser, site_url):
    page, errors = _open(browser, site_url)
    page.evaluate("() => sqxSet('sq-category', 'war')")
    assert page.locator('#sqx [data-mode="opponent"]').count() == 0
    # someone outside the top 25 still has their own WAR by season
    p26 = _war_truth(page)[30][0]
    page.evaluate("(p) => sqxDrill(p)", p26)
    years = page.evaluate("() => [...document.querySelectorAll('#sqx .sqx-bar')].map(g => g.dataset.year)")
    rows = page.evaluate(ROWS)
    assert years and len(rows) == len(set(r[1] for r in rows))          # one row per season, across all XIs
    assert not errors


def test_choosing_war_from_by_opponent_shows_the_leaderboard(browser, site_url):
    page, errors = _open(browser, site_url)
    page.evaluate("() => { sqxMode('opponent'); sqxSet('sq-category', 'war'); }")
    assert page.evaluate("() => _sqv('sq-groupby')") == "player"
    assert not errors


# ── 2. filters across tabs
def test_every_innings_tab_gives_back_the_measure_and_minimum(browser, site_url):
    page, errors = _open(browser, site_url)
    page.evaluate("() => { sqxSet('sq-measure', 'avg'); sqxSet('sq-team', '1st'); sqxSet('sq-min', '5'); }")
    before = page.evaluate(STATE)
    page.evaluate("() => sqxMode('list')")
    assert page.evaluate("() => _sqv('sq-view')") == "list"
    page.evaluate("() => sqxMode('player')")
    assert page.evaluate(STATE) == before
    assert not errors


def test_an_average_never_ranks_with_no_minimum(browser, site_url):
    page, errors = _open(browser, site_url)
    page.evaluate("() => { sqxSet('sq-measure', 'avg'); sqxSet('sq-min', ''); }")
    assert page.evaluate("() => _sqv('sq-min')") == "10"
    assert all(int(r[3]) >= 10 for r in page.evaluate(ROWS))
    assert not errors


def test_tapping_the_category_you_are_on_changes_nothing(browser, site_url):
    page, errors = _open(browser, site_url)
    page.evaluate("() => sqxSet('sq-measure', 'sixes')")
    page.locator('#sqx [data-set="sq-category"][data-v="batting"]').first.click()
    assert page.evaluate("() => _sqv('sq-measure')") == "sixes"
    assert not errors


# ── 3. sorting
def test_every_column_sorts_over_every_player(browser, site_url):
    page, errors = _open(browser, site_url)
    heads = page.locator("#sqx .sqx-th button")
    assert [heads.nth(i).text_content().strip() for i in range(heads.count())] == ["Player", "Runs", "Innings", "Per inns"]
    page.locator("#sqx .sqx-th button", has_text="Per inns").click()
    rows = page.evaluate(ROWS)
    rates = [float(r[4]) for r in rows]
    assert rates == sorted(rates, reverse=True) and all(int(r[3]) >= 10 for r in rows)
    # the best runs per innings of anyone with 10+ innings, not only among the top 25 run-scorers
    best = page.evaluate("""() => { const t = {}; getFiltered(CRICKET_DATA.batting).filter(r => r.Dismissal !== 'DNB').forEach(r => { const a = t[r.Batter] = t[r.Batter] || [0, 0]; a[0] += r.Runs || 0; a[1]++; });
      return Math.max(...Object.values(t).filter(a => a[1] >= 10).map(a => +(a[0] / a[1]).toFixed(2))); }""")
    assert rates[0] == best
    assert page.locator('#sqx .sqx-th button[aria-sort="descending"]').text_content().strip().startswith("Per inns")
    page.locator("#sqx .sqx-th button", has_text="Per inns").click()                    # again: lowest first
    rates = [float(r[4]) for r in page.evaluate(ROWS)]
    assert rates == sorted(rates)
    page.locator("#sqx .sqx-th button", has_text="Innings").click()
    counts = [int(r[3]) for r in page.evaluate(ROWS)]
    assert counts == sorted(counts, reverse=True)
    assert not errors


def test_the_minimum_for_rate_sorts_can_be_changed_and_sorting_resets_with_the_measure(browser, site_url):
    page, errors = _open(browser, site_url)
    page.locator("#sqx .sqx-th button", has_text="Per inns").click()
    page.evaluate("() => sqxSet('sq-min', '50')")
    assert all(int(r[3]) >= 50 for r in page.evaluate(ROWS))
    page.evaluate("() => sqxSet('sq-measure', 'sixes')")
    vals = [int(r[2]) for r in page.evaluate(ROWS)]
    assert vals == sorted(vals, reverse=True)
    assert not errors


def test_bowling_average_sorts_best_first(browser, site_url):
    page, errors = _open(browser, site_url)
    page.evaluate("() => { sqxSet('sq-category', 'bowling'); sqxSet('sq-measure', 'avg'); }")
    page.locator("#sqx .sqx-th button", has_text="Spells").click()
    page.locator("#sqx .sqx-th button", has_text="Bowling Average").click()
    vals = [float(r[2]) for r in page.evaluate(ROWS)]
    assert vals == sorted(vals)
    assert not errors


# ── 4. fielding counts games like the rest of the site
def test_fielding_counts_every_game_and_shows_per_game(browser, site_url):
    page, errors = _open(browser, site_url)
    page.evaluate("() => sqxSet('sq-category', 'fielding')")
    heads = page.evaluate("() => [...document.querySelectorAll('#sqx .sqx-th button')].map(b => b.textContent.trim())")
    assert heads[2:] == ["Games", "Per game"]
    name, catches, games, per = (lambda r: (r[1], int(r[2]), int(r[3]), r[4]))(page.evaluate(ROWS)[0])
    played = page.evaluate("(n) => { sqxSet('sq-category', 'batting'); sqxSet('sq-measure', 'matches'); sqxSet('sq-player', n); return +_SQ_LB[0].value; }", name)
    assert games == played and per == f"{catches / games:.2f}"
    page.evaluate("() => { sqxReset(); sqxSet('sq-category', 'fielding'); sqxMode('season'); }")
    assert page.evaluate("() => [...document.querySelectorAll('#sqx .sqx-th button')].map(b => b.textContent.trim())")[2:] == ["Games", "Per game"]
    assert not errors


# ── 5. Ask box and phone
def test_ask_with_an_ambiguous_club_asks_which_and_shows_no_old_table(browser, site_url):
    page, errors = _open(browser, site_url)
    page.evaluate("() => { document.getElementById('sqxQ').value = 'most runs against hull'; sqxAsk(); }")
    txt = page.inner_text("#sqx .sqx-main")
    assert "Which Hull?" in txt and "know an opponent" not in txt
    assert page.locator("#sqx .sqx-tbl").count() == 0 and page.inner_text("#sqx h1") == "Which one did you mean?"
    page.locator("#sqx .ask-pill", has_text="Hull CC").first.click()
    page.wait_for_timeout(300)
    assert page.evaluate("() => _sqv('sq-opponent')") == "Hull CC" and page.locator("#sqx .sqx-tbl").count() == 1
    assert page.inner_text("#sqx h1") == "Most runs"
    assert not errors


def test_fits_a_phone_with_the_rate_column(browser, site_url):
    page, errors = _open(browser, site_url, width=390, height=844)
    for mode in ["player", "season", "opponent", "list"]:
        page.evaluate("(m) => sqxMode(m)", mode)
        over = page.evaluate("""() => { const W = document.documentElement.clientWidth;
          return [...document.querySelectorAll('#sqx *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > W + 1 && true; }).map(e => e.className).slice(0, 3); }""")
        assert not over, (mode, over)
        seg = page.evaluate("() => [...document.querySelectorAll('#sqx .sqx-seg.wide button')].every(b => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= document.documentElement.clientWidth; })")
        assert seg, mode                                                   # every mode button is on screen, no scrolling needed
    page.evaluate("() => sqxMode('player')")
    assert page.locator("#sqx .sqx-th button", has_text="Per inns").is_visible()
    assert not errors

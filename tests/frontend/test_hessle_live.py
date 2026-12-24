"""Hessle Live shell on the Watch page: games, team chips, the stream, and what each state shows."""
import pathlib
import re

from conftest import data_file, open_site

SHOTS = pathlib.Path(__file__).parent / "_shots"

# A real game on the site (it has a match centre), as a live key dd/mm/yyyy
FIND = """() => { const m = CRICKET_DATA.matches.filter(x => x.Team === '1st').slice(-1)[0];
  const [y, mo, d] = m.Date.split('-'); return {iso: m.Date, key: d + '/' + mo + '/' + y, opp: m.Opponent}; }"""


def setup(page, rows_js, stream=None):
    """Inject LIVE_SCORES (rows_js builds them from helpers g / inn), STREAMS.live, then open Watch."""
    a = page.evaluate(FIND)
    page.evaluate("""([a, src, stream]) => {
      const base = {opponent: 'Test CC', home: true, max_overs: 40, chase: null, match_id: 1, updated: new Date().toISOString(), innings: [], sheet: [], result: ''};
      const g = (team, over) => Object.assign({}, base, {key: a.key + '|' + team, team}, over);
      const inn = (side, us, runs, wkts, overs) => ({side, us, runs, wkts, overs, card: [], bowling: []});
      LIVE_SCORES = new Function('g', 'inn', 'return ' + src)(g, inn);
      STREAMS.live = stream || {live: false};
      showPage('watch'); renderWatch();
    }""", [a, rows_js, stream])
    return a


def test_no_game_shows_old_watch_page(browser, site_url):
    page, errors = open_site(browser, site_url)
    before = page.evaluate("() => { showPage('watch'); return document.getElementById('watch-live').innerText; }")
    page.evaluate("() => { LIVE_SCORES = []; renderWatch(); }")
    assert page.inner_html("#hl") == ""
    assert page.evaluate("() => hlRender()") is False
    assert page.inner_text("#watch-live") == before and "Nothing live" in before
    assert not errors


def test_two_games_one_stream(browser, site_url):
    page, errors = open_site(browser, site_url)
    setup(page, "[g('2nd', {status: 'live', innings: [inn('Test CC', false, 80, 2, '20.0')]}), g('1st', {status: 'live', innings: [inn('Hessle', true, 120, 3, '25.0')]})]",
          {"live": True, "id": "abc123", "team": "1st", "opponent": "Test CC"})
    chips = page.inner_text(".hl-chips")
    assert chips.index("1st XI") < chips.index("2nd XI")          # XI order, whatever order the rows came in
    assert page.locator("#hl iframe").count() == 1                # default team is the streamed one
    assert "1st" in page.inner_text(".hl-head")
    assert page.locator("#watch-live iframe").count() == 0 and page.inner_html("#watch-scores") == ""
    page.evaluate("() => hlTeam('2nd')")
    assert page.locator("#hl iframe").count() == 0
    assert "2nd" in page.inner_text(".hl-head")
    page.evaluate("() => hlTeam('1st')")
    assert page.locator("#hl iframe").count() == 1
    assert not errors


def test_refresh_does_not_restart_the_stream(browser, site_url):
    page, errors = open_site(browser, site_url)
    setup(page, "[g('1st', {status: 'live', innings: [inn('Hessle', true, 120, 3, '25.0')]})]", {"live": True, "id": "abc123", "team": "1st"})
    page.evaluate("() => { document.querySelector('#hl iframe').dataset.mark = 'x'; LIVE_SCORES[0].innings[0].runs = 130; hlRender(); }")
    assert page.evaluate("() => document.querySelector('#hl iframe').dataset.mark") == "x"
    assert "130" in page.inner_text(".hl-score")
    assert not errors


def test_not_started_shows_xi_with_appearance_numbers(browser, site_url):
    page, errors = open_site(browser, site_url)
    a = page.evaluate(FIND)
    # Fifty Man has 49 games before the day; Debut Man none; Joel Connell is a real player (the count must match the site's own games)
    page.evaluate("""() => { const D = CRICKET_DATA; D.appearances = D.appearances || [];
      for (let i = 0; i < 49; i++) D.appearances.push({Player: 'Fifty Man', Date: '2001-05-' + String(i % 28 + 1).padStart(2, '0'), Team: i < 28 ? '1st' : '2nd', Opponent: 'Old CC', 'Home/Away': 'Home'});
      _FX.games = null; _PF2C = null; }""")
    setup(page, "[g('1st', {status: 'not started', sheet: [{n: 'J Connell', site: 'Joel Connell', wk: false}, {n: 'F Man', site: 'Fifty Man', wk: true}, {n: 'D Man', site: 'Debut Man', wk: false}, {n: 'Nobody', site: null, wk: false}]})]")
    assert page.text_content("#hl h3") == "Hessle XI"
    want = page.evaluate("""(iso) => { const G = fxGames(); return 1 + Object.keys(G).filter(k => G[k].date < iso && G[k].players.has('Joel Connell')).length; }""", a["iso"])
    rows = page.locator("#hl .hl-xi li")
    assert rows.count() == 4
    assert rows.nth(0).locator(".hl-app b").inner_text() == str(want)
    assert rows.nth(1).locator(".hl-app.gold").inner_text().replace("\n", " ").upper() == "50 50TH APPEARANCE"
    assert rows.nth(2).locator(".hl-app.gold").inner_text().replace("\n", " ") == "1 DEBUT"
    assert rows.nth(3).locator(".hl-app").count() == 0            # a name the site doesn't know gets no number
    assert "(wk)" in rows.nth(1).inner_text()
    assert page.locator("#hl [role=tab]").count() == 0
    assert not errors


def test_ordinals(browser, site_url):
    page, _ = open_site(browser, site_url)
    assert page.evaluate("() => [1, 2, 3, 4, 11, 12, 13, 21, 50, 100, 150, 250].map(hlOrd)") == ["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "50th", "100th", "150th", "250th"]


def test_innings_break_says_need(browser, site_url):
    page, errors = open_site(browser, site_url)
    setup(page, "[g('1st', {status: 'innings break', innings: [inn('Hessle', true, 180, 6, '40.0')]})]")
    assert "Test CC need 181 to win" in page.inner_text("#hl")
    assert page.locator("#hl [role=tab]").count() == 5                # Live, Scorecard, Rivals, Scouting, Fantasy
    page.evaluate("() => hlTab('fantasy')")
    assert page.locator("#hl [role=tab].active").inner_text() == "Fantasy"
    assert not errors


def test_result_links_to_match_centre_or_shows_scorecard(browser, site_url):
    page, errors = open_site(browser, site_url)
    setup(page, "[g('1st', {status: 'result', result: 'Hessle won by 5 wickets', innings: [inn('Test CC', false, 150, 10, '38.0'), inn('Hessle', true, 151, 5, '30.0')]})]")
    assert "Hessle won by 5 wickets" in page.inner_text("#hl")
    page.click("#hl .hl-mc")                                      # the game is on the site: opens its match centre
    assert page.evaluate("() => document.getElementById('page-match').classList.contains('active')")
    page2, errors2 = open_site(browser, site_url)
    setup(page2, "[g('1st', {key: '01/01/2099|1st', status: 'result', result: 'Hessle won', innings: [inn('Hessle', true, 151, 5, '30.0')]})]")
    assert page2.locator("#hl .hl-mc").count() == 0
    assert page2.locator("#hl [role=tab].active").inner_text() == "Scorecard"
    assert not errors and not errors2


def test_old_row_shape_renders(browser, site_url):
    page, errors = open_site(browser, site_url)
    old = "[{key: '09/12/2026|1st', team: '1st', opponent: 'Old CC', home: true, status: 'live', result: '', max_overs: 40, chase: null, updated: new Date().toISOString(), innings: [{side: 'Hessle', us: true, runs: 50, wkts: 1, overs: '10.0', batters: [{name: 'A B', runs: 20, balls: 15}], best_bowler: null}]}]"
    setup(page, old, {"live": True, "id": "abc123", "team": "1st"})
    for t in ("live", "scorecard", "h2h", "fantasy"):
        page.evaluate("(t) => hlTab(t)", t)
        assert page.locator("#hl-panel").inner_text()
    for st in ("not started", "innings break", "result"):
        page.evaluate("(st) => { LIVE_SCORES[0].status = st; hlRender(); }", st)
        assert page.inner_html("#hl-panel")
    page.evaluate("() => { delete LIVE_SCORES[0].key; delete LIVE_SCORES[0].innings; hlRender(); }")
    assert not errors


def test_screenshots(browser, site_url):
    SHOTS.mkdir(exist_ok=True)
    for w, h, name in ((390, 844, "phone"), (1280, 900, "desktop")):
        page, errors = open_site(browser, site_url, w, h)
        setup(page, "[g('1st', {status: 'live', innings: [inn('Test CC', false, 150, 10, '38.0'), inn('Hessle', true, 90, 2, '18.0')]}), g('2nd', {status: 'not started', sheet: [{n: 'A', site: 'Joel Connell', wk: false}]})]",
              {"live": True, "id": "abc123", "team": "1st"})
        page.screenshot(path=str(SHOTS / f"hessle-live-{name}.png"))
        page.evaluate("() => hlTeam('2nd')")
        page.screenshot(path=str(SHOTS / f"hessle-live-{name}-xi.png"))
        assert not errors


def test_scores_arriving_after_streams_leave_one_player(browser, site_url):
    page, errors = open_site(browser, site_url)
    page.evaluate("""() => { LIVE_SCORES = []; STREAMS.live = {live: true, id: 'abc123', team: '1st', opponent: 'Test CC'}; showPage('watch'); renderWatch(); }""")
    assert page.locator("#watch-live iframe").count() == 1 and page.locator("iframe").count() == 1
    a = page.evaluate(FIND)
    page.evaluate("""(a) => { LIVE_SCORES = [{key: a.key + '|1st', team: '1st', opponent: 'Test CC', home: true, status: 'live', updated: new Date().toISOString(), innings: []}]; renderLiveScores(); }""", a)
    assert page.locator("iframe").count() == 1 and page.locator("#hl iframe").count() == 1
    assert page.locator("#watch-live iframe").count() == 0
    page.evaluate("() => { LIVE_SCORES = []; renderLiveScores(); }")
    assert page.locator("iframe").count() == 1 and page.locator("#watch-live iframe").count() == 1
    assert page.inner_html("#hl") == ""
    page.evaluate("() => { STREAMS.live = {live: false}; renderWatch(); }")
    assert "Nothing live" in page.inner_text("#watch-live")
    assert not errors


# ── Live tab ──
FUTURE = "01/01/2099"          # a date after every game on the site, so "before today" is all of the data
FUTURE_ISO = "2099-01-01"


def live_game(page, innings_js, stream=True, key=FUTURE):
    """One live 1st XI game on a date after all data; innings_js builds the innings array."""
    page.evaluate("""([key, innings]) => {
      LIVE_SCORES = [{key: key + '|1st', team: '1st', opponent: 'Test CC', home: true, status: 'live', result: '', max_overs: 40, chase: null, match_id: 1,
        updated: new Date().toISOString(), sheet: [], innings: new Function('return ' + innings)()}];
      STREAMS.live = {live: false}; HL.tab = 'live'; showPage('watch'); renderWatch();
    }""", [key, innings_js])


def busiest_batter(page):
    return page.evaluate("""() => { const a = _pf2Cache().all; return Object.keys(a).sort((x, y) => a[y].runs - a[x].runs)[0]; }""")


def test_career_matches_profile(browser, site_url):
    page, errors = open_site(browser, site_url)
    name = busiest_batter(page)
    page.evaluate("(n) => { HL_PC = {}; }", name)
    live_game(page, "[{side: 'Hessle', us: true, runs: 40, wkts: 1, overs: '10.0', bowling: [], card: [{n: 'X', r: 0, b: 3, out: false, pid: '1', site: %s}]}]" % repr(name).replace("'", '"'))
    want = page.evaluate("(n) => _pf2Cache().all[n].avg.toFixed(1)", name)       # today 0 not out: the profile's own average
    txt = page.inner_text("#hl .hl-rows li")
    assert f"Career avg {want}" in txt.replace("\n", " ")
    assert page.evaluate("(n) => hlCareer(n, '2099-01-01').runs === _pf2Cache().all[n].runs", name)
    assert not errors


def milestone_page(browser, site_url, today, before):
    """A batter whose career before today is `before` (a fake player with exactly that many runs), on `today` runs."""
    page, errors = open_site(browser, site_url)
    page.evaluate("""(before) => { CRICKET_DATA.batting.push({Date: '2001-05-05', Team: '1st', Opponent: 'Old CC', Batter: 'Milestone Man', Runs: before, Balls: 100, Dismissal: 'Bowled', Pos: 3, '4s': 0, '6s': 0});
      _FX.games = null; _PF2C = null; HL_CAREER = {src: null, by: {}}; HL_PC = {}; }""", before)
    return page, errors


def test_milestone_in_reach_and_passed(browser, site_url):
    row = "[{side: 'Hessle', us: true, runs: 40, wkts: 1, overs: '10.0', bowling: [], card: [{n: 'M Man', r: %d, b: 20, out: false, pid: '9', site: 'Milestone Man'}]}]"
    page, errors = milestone_page(browser, site_url, 0, 3980)
    live_game(page, row % 0)
    txt = page.inner_text("#hl .hl-rows li").replace("\n", " ")
    assert "20 more for 4,000" in txt and page.locator("#hl .hl-gold").count() == 0
    live_game(page, row % 25)
    assert "passes 4,000 career runs" in page.inner_text("#hl .hl-gold")
    assert "Career avg 4005.0" in page.inner_text("#hl .hl-rows li").replace("\n", " ")      # 3,980 + 25 not out, one dismissal
    page2, errors2 = milestone_page(browser, site_url, 0, 3800)
    live_game(page2, row % 0)
    assert page2.locator("#hl .hl-ms").count() == 0
    assert not errors and not errors2


def test_career_excludes_the_game_date(browser, site_url):
    page, errors = milestone_page(browser, site_url, 0, 500)
    assert page.evaluate("() => [hlCareer('Milestone Man', '2001-05-05').runs, hlCareer('Milestone Man', '2001-05-06').runs]") == [0, 500]
    assert not errors


def test_unknown_batter_has_no_career_line(browser, site_url):
    page, errors = open_site(browser, site_url)
    page.evaluate("() => { HL_PC = {}; }")
    live_game(page, "[{side: 'Hessle', us: true, runs: 40, wkts: 1, overs: '10.0', bowling: [], card: [{n: 'Mystery Man', r: 17, b: 12, out: false, pid: '424242', site: null}]}]")
    txt = page.inner_text("#hl .hl-rows li")
    assert "Mystery Man" in txt and "17" in txt and "(12)" in txt
    assert "areer" not in txt
    assert not errors


def test_pid_lookup_and_missing_file(browser, site_url):
    page, errors = open_site(browser, site_url)
    name = busiest_batter(page)
    page.evaluate("(n) => { HL_PC = {'777': n}; }", name)
    live_game(page, "[{side: 'Hessle', us: true, runs: 40, wkts: 1, overs: '10.0', bowling: [], card: [{n: 'Someone', r: 5, b: 5, out: false, pid: '777'}]}]")
    assert "Career" in page.inner_text("#hl .hl-rows li") and name in page.inner_text("#hl .hl-rows li")
    page.route("**/pc-players.json", lambda r: r.fulfill(status=404, body=""))   # as before the first publish wrote it
    page.evaluate("() => { HL_PC = null; HL_PC_REQ = false; }")           # nothing published yet: the fetch 404s and nothing breaks
    live_game(page, "[{side: 'Hessle', us: true, runs: 40, wkts: 1, overs: '10.0', bowling: [], card: [{n: 'Someone', r: 5, b: 5, out: false, pid: '777'}]}]")
    page.wait_for_timeout(500)
    assert "areer" not in page.inner_text("#hl .hl-rows li") and page.evaluate("() => HL_PC") == {}
    assert not errors


def test_hessle_bowlers_and_opposition_record(browser, site_url):
    page, errors = open_site(browser, site_url)
    page.evaluate("""() => { HL_PC = {}; DETAIL_READY = true;
      CRICKET_DATA.opp_batting = [{Date: '2020-06-06', Team: '1st', Opponent: 'Test CC', Batter: 'Big Hitter', BatterId: '555', Runs: 60}, {Date: '2021-06-06', Team: '1st', Opponent: 'Test CC', Batter: 'Big Hitter', BatterId: '555', Runs: 15}];
      CRICKET_DATA.bowling.push({Date: '2001-05-05', Team: '1st', Opponent: 'Old CC', Bowler: 'Wicket Man', Overs: 10, Maidens: 0, Runs: 40, Wickets: 98}); _FX.games = null; _PF2C = null; HL_CAREER = {src: null, by: {}}; }""")
    live_game(page, "[{side: 'Test CC', us: false, runs: 90, wkts: 2, overs: '20.0', card: [{n: 'B Hitter', r: 33, b: 25, out: false, pid: '555', site: null}], bowling: [{n: 'W Man', w: 3, r: 20, o: '6.0', m: 1, pid: '8', site: 'Wicket Man'}]}]")
    txt = page.inner_text("#hl").replace("\n", " ")
    assert "Career avg 0.6" in txt and "passes 100 career wickets" in txt       # (40 + 20) runs / (98 + 3) wickets
    assert page.locator("#hl .hl-gold").count() == 1
    assert "v Hessle: 2 games, 75 runs" in txt
    page.evaluate("() => { DETAIL_READY = false; delete CRICKET_DATA.opp_batting; hlRender(); }")   # detail not loaded yet: no opposition line, no error
    assert "v Hessle" not in page.inner_text("#hl")
    assert not errors


def test_run_rate_and_chase_line(browser, site_url):
    page, errors = open_site(browser, site_url)
    page.evaluate("() => { HL_PC = {}; }")
    live_game(page, "[{side: 'Test CC', us: false, runs: 180, wkts: 6, overs: '40.0', card: [], bowling: []}, {side: 'Hessle', us: true, runs: 100, wkts: 2, overs: '20.0', card: [], bowling: []}]")
    page.evaluate("() => { LIVE_SCORES[0].chase = {target: 181, need: 81, balls_left: 120, batting: 'Hessle'}; hlRender(); }")
    txt = page.inner_text("#hl .hl-sum").replace("\n", " ")
    assert "Hessle need" in txt and "81 runs needed" in txt and "off 120 balls left" in txt
    assert "Scoring at 5.00" in txt and "Needed 4.05" in txt and "0.95 an over ahead of the rate" in txt
    assert not errors


def test_profile_uses_shared_step(browser, site_url):
    page, _ = open_site(browser, site_url)
    assert page.evaluate("() => [pf2NextMilestone('runs', 999), pf2NextMilestone('runs', 1000), pf2NextMilestone('wickets', 99), pf2NextMilestone('wickets', 100), pf2NextMilestone('catches', 24), pf2NextMilestone('runs', 0)]") == [1000, 1500, 100, 150, 25, 250]


# ── Scorecard tab ──
SC_US = ("{side: 'Hessle', us: true, runs: 150, wkts: 4, overs: '30.0', card: ["
         "{n: 'A One', r: 52, b: 40, out: true, how: 'c Fielder b Bowler', f4: 6, s6: 1, pid: '1', site: 'Joel Connell'},"
         "{n: 'B Two', r: 31, b: 33, out: true, how: 'lbw b Bowler', f4: 3, s6: 0, pid: '2'},"
         "{n: 'C Three', r: 40, b: 28, out: false, how: 'not out', f4: 4, s6: 2, pid: '3'},"
         "{n: 'D Four', r: 9, b: 11, out: false, how: 'not out', f4: 1, s6: 0, pid: '4'}],"
         " bowling: [{n: 'X Opp', w: 2, r: 30, o: '8.0', m: 1, pid: '90'}, {n: 'Y Opp', w: 1, r: 41, o: '7.0', m: 0, pid: '91'}, {n: 'Z Opp', w: 0, r: 20, o: '5.0', m: 0, pid: '92'}]}")


def sc_game(page, innings_js, status="result", sheet="[]", key=FUTURE):
    page.evaluate("""([key, innings, status, sheet]) => {
      LIVE_SCORES = [{key: key + '|1st', team: '1st', opponent: 'Test CC', home: true, status, result: status === 'result' ? 'Hessle won' : '', max_overs: 40, chase: null, match_id: 1,
        updated: new Date().toISOString(), sheet: new Function('return ' + sheet)(), innings: new Function('return ' + innings)()}];
      STREAMS.live = {live: false}; HL.tab = 'scorecard'; showPage('watch'); renderWatch();
    }""", [key, innings_js, status, sheet])


def test_scorecard_totals_add_up(browser, site_url):
    page, errors = open_site(browser, site_url)
    page.evaluate("() => { HL_PC = {}; }")
    sc_game(page, "[" + SC_US + "]")
    got = page.evaluate("""() => { const t = document.querySelectorAll('#hl .mc2-t'), bat = t[0];
      const rows = [...bat.querySelectorAll('tbody tr')].filter(r => !r.classList.contains('mc2-ex') && !r.classList.contains('mc2-tot'));
      const num = s => parseInt(s, 10);
      return {sum: rows.reduce((a, r) => a + num(r.querySelectorAll('td.n')[0].innerText), 0), rows: rows.length,
        extras: num(bat.querySelector('.mc2-ex td.n').innerText), total: bat.querySelector('.mc2-tot td.n').innerText, totov: bat.querySelector('.mc2-tot').innerText,
        bowl: t[1].querySelectorAll('tbody tr').length, fours: rows[0].querySelectorAll('td.n')[2].innerText, sixes: rows[0].querySelectorAll('td.n')[3].innerText}; }""")
    assert got["rows"] == 4 and got["sum"] == 132 and got["extras"] == 18 and got["sum"] + got["extras"] == 150
    assert got["total"] == "150/4" and "30.0 overs" in got["totov"]
    assert got["bowl"] == 3 and got["fours"] == "6" and got["sixes"] == "1"
    assert not errors


def test_scorecard_both_innings_in_order_and_old_fields_blank(browser, site_url):
    page, errors = open_site(browser, site_url)
    page.evaluate("() => { HL_PC = {}; }")
    old = "{side: 'Test CC', us: false, runs: 100, wkts: 10, overs: '35.2', card: [{n: 'P Q', r: 60, b: null, out: true, how: 'b Z'}], bowling: [{n: 'H Bowler', w: 3, r: 22}]}"
    sc_game(page, "[" + old + ", " + SC_US + "]")
    assert page.locator("#hl .hl-inn").count() == 2
    assert "Test CC" in page.locator("#hl .hl-inn").nth(0).inner_text() and "Hessle" in page.locator("#hl .hl-inn").nth(1).inner_text()
    first = page.locator("#hl .hl-inn").nth(0)
    assert first.locator(".mc2-tot td.n").inner_text() == "100"                 # all out: no /10
    cells = first.locator("tbody tr").nth(0).locator("td.n").all_inner_texts()
    assert cells == ["60", "", "", ""]                                         # balls, fours, sixes missing: blanks
    bowl = first.locator(".mc2-t").nth(1).locator("tbody tr").nth(0).locator("td.n").all_inner_texts()
    assert bowl[0] == "" and bowl[1] == "" and bowl[2] == "22" and bowl[3] == "3"   # O, M blank; R, W
    assert "undefined" not in page.inner_text("#hl") and "NaN" not in page.inner_text("#hl")
    assert not errors


def test_scorecard_yet_to_bat_and_escaping(browser, site_url):
    page, errors = open_site(browser, site_url)
    page.evaluate("() => { HL_PC = {}; window.__x = 0; }")
    evil = "<img src=x onerror=window.__x=1>"
    inn = ("{side: 'Hessle', us: true, runs: 20, wkts: 1, overs: '5.0', card: [{n: '%s', r: 12, b: 10, out: true, how: '%s', f4: 1, s6: 0, pid: '1'},"
           "{n: 'C Three', r: 8, b: 6, out: false, how: 'not out', pid: '3'}], bowling: [{n: '%s', w: '<b>', r: 'x', o: '3.0', m: 0}]}") % (evil, evil, evil)
    sheet = "[{n: '%s', pid: '1', site: null}, {n: 'C Three', pid: '3', site: null}, {n: 'E Five', pid: '5', site: null}, {n: 'F Six', pid: '6', site: null}]" % evil
    sc_game(page, "[" + inn + "]", status="live", sheet=sheet)
    txt = page.inner_text("#hl .mc2-dnb")
    assert txt.startswith("Yet to bat") and "E Five" in txt and "F Six" in txt and "C Three" not in txt
    assert page.locator("#hl img:not(.hl-crest):not(.crest img)").count() == 0 and page.evaluate("() => window.__x") == 0   # only the clubs' badges
    assert evil in page.inner_text("#hl")
    page.evaluate("() => { LIVE_SCORES[0].status = 'result'; hlRender(); }")
    assert page.inner_text("#hl .mc2-dnb").startswith("Did not bat")
    assert not errors


def test_scorecard_old_rows_and_empty(browser, site_url):
    page, errors = open_site(browser, site_url)
    page.evaluate("() => { HL_PC = {}; }")
    sc_game(page, "[{side: 'Hessle', us: true, runs: 50, wkts: 1, overs: '10.0', batters: [{name: 'A B', runs: 20, balls: 15}], best_bowler: null}]", status="live")
    txt = page.inner_text("#hl .hl-body")
    assert "Hessle 50/1 (10.0 overs)" in txt and "The batting card isn’t in yet." in txt
    assert page.locator("#hl .mc2-dnb").count() == 0
    assert "undefined" not in txt and "NaN" not in txt
    sc_game(page, "[]", status="live")
    txt = page.inner_text("#hl .hl-body")
    assert "The scorecard isn’t in yet." in txt
    assert "undefined" not in txt and "NaN" not in txt
    assert not errors


# ── Head-to-head tab ──
H2H_OPP = """() => { const c = {}; CRICKET_DATA.matches.forEach(m => { c[m.Opponent] = (c[m.Opponent] || 0) + 1; });
  const o = Object.keys(c).sort((a, b) => c[b] - c[a])[0]; return o; }"""


def h2h_data(page, opp, team="1st", iso=""):
    return page.evaluate("([o, t, i]) => hlH2HData(o, t, i)", [opp, team, iso])


def test_h2h_counts_match_matches_page(browser, site_url):
    page, errors = open_site(browser, site_url)
    opp = page.evaluate(H2H_OPP)
    # the live row carries the Play-Cricket name ("X CC"); the site's alias-resolved name has no "CC"
    d = h2h_data(page, opp + " CC", "1st", FUTURE_ISO)
    want = page.evaluate("""([o]) => { const f = ms => { const r = {W: 0, L: 0, D: 0, n: ms.length}; ms.forEach(m => { if (r[m.Result] != null) r[m.Result]++; }); return r; };
      const ms = CRICKET_DATA.matches.filter(m => m.Opponent === o); return {all: f(ms), xi: f(ms.filter(m => m.Team === '1st')), last: ms.map(m => m.Date).sort().pop()}; }""", [opp])
    games = lambda r: {k: r[k] for k in "WLDn"}
    assert games(d["allXIs"]) == want["all"] and games(d["thisXI"]) == want["xi"] and d["allXIs"]["n"] > 0
    assert d["last"]["Date"] == want["last"]
    # the tab renders the same numbers
    page.evaluate("""([o]) => { LIVE_SCORES = [{key: '01/01/2099|1st', team: '1st', opponent: o + ' CC', home: true, status: 'live', updated: new Date().toISOString(), innings: [], sheet: []}];
      STREAMS.live = {live: false}; HL.tab = 'h2h'; showPage('watch'); renderWatch(); }""", [opp])
    txt = page.inner_text("#hl-panel")
    assert "head-to-head" in txt.lower() and str(want["all"]["n"]) in txt
    assert not errors


def test_h2h_name_fallback_and_games_before_today(browser, site_url):
    page, errors = open_site(browser, site_url)
    opp = page.evaluate(H2H_OPP)
    full = h2h_data(page, opp, "1st", FUTURE_ISO)
    assert h2h_data(page, opp + " Cricket Club", "1st", FUTURE_ISO)["allXIs"] == full["allXIs"]
    # a longer Play-Cricket name that starts with the site's name still finds the games
    assert h2h_data(page, opp + " Village", "1st", FUTURE_ISO)["allXIs"] == full["allXIs"]
    # the game's own date and later are left out
    last = full["last"]["Date"]
    before = h2h_data(page, opp, "1st", last)
    assert before["allXIs"]["n"] < full["allXIs"]["n"]
    assert not errors


def test_first_meeting(browser, site_url):
    page, errors = open_site(browser, site_url)
    d = h2h_data(page, "Zzyzx Wanderers CC", "1st", FUTURE_ISO)
    assert d["allXIs"]["n"] == 0 and d["last"] is None and d["topRuns"] == [] and d["theirBest"] == []
    page.evaluate("""() => { LIVE_SCORES = [{key: '01/01/2099|1st', team: '1st', opponent: 'Zzyzx Wanderers CC', home: true, status: 'not started', updated: new Date().toISOString(), innings: [], sheet: []}];
      STREAMS.live = {live: false}; showPage('watch'); renderWatch(); }""")
    assert "First meeting" in page.inner_text("#hl-panel")
    page.evaluate("() => { LIVE_SCORES[0].opponent = ''; hlRender(); }")      # no opponent at all: still no error
    assert not errors


def test_h2h_leaders_their_best_and_escaping(browser, site_url):
    page, errors = open_site(browser, site_url)
    opp = page.evaluate(H2H_OPP)
    page.evaluate("""() => { DETAIL_READY = true; CRICKET_DATA.opp_batting = []; CRICKET_DATA.opp_bowling = []; }""")
    page.evaluate("""([o]) => { CRICKET_DATA.opp_batting = [{Date: '2001-05-01', Team: '1st', Opponent: o, Batter: '<b>Evil</b>', Runs: 77, Dismissal: 'Bowled'}, {Date: '2099-02-02', Team: '1st', Opponent: o, Batter: 'Future Man', Runs: 99, Dismissal: 'Bowled'}];
      CRICKET_DATA.opp_bowling = [{Date: '2001-05-01', Team: '1st', Opponent: o, Bowler: 'Quick Q', Wickets: 5, Runs: 20}]; }""", [opp])
    d = h2h_data(page, opp, "1st", FUTURE_ISO)
    names = [x["name"] for x in d["theirBest"]]
    assert "<b>Evil</b>" in names and "Quick Q" in names and "Future Man" not in names
    page.evaluate("""([o]) => { LIVE_SCORES = [{key: '01/01/2099|1st', team: '1st', opponent: o, home: true, status: 'live', updated: new Date().toISOString(), innings: [], sheet: []}];
      STREAMS.live = {live: false}; HL.tab = 'h2h'; showPage('watch'); renderWatch(); }""", [opp])
    assert page.locator("#hl-panel b:text-is('Evil')").count() == 0 and "<b>Evil</b>" in page.inner_text("#hl-panel")
    # detail not loaded: their best is simply left out
    page.evaluate("() => { DETAIL_READY = false; delete CRICKET_DATA.opp_batting; delete CRICKET_DATA.opp_bowling; hlRender(); }")
    assert h2h_data(page, opp, "1st", FUTURE_ISO)["theirBest"] == []
    assert page.inner_text("#hl-panel")
    assert not errors


# ── Fantasy tab ──
import json
import os
import sys

REPO = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO / "pipeline"))


def _site_data():
    from run import expand
    km = json.load(open(REPO / "pipeline" / "key_map.json"))
    return expand(json.load(open(data_file("data.json"))), {v: k for k, v in km.items()})


def _live_row(d, date, team):
    """A finished game's data.json rows rebuilt in the shape of a Play-Cricket live row. Full names carry a 'PC ' prefix and are resolved to site names."""
    k = lambda r: (r["Date"], r["Team"]) == (date, team)
    pc = lambda n: "PC " + n
    bat = [r for r in d["batting"] if k(r) and r.get("Batter")]
    card, sheet = [], []
    for r in bat:
        sheet.append({"n": pc(r["Batter"]), "site": r["Batter"], "pid": None, "wk": False})
        if r.get("Dismissal") == "DNB" or not isinstance(r.get("Runs"), (int, float)):
            continue
        dis = r.get("Dismissal") or ""
        card.append({"n": pc(r["Batter"]), "site": r["Batter"], "r": r["Runs"], "b": r.get("Balls"), "f4": r.get("4s"), "s6": r.get("6s"),
                     "out": dis not in ("Not Out", "Retired Not Out"), "how": dis, "ho": "retired" if dis == "Retired" else ""})
    bowling = [{"n": pc(r["Bowler"]), "site": r["Bowler"], "w": r.get("Wickets") or 0, "r": r.get("Runs") or 0, "o": str(r.get("Overs") or 0), "m": r.get("Maidens") or 0}
               for r in d["bowling"] if k(r) and r.get("Bowler")]
    opp = []
    for ds, who in (("fielding", "Fielder"), ("keeping", "Keeper")):
        for r in d[ds]:
            if not k(r) or not r.get(who):
                continue
            dis = (r.get("Dismissal") or "").lower()
            ho = "st" if "stump" in dis else "run out" if dis == "run out" else "ct"
            opp.append({"n": "Opp", "r": 10, "out": True, "ho": ho, "how": ho, "fielder": pc(r[who]), "bowler": pc(r["Bowler"]) if r.get("Bowler") else None})
    m = next(x for x in d["matches"] if (x["Date"], x["Team"]) == (date, team))
    y, mo, dd = date.split("-")
    return {"key": f"{dd}/{mo}/{y}|{team}", "team": team, "opponent": m["Opponent"], "home": True, "status": "result", "result": "Hessle won by 10 runs",
            "max_overs": 40, "chase": None, "match_id": 1, "updated": "2026-01-01T00:00:00Z", "sheet": sheet,
            "innings": [{"side": "Hessle", "us": True, "runs": 100, "wkts": 5, "overs": "40", "card": card, "bowling": []},
                        {"side": m["Opponent"], "us": False, "runs": 90, "wkts": 10, "overs": "40", "card": opp, "bowling": bowling}]}


def _parity_game(d):
    """The 2026 Hessle win with the most fielding rows whose bowlers and fielders all batted (so every full name is on the sheet)."""
    best = None
    for m in d["matches"]:
        if m["Date"][:4] != "2026" or m.get("Result") != "W":
            continue
        k = (m["Date"], m["Team"])
        batters = {r["Batter"] for r in d["batting"] if (r["Date"], r["Team"]) == k}
        others = {r["Bowler"] for r in d["bowling"] if (r["Date"], r["Team"]) == k} | \
                 {r.get("Fielder") or r.get("Keeper") for ds in ("fielding", "keeping") for r in d[ds] if (r["Date"], r["Team"]) == k}
        n = sum(1 for ds in ("fielding", "keeping") for r in d[ds] if (r["Date"], r["Team"]) == k)
        if not (others - {None}) <= batters:
            continue
        if best is None or n > best[0]:
            best = (n, k)
    return best[1]


def fantasy_pts(page, row):
    return page.evaluate("""(row) => { LIVE_SCORES = [row]; STREAMS.live = {live: false};
      return hlFantasyPoints(row).map(p => ({name: p.name, pts: p.pts, parts: p.parts})); }""", row)


def test_fantasy_matches_pipeline(browser, site_url):
    from fantasy import match_points
    d = _site_data()
    date, team = _parity_game(d)
    row = _live_row(d, date, team)
    expect = match_points(d, date, team)
    page, errors = open_site(browser, site_url)
    got = {p["name"]: p for p in fantasy_pts(page, row)}
    strip = lambda parts: {k: v for k, v in parts.items() if k not in ("bonus", "motm")}
    want = {p: {"pts": v["total"] - v["parts"].get("bonus", 0) - v["parts"].get("motm", 0), "parts": strip(v["parts"])} for p, v in expect.items()}
    # the page's part names follow the pipeline's, so a mismatch names the rule that differs; Man of the Match has its own test
    have = {p: {"pts": v["pts"] - v["parts"].get("motm", 0), "parts": strip(v["parts"])} for p, v in got.items()}
    assert have == want
    assert sum(1 for v in want.values() if v["parts"].get("catches") or v["parts"].get("run_outs") or v["parts"].get("stumpings")) >= 2   # the game really exercises fielding
    assert not errors


def test_fantasy_motm_only_at_the_result_and_from_site_data(browser, site_url):
    d = _site_data()
    date, team = _parity_game(d)
    row = _live_row(d, date, team)
    mo = next((x["MOTM"] for x in d["motm"] if (x["Date"], x["Team"]) == (date, team)), None)
    assert mo, "the chosen game has an award on the site"
    page, errors = open_site(browser, site_url)
    site_mo = page.evaluate("([a, b]) => (CRICKET_DATA.motm.find(r => r.Date === a && r.Team === b) || {}).MOTM", [date, team])
    got = {p["name"]: p for p in fantasy_pts(page, row)}
    assert (got[site_mo]["parts"].get("motm") == 10) == (site_mo in got)
    live = dict(row, status="live", result="")
    assert all("motm" not in p["parts"] and "win" not in p["parts"] for p in fantasy_pts(page, live))
    page.evaluate("() => { CRICKET_DATA.motm = []; }")
    assert all("motm" not in p["parts"] for p in fantasy_pts(page, row))
    assert not errors


FANT_INNS = """[{side: 'Hessle', us: true, runs: 200, wkts: 4, overs: '40', card: [
    {n: 'Ann A', site: 'A Ann', r: 100, b: 80, f4: 9, s6: 3, out: false, how: 'not out', ho: 'no'},
    {n: 'Bob B', site: 'B Bob', r: 52, b: 50, f4: 4, s6: 0, out: true, how: 'b X', ho: 'b'},
    {n: 'Cy C', site: 'C Cy', r: 0, b: 3, f4: 0, s6: 0, out: true, how: 'b X', ho: 'b'},
    {n: 'Di D', site: 'D Di', r: 0, b: 3, f4: 0, s6: 0, out: true, how: 'retired', ho: 'retired'},
    {n: 'Ed E', site: 'E Ed', r: 0, b: 3, f4: 0, s6: 0, out: false, how: 'not out', ho: 'no'},
    {n: 'Jo J', site: 'J Jo', r: 0, b: 3, f4: 0, s6: 0, out: true, how: 'out', ho: 'rtd'},
    {n: 'Ky K', site: 'K Ky', r: 0, b: 3, f4: 0, s6: 0, out: true, how: 'out', ho: 'rh'},
    {n: 'Lu L', site: 'L Lu', r: 0, b: 3, f4: 0, s6: 0, out: true, how: 'out', ho: 'rtno'}], bowling: []},
  {side: 'Test CC', us: false, runs: 90, wkts: 10, overs: '30', card: [
    {n: 'o1', r: 1, out: true, ho: 'ct', fielder: 'Fay F', bowler: 'Gus G'},
    {n: 'o2', r: 1, out: true, ho: 'ct', fielder: 'Fay F', bowler: 'Gus G'},
    {n: 'o3', r: 1, out: true, ho: 'ctb', fielder: null, bowler: 'Fay F'},
    {n: 'o4', r: 1, out: true, ho: 'st', fielder: 'Hal H', bowler: 'Gus G'},
    {n: 'o5', r: 1, out: true, ho: 'runout', fielder: 'Gus G', bowler: null},
    {n: 'o6', r: 1, out: true, ho: 'b', fielder: null, bowler: 'Gus G'},
    {n: 'o7', r: 1, out: false, ho: 'no', fielder: null, bowler: null}],
   bowling: [{n: 'Gus G', site: 'G Gus', w: 5, r: 20, o: '8', m: 2}, {n: 'Ivy I', site: 'I Ivy', w: 4, r: 30, o: '8', m: 0}]}]"""
FANT_SHEET = """[{n: 'Ann A', site: 'A Ann'}, {n: 'Fay F', site: 'F Fay'}, {n: 'Gus G', site: 'G Gus'}, {n: 'Hal H', site: 'H Hal', wk: true}, {n: 'Zed Z', site: 'Z Zed'}]"""


def fant_game(page, status="result", result="Hessle won by 5 wickets", extra=""):
    return page.evaluate("""([status, result, inns, sheet]) => {
      const g = {key: '01/01/2099|1st', team: '1st', opponent: 'Test CC', home: true, status, result, max_overs: 40, chase: null, match_id: 1,
        updated: new Date().toISOString(), sheet: new Function('return ' + sheet)(), innings: new Function('return ' + inns)()};
      LIVE_SCORES = [g]; STREAMS.live = {live: false};
      return hlFantasyPoints(g).reduce((o, p) => { o[p.name] = p; return o; }, {}); }""", [status, result, FANT_INNS, FANT_SHEET])


def test_fantasy_rules_on_a_synthetic_card(browser, site_url):
    page, errors = open_site(browser, site_url)
    r = fant_game(page)
    # Ann: 100 runs + 3 sixes (6) + hundred 20 (replaces fifty) + win 3
    assert r["A Ann"]["parts"] == {"runs": 100, "sixes": 6, "hundred": 20, "win": 3} and r["A Ann"]["pts"] == 129
    assert r["B Bob"]["parts"] == {"runs": 52, "fifty": 10, "win": 3}
    assert r["C Cy"]["parts"] == {"duck": -8, "win": 3} and r["C Cy"]["pts"] == -5   # out for nought
    assert "duck" not in r["D Di"]["parts"] and "duck" not in r["E Ed"]["parts"]      # retired, and not out
    assert all("duck" not in r[n]["parts"] for n in ("J Jo", "K Ky", "L Lu"))         # Play-Cricket codes rtd, rh, rtno
    # Gus: 5 wickets 60 + 2 maidens 8 + five-for 16 (replaces four) + run out 10 + win
    assert r["G Gus"]["parts"] == {"wickets": 60, "maidens": 8, "five_wkts": 16, "run_outs": 10, "win": 3}
    assert r["I Ivy"]["parts"] == {"wickets": 48, "four_wkts": 8, "win": 3} and "Ivy I" not in r
    # Fay: two catches plus a caught-and-bowled = three catches and the bonus
    assert r["F Fay"]["parts"] == {"catches": 15, "three_catches": 4, "win": 3}
    assert r["H Hal"]["parts"] == {"stumpings": 8, "win": 3}
    assert r["Z Zed"]["parts"] == {"win": 3} and r["Z Zed"]["pts"] == 3                # on the sheet, did not bat: played
    assert not errors


def test_fantasy_no_win_for_a_loss_and_provisional_before_the_result(browser, site_url):
    page, errors = open_site(browser, site_url)
    assert all("win" not in p["parts"] for p in fant_game(page, result="Test CC won by 8 wickets").values())
    assert all("win" not in p["parts"] for p in fant_game(page, status="live", result="").values())
    assert all("win" not in p["parts"] for p in fant_game(page, result="Match tied").values())
    # the opponent spelt differently in the result text is still not a Hessle win
    assert all("win" not in p["parts"] for p in fant_game(page, result="Driffield Town CC won by 5 wickets").values())
    assert all("win" in p["parts"] for p in fant_game(page, result="Hessle Cricket Club won by 5 runs").values())
    page.evaluate("() => { renderWatch(); }")
    assert not errors


def test_fantasy_tab_html(browser, site_url):
    page, errors = open_site(browser, site_url)
    fant_game(page, status="live", result="")
    html = page.evaluate("() => hlFantasy(LIVE_SCORES[0])")
    assert "Provisional until the result" in html
    assert html.index("A Ann") < html.index("G Gus")   # 129 before 97
    pts = [int(x) for x in page.evaluate("() => [...new DOMParser().parseFromString(hlFantasy(LIVE_SCORES[0]), 'text/html').querySelectorAll('.hl-today b')].map(b => b.textContent)")]
    assert pts == sorted(pts, reverse=True)
    # names are escaped
    page.evaluate("() => { LIVE_SCORES[0].sheet.push({n: 'X <img src=x onerror=alert(1)>', site: null}); }")
    out = page.evaluate("() => hlFantasy(LIVE_SCORES[0])")
    assert "<img" not in out and "&lt;img" in out
    assert "undefined" not in out and "NaN" not in out
    # old rows without a card or a sheet still render
    assert "No points yet" in page.evaluate("() => hlFantasy({status: 'live', team: '1st', innings: [], sheet: []})")
    assert "No points yet" in page.evaluate("() => hlFantasy({status: 'live', team: '1st'})")
    assert not errors


def test_fantasy_tab_shows_in_the_panel(browser, site_url):
    page, errors = open_site(browser, site_url)
    fant_game(page, status="live", result="")
    page.evaluate("() => { HL.tab = 'fantasy'; showPage('watch'); renderWatch(); }")
    assert "Provisional until the result" in page.inner_text("#hl .hl-body")
    assert not errors


# ---- final review fixes ----

def test_orphan_stream_survives_the_minute_refresh(browser, site_url):
    """A live stream that matches no listed game plays in #watch-live: the every-minute refresh must not rebuild its iframe."""
    page, errors = open_site(browser, site_url)
    game = "[g('1st', {status: 'live', innings: [inn('Hessle', true, 120, 3, '25.0')]})]"
    for stream in ({"live": True, "id": "abc123", "team": None, "title": "Hessle CC live"},
                   {"live": True, "id": "xyz789", "team": "2nd", "opponent": "Other CC"}):
        setup(page, game, stream)
        assert page.locator("#watch-live iframe").count() == 1 and page.locator("#hl iframe").count() == 0
        assert stream["id"] in page.get_attribute("#watch-live iframe", "src")
        page.evaluate("() => { document.querySelector('#watch-live iframe').dataset.mark = 'x'; LIVE_SCORES[0].innings[0].runs = 130; renderLiveScores(); }")
        assert page.evaluate("() => document.querySelector('#watch-live iframe').dataset.mark") == "x"
        assert "130" in page.inner_text(".hl-score")
    # the stream ends: the card goes; a stream for the listed game moves into Hessle Live
    page.evaluate("() => { STREAMS.live = {live: false}; renderLiveScores(); }")
    assert page.locator("#watch-live iframe").count() == 0
    page.evaluate("() => { STREAMS.live = {live: true, id: 'abc123', team: '1st'}; renderLiveScores(); }")
    assert page.locator("#watch-live iframe").count() == 0 and page.locator("#hl iframe").count() == 1
    assert not errors


def test_timed_game_chase_has_no_null_balls(browser, site_url):
    page, errors = open_site(browser, site_url)
    page.evaluate("() => { HL_PC = {}; }")
    live_game(page, "[{side: 'Test CC', us: false, runs: 180, wkts: 6, overs: '40.0', card: [], bowling: []}, {side: 'Hessle', us: true, runs: 100, wkts: 2, overs: '20.0', card: [], bowling: []}]")
    page.evaluate("() => { LIVE_SCORES[0].max_overs = null; LIVE_SCORES[0].chase = {target: 181, need: 81, balls_left: null, batting: 'Hessle'}; hlRender(); }")
    txt = page.inner_text("#hl .hl-sum")
    assert "Target 181" in txt and "81" in txt and "Run rate 5.00" in txt
    assert "null" not in txt and "balls" not in txt and "an over" not in txt
    assert "/null" not in page.inner_text(".hl-score") and "ov)" in page.inner_text(".hl-score")
    assert not errors


def test_live_numbers_are_coerced_before_html(browser, site_url):
    page, errors = open_site(browser, site_url)
    bad = "'<img src=x onerror=alert(1)>'"
    page.evaluate("() => { HL_PC = {}; }")
    # strings and HTML where numbers belong: score line, chase line, a Hessle bowler's figures
    live_game(page, "[{side: 'Test CC', us: false, runs: %s, wkts: %s, overs: %s, card: [], bowling: []},"
                    " {side: 'Hessle', us: true, runs: 100, wkts: 2, overs: '20.0', card: [], bowling: []}]" % (bad, bad, bad))
    page.evaluate("(bad) => { LIVE_SCORES[0].max_overs = bad; LIVE_SCORES[0].chase = {target: bad, need: bad, balls_left: bad, batting: 'Hessle'}; hlRender(); }", bad.strip("'"))
    html = page.inner_html("#hl")
    html = re.sub(r'<img class="hl-crest"[^>]*>', '', html)   # Hessle's own badge
    assert "<img" not in html and "onerror" not in html
    assert "undefined" not in page.inner_text("#hl") and "NaN" not in page.inner_text("#hl")
    # bowling figures and overs bowled (Hessle bowling and their bowlers)
    live_game(page, "[{side: 'Test CC', us: false, runs: 50, wkts: 1, overs: '10.0', card: [], bowling: [{n: 'W Man', w: %s, r: %s, o: %s, m: 0, pid: '8', site: null}]}]" % (bad, bad, bad))
    assert "<img src=x" not in page.inner_html("#hl") and "onerror" not in page.inner_html("#hl")
    assert page.evaluate("(b) => hlBowlerRow({n: 'X', w: b, r: b, o: b}, null, '2099-01-01')", bad.strip("'")).count("<img") == 0
    assert page.evaluate("(b) => hlBatterRow({n: 'X', r: b, b: b, out: false}, null, '2099-01-01')", bad.strip("'")).count("<img") == 0
    # an old row with no overs shows no "( ov)"
    page.evaluate("() => { LIVE_SCORES[0].innings[0].overs = undefined; hlRender(); }")
    assert "( ov)" not in page.inner_text(".hl-score") and "(/" not in page.inner_text(".hl-score")
    # an innings break with a string total: no "1801" from "180" + 1
    page.evaluate("() => { LIVE_SCORES[0].status = 'innings break'; LIVE_SCORES[0].innings[0].runs = '180'; hlRender(); }")
    assert "1801" not in page.inner_text("#hl-panel")
    assert not errors


def test_string_runs_add_not_concatenate(browser, site_url):
    """Season and career totals add today's runs and wickets: a string from the feed must not glue onto the total."""
    page, errors = milestone_page(browser, site_url, 0, 3980)
    live_game(page, "[{side: 'Hessle', us: true, runs: 40, wkts: 1, overs: '10.0', bowling: [], card: [{n: 'M Man', r: '25', b: 20, out: false, pid: '9', site: 'Milestone Man'}]}]")
    txt = page.inner_text("#hl .hl-rows li").replace("\n", " ")
    assert "Career avg 3980.0" in txt and "398025" not in txt.replace(",", "")      # not a number: counts as nothing, not "3980" + "25"
    page.evaluate("""() => { CRICKET_DATA.bowling.push({Date: '2001-05-05', Team: '1st', Opponent: 'Old CC', Bowler: 'Wicket Man', Overs: 10, Maidens: 0, Runs: 40, Wickets: 98});
      _FX.games = null; _PF2C = null; HL_CAREER = {src: null, by: {}}; }""")
    live_game(page, "[{side: 'Test CC', us: false, runs: 90, wkts: 2, overs: '20.0', card: [], bowling: [{n: 'W Man', w: '3', r: 20, o: '6.0', m: 1, pid: '8', site: 'Wicket Man'}]}]")
    txt = page.inner_text("#hl").replace("\n", " ")
    assert "passes" not in txt and "983" not in txt                              # '3' counts as nothing: still 98, not 101
    assert not errors


def test_fantasy_result_note_names_rating_and_motm(browser, site_url):
    page, errors = open_site(browser, site_url)
    fant_game(page)
    html = page.evaluate("() => hlFantasy(LIVE_SCORES[0])")
    assert "before the match rating bonus and Man of the Match" in html
    assert not errors


def test_chase_meter_bars_and_pace(browser, site_url):
    """The chase shows runs and balls as two bars, and says who is ahead of the rate from Hessle's point of view."""
    page, errors = open_site(browser, site_url)
    page.evaluate("() => { HL_PC = {}; }")
    live_game(page, "[{side: 'Test CC', us: false, runs: 180, wkts: 6, overs: '40.0', card: [], bowling: []}, {side: 'Hessle', us: true, runs: 100, wkts: 2, overs: '20.0', card: [], bowling: []}]")
    page.evaluate("() => { LIVE_SCORES[0].chase = {target: 181, need: 81, balls_left: 120, batting: 'Hessle'}; hlRender(); }")
    bars = page.evaluate("() => [...document.querySelectorAll('#hl .hl-sum .hl-bar')].map(b => [b.querySelector('.hl-bl').textContent, b.querySelector('.hl-track span').style.width, b.querySelector('.hl-bv').textContent])")
    # both rates on one scale: the larger (5.00) at 1/1.3 of the track, so the gap between them is visible
    assert bars == [["Scoring at", "76.9%", "5.00"], ["Needed", "62.3%", "4.05"]]
    assert page.inner_text("#hl .hl-pace") == "0.95 an over ahead of the rate" and page.locator("#hl .hl-pace.good").count() == 1
    # the opposition chasing and ahead of the rate is bad news for Hessle
    page.evaluate("() => { const g = LIVE_SCORES[0]; g.innings = [{side: 'Hessle', us: true, runs: 180, wkts: 6, overs: '40.0'}, {side: 'Test CC', us: false, runs: 100, wkts: 2, overs: '20.0'}]; g.chase = {target: 181, need: 81, balls_left: 120, batting: 'Test CC'}; hlRender(); }")
    assert page.inner_text("#hl .hl-pace") == "0.95 an over ahead of the rate" and page.locator("#hl .hl-pace.bad").count() == 1
    assert "Test CC need" in page.inner_text("#hl .hl-sum")
    assert not errors


def test_batting_first_shows_overs_and_projection(browser, site_url):
    page, errors = open_site(browser, site_url)
    page.evaluate("() => { HL_PC = {}; }")
    live_game(page, "[{side: 'Hessle', us: true, runs: 100, wkts: 2, overs: '20.0', card: [], bowling: []}]")
    txt = page.inner_text("#hl .hl-sum").replace("\n", " ")
    assert "5.00 run rate" in txt and "200 on course for" in txt and "Overs 20.0 / 40" in txt
    assert page.locator("#hl .hl-pace").count() == 0
    assert not errors


def test_player_cards_show_rate_boundaries_and_economy(browser, site_url):
    page, errors = open_site(browser, site_url)
    page.evaluate("() => { HL_PC = {}; }")
    live_game(page, "[{side: 'Hessle', us: true, runs: 60, wkts: 0, overs: '10.0', card: [{n: 'A Bat', r: 40, b: 32, f4: 5, s6: 1, out: false}], bowling: []}]")
    txt = page.inner_text("#hl .hl-card").replace("\n", " ")
    assert "SR 125" in txt and "5 fours" in txt and "1 six" in txt and page.inner_text("#hl .hl-big").replace("\n", "") == "40(32)"
    live_game(page, "[{side: 'Test CC', us: false, runs: 60, wkts: 2, overs: '10.0', card: [], bowling: [{n: 'B Bowl', o: '6', m: 1, r: 21, w: 2}]}]")
    txt = page.inner_text("#hl .hl-card").replace("\n", " ")
    assert "6 ov" in txt and "1 maiden" in txt and "Econ 3.50" in txt and page.inner_text("#hl .hl-big") == "2/21"
    assert not errors


def test_demo_link_opens_watch_with_a_made_up_game(browser, site_url):
    page, errors = open_site(browser, site_url)
    assert page.evaluate("() => HL_DEMO") is False and page.evaluate("() => hlGames().length") == 0
    page.goto(site_url + "/index.html?demo=live")
    page.wait_for_selector("#hl .hl-cols", timeout=30000)
    assert page.evaluate("() => document.querySelector('.page.active').id") == "page-watch"
    assert "Demo: made-up scores" in page.inner_text("#hl .hl-head")
    assert "stream plays here" in page.inner_text("#hl-stream")
    g = page.evaluate("() => hlGames()[0]")
    assert g["demo"] and len(g["sheet"]) == 11 and all(p["site"] for p in g["sheet"])
    # the demo's players are real: their career figures come from the site
    assert page.locator("#hl .hl-avg").count() == 2 and page.locator("#hl .hl-sum .hl-bar").count() == 2
    for tab in ["scorecard", "h2h", "fantasy", "live"]:
        page.evaluate(f"() => hlTab('{tab}')")
        assert page.inner_text("#hl .hl-body").strip()
    assert not errors


def test_averages_count_today_and_dash_with_no_dismissals(browser, site_url):
    page, errors = milestone_page(browser, site_url, 0, 300)                     # 300 runs, one dismissal, all in 2001
    row = "[{side: 'Hessle', us: true, runs: 40, wkts: 1, overs: '10.0', bowling: [], card: [{n: 'M Man', r: 30, b: 20, out: %s, pid: '9', site: 'Milestone Man'}]}]"
    live_game(page, row % "false")
    txt = page.inner_text("#hl .hl-avg").replace("\n", " ")
    assert "Career avg 330.0" in txt and "Season avg –" in txt                    # not out: no new dismissal; no innings in 2099 before today
    # a bowler with no wickets anywhere: nothing to divide by, so a dash rather than a number
    live_game(page, "[{side: 'Test CC', us: false, runs: 30, wkts: 0, overs: '5.0', card: [], bowling: [{n: 'N Bowler', w: 0, r: 30, o: '5.0', m: 0, pid: '7', site: 'Brand New Bowler'}]}]")
    txt = page.inner_text("#hl .hl-avg").replace("\n", " ")
    assert "Season avg –" in txt and "Career avg –" in txt
    assert not errors


def test_scorebug_pair_and_bowling_table(browser, site_url):
    page, errors = open_site(browser, site_url)
    page.evaluate("() => { HL_PC = {}; }")
    live_game(page, "[{side: 'Test CC', us: false, runs: 186, wkts: 8, overs: '40.0', card: [], bowling: []}, {side: 'Hessle', us: true, runs: 110, wkts: 3, overs: '27.2', bowling: [{n: 'A Ward', o: '7', m: 1, r: 30, w: 2}, {n: 'P Green', o: '7', m: 0, r: 34, w: 1}, {n: 'S Hall', o: '6.2', m: 0, r: 31, w: 2}], card: [{n: 'A One', r: 26, b: 30, out: false}, {n: 'B Two', r: 12, b: 17, out: false}, {n: 'C Three', r: 22, b: 25, out: true}]}]")
    bug = page.inner_text("#hl .hl-bug").replace("\n", " ")
    assert "110/3" in bug and "27.2" in bug and "Test CC" in bug and "186/8" in bug and page.locator("#hl .hl-bug-main.us").count() == 1
    assert page.inner_text("#hl .hl-pair p").replace("\n", " ") == "A 26 Between them 38 B 12"
    rows = page.evaluate("() => [...document.querySelectorAll('#hl .hl-btab tbody tr')].map(r => [r.className, [...r.children].map(c => c.textContent)])")
    # best figures: most wickets, then fewest runs (Ward 2/30 beats Hall 2/31)
    assert rows[0] == ["best", ["A Ward", "7", "1", "30", "2"]] and rows[2][0] == "" and len(rows) == 3
    # one innings so far: the other side is yet to bat
    live_game(page, "[{side: 'Hessle', us: true, runs: 40, wkts: 1, overs: '8.0', card: [], bowling: []}]")
    assert "Yet to bat" in page.inner_text("#hl .hl-bug")
    assert not errors


def test_opposition_batters_are_tiles_with_their_record(browser, site_url):
    page, errors = open_site(browser, site_url)
    page.evaluate("""() => { HL_PC = {}; DETAIL_READY = true;
      CRICKET_DATA.opp_batting = [{Date: '2020-06-06', Team: '1st', Opponent: 'Test CC', Batter: 'Big Hitter', BatterId: '555', Runs: 60}]; }""")
    live_game(page, "[{side: 'Test CC', us: false, runs: 90, wkts: 2, overs: '20.0', card: [{n: 'B Hitter', r: 33, b: 25, f4: 4, out: false, pid: '555'}, {n: 'N Other', r: 5, b: 9, out: false}], bowling: []}]")
    tiles = page.locator("#hl .hl-tiles li.hl-card.them")
    assert tiles.count() == 2
    assert "SR 132" in tiles.nth(0).inner_text() and "v Hessle: 1 game, 60 runs" in tiles.nth(0).inner_text() and "v Hessle" not in tiles.nth(1).inner_text()
    assert not errors


def test_contexts_do_not_pile_up(browser):
    """Runs last in this file: conftest's fixture has closed every earlier test's browser contexts."""
    assert len(browser.contexts) == 0, f"{len(browser.contexts)} browser contexts left open"

"""Hessle Live shell on the Watch page: games, team chips, the stream, and what each state shows."""
import pathlib

from conftest import open_site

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
    assert page.locator("#hl [role=tab]").count() == 4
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

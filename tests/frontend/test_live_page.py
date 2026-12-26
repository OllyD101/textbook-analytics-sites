"""The matchday live page (Watch during a game): today's games, the scoreboard and its red panel, the big moments,
the pinned video, the tabs and the result."""
from conftest import open_site
from league_fixtures import serve_league
from test_hessle_live import setup

CHASE = """[g('1st', {status: 'live', opponent: 'North Ferriby', max_overs: 40,
   chase: {target: 187, need: 77, balls_left: 76, batting: 'Hessle'},
   wc: {us: 38, them: 62, par: 171, proj: null}, wch: [[0, 50], [120, 30], [240, 27], [300, 51], [404, 38]],
   sh: [[240, 0, 186, 8], [330, 1, 58, 1], [374, 1, 91, 3], [404, 1, 110, 3]],
   fow: [{i: 1, w: 1, r: 14, r0: 9, o: '4.0', n: 'Ethan Chappell'}, {i: 1, w: 2, r: 58, r0: 50, o: '15.0', n: 'Joel Connell'}, {i: 1, w: 3, r: 91, r0: 58, o: '25.0', n: 'Mark Chappell'}],
   innings: [Object.assign(inn('North Ferriby', false, 186, 8, '40.0'), {}),
             Object.assign(inn('Hessle', true, 110, 3, '27.2'), {card: [
               {n: 'Ethan Chappell', r: 9, b: 14, out: true, how: 'b Green'}, {n: 'Joel Connell', r: 27, b: 33, out: true, how: 'lbw b Ward'},
               {n: 'Mark Chappell', r: 31, b: 44, out: true, how: 'c Hall b Ward'}, {n: 'Najeeb Shah', r: 26, b: 30}, {n: 'Jordan Callis', r: 12, b: 17}]})]}),
  g('2nd', {status: 'live', opponent: 'Welton', home: false, wc: {us: 64, them: 36, par: 165, proj: 195}, innings: [inn('Hessle', true, 74, 1, '14.0')]})]"""


def test_todays_games_with_badges_and_chances(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    setup(page, CHASE)
    cards = page.locator(".hl-chips .hl-game")
    assert cards.count() == 2
    first = cards.nth(0).inner_text()
    assert "1st XI" in first and "110/3" in first and "38%" in first
    assert cards.nth(0).locator("img").count() >= 1                       # the opponent's badge
    assert errors == []


def test_score_card_with_both_badges_chase_and_wincast(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    setup(page, CHASE)
    head = page.locator("#hl-head")
    assert head.locator(".hl-score img").count() == 2                     # Hessle’s badge and theirs
    t = head.inner_text()
    assert "77" in t and "to win from\n12.4 overs" in t
    assert "Hessle 38%" in t.replace("\n", " ")
    page.evaluate("() => hlTab('wincast')")
    assert page.locator("#hl .wcc polyline").count() == 1               # how it has moved
    assert errors == []


def test_batting_first_shows_heading_for_and_par(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    setup(page, CHASE)
    page.evaluate("() => hlTeam('2nd')")
    t = page.inner_text("#hl-head")
    assert "heading for" in t and "195" in t and "Par" in t and "165" in t
    assert page.locator("#hl-stream").inner_html() == ""                # away: no stream
    page.evaluate("() => { LIVE_SCORES[1].status = 'not started'; LIVE_SCORES[1].innings = []; hlRender(); }")
    assert "aren’t filmed" in page.inner_text("#hl")                    # and before play it says why
    assert errors == []


def test_video_shows_first_and_stays_put_while_you_read(browser, site_url):
    stream = {"live": True, "id": "abc123", "team": "1st", "opponent": "North Ferriby"}
    page, errors = open_site(browser, site_url, width=390, height=844, touch=True)
    setup(page, CHASE, stream)
    assert page.locator("#hl iframe").count() == 1                      # no button to press first
    assert page.locator("#hl-stream").bounding_box()["y"] < page.locator("#hl-head").bounding_box()["y"]
    assert not page.locator("#hl-slim").is_visible()
    page.evaluate("() => window.scrollTo(0, 900)")
    page.wait_for_function("() => document.getElementById('hl-slim').classList.contains('on')")
    # still at the top of the screen, once the page has finished sliding in (it moves a few pixels as it opens)
    page.wait_for_function("() => Math.abs(document.getElementById('hl-stream').getBoundingClientRect().top) <= 1")
    assert "110/3" in page.inner_text("#hl-slim") and "77 to win" in page.inner_text("#hl-slim")
    page.evaluate("() => window.scrollTo(0, 0)")
    page.wait_for_function("() => !document.getElementById('hl-slim').classList.contains('on')")
    page.set_viewport_size({"width": 844, "height": 390})               # on its side the video would fill the screen: it scrolls away
    page.evaluate("() => window.scrollTo(0, 700)")
    page.wait_for_timeout(200)
    assert page.locator("#hl-stream").bounding_box()["y"] < -100
    assert errors == []


def test_tabs_include_rivals_and_scouting(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    serve_league(page)
    setup(page, CHASE.replace("opponent: 'North Ferriby'", "opponent: 'Cottingham CC'", 1))
    tabs = page.locator(".hl-tabs [role=tab]").all_inner_texts()
    assert tabs == ["Live", "Scorecard", "WinCast", "Rivals", "Scouting", "Fantasy"]
    page.locator(".hl-tabs [role=tab]", has_text="Scouting").click()
    page.wait_for_selector("#hl-scout .sc-xi", timeout=15000)
    assert errors == []


def test_last_five_overs_latest_wicket_and_fall_of_wickets(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    setup(page, CHASE)
    t = " ".join(page.inner_text("#hl .hl-body").split())
    assert "The last 5 overs 19 runs, 0 wickets 3.8 an over" in t        # 110/3 now, 91/3 five overs back
    assert "Last wicket Mark Chappell 31 (44) c Hall b Ward. Hessle were 91/3" in t
    assert "Fall of wickets 91/3 Mark Chappell 31 over 25 58/2 Joel Connell 27 over 15 14/1 Ethan Chappell 9 over 4" in t
    assert errors == []


# what each check brings, as changes to CHASE's first game
STEP = "() => { const g = LIVE_SCORES[0], i = g.innings[1]; %s; renderLiveScores(); }"


def test_big_moments_take_over_then_the_score_comes_back(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    setup(page, CHASE)
    assert page.locator(".hl-moment").count() == 0                       # nothing for what happened before you opened it
    tall = page.locator("#hl-head").bounding_box()["height"]
    page.evaluate(STEP % "i.card[3].r = 52; i.runs = 136")
    assert "Fifty for\nShah" in page.inner_text(".hl-moment") and "136/3" in page.inner_text(".hl-moment")
    assert abs(page.locator("#hl-head").bounding_box()["height"] - tall) <= 2      # the page below doesn't jump
    page.evaluate(STEP % "g.updated = 'x'")                              # a refresh in the middle leaves it up
    assert page.locator(".hl-moment").count() == 1
    page.clock.run_for(10100)
    assert page.locator(".hl-moment").count() == 0 and "136/3" in page.inner_text(".hl-score")
    # a wicket, then the batter who follows it
    page.evaluate(STEP % "i.card[4].out = true; i.card[4].ho = 'ct'; i.card[4].fielder = 'P Hall'; i.card[4].bowler = 'A Ward'; i.wkts = 4; g.wch.push([410, 30]); i.card.push({n: 'Steven Cooper', site: 'Steven Cooper', r: 1, b: 1})")
    t = page.inner_text(".hl-moment")
    assert "Callis\nout for 12" in t and "Caught Hall, bowled Ward" in t and "Hessle 30%, down 8" in t and page.locator(".hl-moment .dark").count() == 1
    page.clock.run_for(10100)
    t = page.inner_text(".hl-moment")
    assert "New batter, number 6" in t and "Steven\nCooper" in t
    page.clock.run_for(10100)
    assert page.locator(".hl-moment").count() == 0
    # the win
    page.evaluate(STEP % "g.status = 'result'; g.result = 'Hessle CC - 1st XI - Won'; i.runs = 187; g.chase = null; g.wc = null")
    t = page.inner_text(".hl-moment")
    assert "Hessle\nwin" in t and "Hessle won by 6 wickets" in t
    assert errors == []


def test_moments_when_we_bowl_and_after_time_away(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    setup(page, """[g('1st', {status: 'live', opponent: 'Welton', innings: [Object.assign(inn('Welton', false, 80, 2, '20.0'), {
      card: [{n: 'T Smith', r: 44, b: 51}, {n: 'R Patel', r: 12, b: 20}], bowling: [{n: 'J Connell', site: 'Joel Connell', o: '8', r: 20, w: 2, m: 1}, {n: 'O Waterson', site: 'Owen Waterson', o: '6', r: 30, w: 0}]})]})]""")
    step = "() => { const i = LIVE_SCORES[0].innings[0]; %s; renderLiveScores(); }"
    page.evaluate(step % "Object.assign(i.card[1], {out: true, ho: 'ct', fielder: 'J Callis', bowler: 'J Connell'}); i.bowling[0].w = 3; i.bowling[0].o = '9'; i.wkts = 3")
    t = page.inner_text(".hl-moment")
    assert "Connell\nstrikes" in t and "Patel caught Callis, 12" in t and "3-20 today" in t and page.locator(".hl-moment .dark").count() == 0
    page.clock.run_for(10100)
    page.evaluate(step % "i.bowling[1].o = '7'")                         # Waterson has bowled since the last check
    page.evaluate("() => hlStripTo('who')")
    assert "Owen Waterson bowling" in page.inner_text("#hl .hl-red")
    page.clock.run_for(600000)                                           # the phone was away for ten minutes: no old news
    page.evaluate(step % "i.card[0].r = 60")
    assert page.locator(".hl-moment").count() == 0
    page.evaluate(step % "i.card[0].r = 101; i.card[0].n = '<b>T</b> Smith'")
    assert "<b>T" not in page.inner_html("#hl-head")
    assert errors == []


def test_wincast_swings_name_the_wickets_and_stands(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    setup(page, CHASE)
    got = page.evaluate("""() => { const g = LIVE_SCORES[0];
      g.wch = [[0, 50], [240, 40], [258, 38], [264, 30], [324, 46], [330, 36], [384, 60], [390, 48], [404, 50]];
      return hlSwings(g).map(s => [s.d, s.what, s.when]); }""")
    assert [16, "Hessle add 36 for the 2nd wicket", "Overs 5 to 15"] in got and [-12, "Mark Chappell out", "Over 25"] in got
    assert all(abs(a[0]) >= abs(b[0]) for a, b in zip(got, got[1:])) and len(got) <= 5
    assert errors == []


def test_result_gives_the_margin_only_when_the_scores_agree(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    f = """([res, a, b]) => hlMargin({result: res, innings: [{us: false, runs: a[0], wkts: a[1]}, {us: true, runs: b[0], wkts: b[1]}]})"""
    won, lost = "Hessle CC - 1st XI - Won", "Welton CC - 2nd XI - Won"
    assert page.evaluate(f, [won, [201, 9], [206, 7]]) == "Hessle won by 3 wickets"
    assert page.evaluate(f, [lost, [201, 9], [200, 10]]) == "Welton CC won by 1 run"
    assert page.evaluate(f, [won, [201, 9], [180, 10]]) == "Hessle won"          # rain rules, or a mistake: say no more than we know
    assert page.evaluate(f, ["Abandoned", [201, 9], [80, 2]]) == "Abandoned"
    assert errors == []


def test_your_own_fantasy_team_counts_the_captain_twice(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    setup(page, CHASE)
    page.evaluate("() => hlTab('fantasy')")
    assert "Sign in to Fantasy" in page.inner_text(".hl-mine")
    page.evaluate("""() => { HL_MINE = {iso: hlDate(LIVE_SCORES[0]), team: {players: ['Joel Connell', 'Najeeb Shah', 'Nobody Today'], captain: 'Nobody Today', vice: 'Joel Connell', chip: null}}; hlRender(); }""")
    t = " ".join(page.inner_text(".hl-mine").split())
    assert "2 of your 11 are playing" in t and "Connell is captain" in t and t.endswith(" 80")      # 27 twice, and 26: the captain isn't playing, so the vice-captain
    assert errors == []


def test_page_heading_hidden_and_replays_set_apart_while_live(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    setup(page, CHASE)
    assert not page.locator("#page-watch > .pg-head").is_visible()
    assert page.locator("#page-watch .wt-replays-h").is_visible()
    page.evaluate("() => { LIVE_SCORES = []; renderWatch(); }")
    assert page.locator("#page-watch > .pg-head").is_visible()
    assert errors == []


def test_turning_a_phone_never_restarts_the_stream(browser, site_url):
    stream = {"live": True, "id": "abc123", "team": "1st", "opponent": "North Ferriby"}
    page, errors = open_site(browser, site_url, width=932, height=430)      # a phone on its side
    setup(page, CHASE, stream)
    page.evaluate("() => document.querySelector('#hl iframe').dataset.mark = 'x'")
    page.set_viewport_size({"width": 430, "height": 932})
    page.evaluate("() => hlRender()")
    assert page.evaluate("() => document.querySelector('#hl iframe') && document.querySelector('#hl iframe').dataset.mark") == "x"
    assert errors == []


def test_game_card_badge_is_the_batting_sides(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    setup(page, CHASE)
    assert page.locator(".hl-chips .hl-game").nth(1).locator("img.hl-crest[src='logo.png']").count() == 1   # Hessle batting at Welton
    assert errors == []


def test_a_game_still_going_opens_before_a_finished_one(browser, site_url):
    """Seen in the match-day rehearsal: the 2nd XI's finished game (it had the stream) opened over the 1st XI's last-wicket chase."""
    page, errors = open_site(browser, site_url, width=390)
    done = CHASE.replace("g('2nd', {status: 'live',", "g('2nd', {status: 'result', result: 'Welton CC - 2nd XI - Won',")
    setup(page, done, {"live": True, "id": "abc123", "team": "2nd", "opponent": "Welton"})
    assert page.evaluate("() => HL.team") == "1st"
    page.evaluate("() => hlTeam('2nd')")
    assert "Welton CC won" in page.inner_text("#hl") 
    cards = page.evaluate("() => LIVE_SCORES.map(_lsCard)")
    assert "Welton CC won" in cards[1] and "ls-done" not in cards[1]     # green is for a win
    assert page.evaluate("() => [resultWords('Hessle CC - 1st XI - Won'), resultWords('Abandoned'), resultWords('')]") == ["Hessle won", "Abandoned", ""]
    assert errors == []

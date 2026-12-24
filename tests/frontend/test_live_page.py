"""The matchday live page (Watch during a game): today's games, the score card with badges, WinCast and its worm,
the folded stream on phones, the tabs, the last 5 overs, the latest wicket and the fall of wickets."""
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
    head = page.locator(".hl-head")
    assert head.locator(".hl-bug img").count() == 2                     # Hessle’s badge and theirs
    t = head.inner_text()
    assert "77" in t and "76" in t and "need" in t
    assert "Hessle 38%" in t.replace("\n", " ")
    assert head.locator(".wc-chart, svg").count() >= 1                   # the worm
    assert errors == []


def test_batting_first_shows_heading_for_and_par(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    setup(page, CHASE)
    page.evaluate("() => hlTeam('2nd')")
    t = page.inner_text(".hl-head")
    assert "Heading for" in t and "195" in t and "Par" in t and "165" in t
    assert "aren’t filmed" in page.inner_text("#hl")                    # away: no stream, and it says why
    assert errors == []


def test_stream_folds_on_phones_and_opens_on_tap(browser, site_url):
    stream = {"live": True, "id": "abc123", "team": "1st", "opponent": "North Ferriby"}
    page, errors = open_site(browser, site_url, width=390)
    setup(page, CHASE, stream)
    assert page.locator("#hl iframe").count() == 0
    page.click("#hl .hl-watchbtn")
    assert page.locator("#hl iframe").count() == 1
    page, errors = open_site(browser, site_url, width=1280)
    setup(page, CHASE, stream)
    assert page.locator("#hl iframe").count() == 1                      # laptops show it straight away
    assert errors == []


def test_tabs_include_rivals_and_scouting(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    serve_league(page)
    setup(page, CHASE.replace("opponent: 'North Ferriby'", "opponent: 'Cottingham CC'", 1))
    tabs = page.locator(".hl-tabs [role=tab]").all_inner_texts()
    assert tabs == ["Live", "Scorecard", "Rivals", "Scouting", "Fantasy"]
    page.locator(".hl-tabs [role=tab]", has_text="Scouting").click()
    page.wait_for_selector("#hl-scout .sc-xi", timeout=15000)
    assert errors == []


def test_last_five_overs_latest_wicket_and_fall_of_wickets(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    setup(page, CHASE)
    l5 = page.inner_text(".hl-last5")
    assert "19" in l5 and "3.8" in l5                                    # 110/3 now, 91/3 five overs back
    lw = page.inner_text(".hl-lastw")
    assert "Mark Chappell" in lw and "31" in lw and "91/3" in lw
    fw = page.inner_text(".hl-fow")
    assert "1-14" in fw and "2-58" in fw and "3-91" in fw and "Joel Connell" in fw
    assert errors == []


def test_page_heading_hidden_and_replays_set_apart_while_live(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    setup(page, CHASE)
    assert not page.locator("#page-watch > .pg-head").is_visible()
    assert page.locator("#page-watch .wt-replays-h").is_visible()
    page.evaluate("() => { LIVE_SCORES = []; renderWatch(); }")
    assert page.locator("#page-watch > .pg-head").is_visible()
    assert errors == []


def test_turning_a_phone_never_folds_a_playing_stream(browser, site_url):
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
    assert "Welton CC won" in page.inner_text("#hl") and "from the Hessle ground" not in page.inner_text("#hl")
    cards = page.evaluate("() => LIVE_SCORES.map(_lsCard)")
    assert "Welton CC won" in cards[1] and "ls-done" not in cards[1]     # green is for a win
    assert page.evaluate("() => [resultWords('Hessle CC - 1st XI - Won'), resultWords('Abandoned'), resultWords('')]") == ["Hessle won", "Abandoned", ""]
    assert errors == []

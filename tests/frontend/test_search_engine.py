"""Search never drops part of a question: a condition is in the answer, or there's no answer. And it reads what people type."""
import re

import pytest

from conftest import open_site

ASK = """async q => { QX.asked = null; let r = qxReply(q); for (let i = 0; i < 80 && r.wait; i++) { try { await r.wait(); } catch (e) {} r = qxReply(q); }
  const d = document.createElement('div'); d.innerHTML = r.html; d.querySelectorAll('*').forEach(e => e.append(' ')); return { ok: !!r.ok, text: d.textContent.replace(/\\s+/g, ' ').trim() }; }"""


@pytest.fixture(scope='module')
def ask(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    page.clock.resume()
    page.evaluate("() => showPage('overview')"); page.wait_for_selector('#hbQ')
    def f(q):
        return page.evaluate(ASK, q)
    f.page = page
    yield f
    assert not errors


QUESTIONS = """most runs|best batting average|best economy|most catches|highest score|best bowling figures|highest rated player|best player|callis|callis average|callis best bowling|callis by season
callis best position|callis last fifty|callis scores over 40|callis best partnership|callis next milestone|callis debut|callis longest run of games with a wicket|how does callis get out|who has got callis out the most
compare callis and connell|callis and connell games together|who has callis played most games with|callis war|hessle record|highest total|biggest win|closest game|average team score|longest winning streak|record by season
which club do we lose to most|should we bat or bowl first|how often do we win the toss|what total is safe to defend|last win|last hundred|who has scored a fifty and taken 5 wickets in the same game
players with 1000 runs and 100 wickets|how many players have scored a hundred|who made their debut|fastest to 1000 runs|who is closest to 1000 runs|fastest fifty|highest partnership|best average partnership
how do we get out|most wickets lbw|most runs per game|most runs in a season|most runs and wickets|who has scored the most runs against us|danger man|who won the league|where did we finish|most wickets in the league
player of the season|player of the month|who is in form|man of the match|who played|most runs without a hundred|do we win when callis plays|what is a good economy rate|top scorer each season|most 40s|results""".replace('\n', '|').split('|')
# what's added, and what an answer that used it has to say
CONDITIONS = [('in 2024', '2024'), ('for the 2nd xi', '(?i)2nd XI'), ('v driffield', '(?i)driffield'), ('at home', '(?i)home'), ('in august', 'Aug'), ('on sundays', 'Sunday'), ('when chasing', '(?i)chasing'),
              ('in defeats', 'defeat|lost|contradict|No runs like that'), ('batting at 3', 'at 3|Number 3'), ('in the last 10 games', '10'), ('in the rain', 'rain'), ('not in 2026', 'not 2026'), ('excluding picken', 'Picken'),
              ('when we score over 200', '200'), ('in the umbrella', 'didn’t understand')]


def test_no_part_of_a_question_is_quietly_dropped(ask):
    dropped, answered = [], 0
    for q in QUESTIONS:
        for words, says in CONDITIONS:
            r = ask(f'{q} {words}')
            if not r['ok']:
                continue
            answered += 1
            if words == 'in the umbrella' or not re.search(says, r['text']) and not re.search('I can only narrow it by|is one award for the whole club|has reached 1,000 runs yet', r['text']):
                dropped.append((q, words, r['text'][:110]))
    assert not dropped, '\n'.join(map(str, dropped))
    assert answered > 500        # and it isn't passing by refusing everything


SAYS = [
    # who beat whom
    ('which club has beaten us the most', 'Most defeats by opponent'), ('who beats us most', 'Most defeats by opponent'), ('who did we beat most', 'Most wins by opponent'), ('how many times have driffield beaten us', 'Hessle lost'),
    # who got whom out
    ('who has got callis out the most', 'Bowlers who’ve got him out most'), ('who has connell got out the most', 'Batters he’s got out most'), ('who has taken most catches off connell', 'off Joel Connell'),
    # a record is a record, "record score" is the highest
    ('hessle record v driffield', 'Hessle v Driffield Town'), ('record score', 'Highest Score'), ('what is our win percentage', 'Hessle won'),
    # the same thing said differently
    ('most tons', 'Most hundreds'), ('most half centuries', 'scores of 50 or more'), ('most caps', 'Most games'), ('most fifers', 'five-wicket hauls'), ('who scores quickest', 'Best strike rate'), ('most expensive bowler', 'Worst economy rate'),
    ('worst bowling figures', 'Most runs conceded in a game'), ('who bats at 3 for the 2nd xi', 'Most innings · 2nd XI · batting at 3'), ('who opens the batting most', 'Most innings · opening'),
    # one innings, not a career
    ('who has hit the most sixes in an innings', 'Most sixes in a game'), ('highest score without a six', 'Most runs in a game with no sixes'), ('who took 7/21', '7 wickets and 21 runs conceded'),
    # both halves of a question
    ('most runs and wickets in 2026', 'MOST WICKETS'), ('who has scored a hundred and a duck', 'a hundred and a duck'), ('most wickets in 2025 and 2026', '2025 and 2026'), ('callis runs and wickets in 2025', 'Total Wickets'),
    ('players averaging over 30 with the bat and under 20 with the ball', 'batting average over 30 and bowling average under 20'),
    ('most runs excluding callis', 'excluding Jordan Callis'), ('most wickets bowled', 'Wickets bowled'), ('best average for openers min 500 runs', 'Minimum 500 runs'),
    # dates, streaks and milestones
    ('how many runs does callis need for 4000', 'to go'), ('longest unbeaten run', 'unbeaten'), ('wins by less than 10 runs', 'wins by fewer than 10 runs'), ('last 5 games', 'Won'), ('august 2026', '2026 · August'),
    ('top run scorer each season', 'Most runs for each season'), ('highest partnership for each wicket', '10th'), ('who played for the 1st xi last weekend', 'The side'), ('callis 2025 v 2026', '2025 v 2026'),
    ('how many games has connell gone without a wicket', 'without a wicket'), ('callis average between may and june 2025', '2025 · May and June'), ('last win at beverley', 'away'),
    # spelling
    ('jorden calis avrage', 'Batting average'), ('most wikcets v drifield', 'Most wickets · v Driffield Town'),
    # things it can't know
    ('who will win the league', 'can’t see the future'), ('how old is callis', 'NOT RECORDED'), ('who captained most', 'NOT RECORDED'), ('best bowler against left handers', 'NOT RECORDED'), ('most runs in 1999', 'no data for 1999'),
    ('who should bat at 3 next season', 'one for the selectors'), ('what is a good economy rate', 'Across the club'), ('how is the rating worked out', 'rating out of 10'),
]


@pytest.mark.parametrize('q,says', SAYS, ids=[q for q, _ in SAYS])
def test_what_people_type_is_read_right(ask, q, says):
    r = ask(q)
    assert says in r['text'] and 'haven’t answered' not in r['text'], r['text'][:300]


@pytest.mark.parametrize('q', ['best looking player', 'who made this website', 'most runs by a wicketkeeper', 'who has taken a wicket in every game', 'callis at lords', 'most runs against yorkshire', 'median score', 'who is rubbish'])
def test_a_word_it_doesnt_know_means_no_answer(ask, q):
    r = ask(q)
    assert not r['ok'] and 'haven’t answered' in r['text'], r['text'][:200]


def _type(page, q):
    page.evaluate("""async q => { const b = document.getElementById('hbQ'); for (let i = 1; i <= q.length; i++) { b.value = q.slice(0, i); hbAnswer(); } }""", q)
    return page.evaluate("() => document.getElementById('hbAns').innerText.replace(/\\s+/g, ' ')")


def test_a_follow_up_carries_on_from_the_last_question_and_says_so(ask):
    page = ask.page
    page.evaluate('() => { QX.asked = null; }')
    assert 'Following on' not in _type(page, 'callis average')
    text = _type(page, 'in wins')
    assert 'Following on from “callis average”' in text and 'in wins' in text and 'Jordan Callis' in text
    text = _type(page, 'what about picken')
    assert 'Luke Picken' in text and 'in wins' in text
    text = _type(page, 'how many wickets has he taken')
    assert 'Luke Picken' in text and 'Wickets' in text
    page.click('#hbAns [data-alone]')
    assert 'Following on' not in page.inner_text('#hbAns')
    text = _type(page, 'most wickets in 2025')           # a whole question isn't a follow-up
    assert 'Following on' not in text and 'Most wickets · 2025' in text


def test_what_is_typed_is_never_run(ask):
    page = ask.page
    for q in ('<img src=x onerror=window.pwn=1>', 'callis <b id=pwn>x</b>', 'most runs "><svg onload=window.pwn=1>'):
        _type(page, q)
        assert page.evaluate("() => !window.pwn && !document.getElementById('pwn') && !document.querySelector('#hbAns img[src=x], #hbAns svg[onload]')")


def test_stat_query_answers_the_questions_its_boxes_cannot_hold(ask):
    page = ask.page
    page.evaluate("() => { showPage('statquery'); askInit(); document.getElementById('askBox').value = 'when did callis last score a fifty'; askRun(); }")
    assert 'last score of 50 or more was on' in page.inner_text('#page-statquery')
    page.evaluate("() => { document.getElementById('askBox').value = 'most runs in 2025 and 2026'; askRun(); }")
    text = page.inner_text('#page-statquery')
    assert '2025 and 2026' in text and '2026' in text
    page.evaluate("() => showPage('overview')")


def test_answers_are_big_enough_to_read_and_tap(ask):
    page = ask.page
    for q in ('callis v driffield', 'compare callis and connell', 'most runs in a season', 'hudson average', 'most runs in the umbrella', 'who played last weekend'):
        _type(page, q)
        small = page.evaluate("""() => [...document.querySelectorAll('#hbAns *')].filter(e => { const r = e.getBoundingClientRect(); if (!r.width) return false;
          const text = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
          return (text && parseFloat(getComputedStyle(e).fontSize) < 12) || (e.tagName === 'BUTTON' && (r.height < 24 || r.width < 24)); }).map(e => e.className)""")
        assert not small, (q, small)
        assert page.evaluate("() => document.documentElement.scrollWidth <= innerWidth + 1"), q

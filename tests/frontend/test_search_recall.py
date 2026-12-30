"""Questions about when: "when was the last time …", "how many games since …", "have we ever …", "who's the only one to …",
"how old is the record …", "what happened on this day". The answers are worked out here from the scorecard rows, not with the
site's own functions."""
import datetime

import pytest

from conftest import open_site
from test_search_numbers import ASK, RAW, SKIP, out

XI = {'1st': 1, '2nd': 2, '3rd': 3}


@pytest.fixture(scope='module')
def site(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    page.evaluate("() => { document.getElementById('hbQ').value = 'last time we had a 100 partnership'; hbAnswer(); }")
    page.wait_for_function("() => /put on/.test(document.getElementById('hbAns').textContent)", timeout=20000)
    raw = page.evaluate(RAW)
    raw.update(page.evaluate('() => ({pair: CRICKET_DATA.partnerships, obat: CRICKET_DATA.opp_batting, obowl: CRICKET_DATA.opp_bowling})'))
    raw['m'].sort(key=lambda m: (m['Date'], XI[m['Team']]))
    yield page, raw
    assert not errors


def ask(page, q):
    return ' '.join(page.evaluate(ASK, q)['text'].split())


def day(iso):
    d = datetime.date.fromisoformat(iso)
    return f'{d.day} {d:%B %Y}'


def num(x):
    return None if x in (None, '', '-') else int(x)


def real(r):
    return r['Batter'] not in SKIP and r['Dismissal'].lower() not in ('did not bat', 'dnb')


def margin(m):
    """(what, how much): the result as a scorebook gives it."""
    ours, theirs, lost, took = (num(m[k]) for k in ('Runs Scored', 'Runs Conceded', 'Wickets Lost', 'Wickets Taken'))
    if None in (ours, theirs, lost, took) or m['Result'] not in 'WL':
        return None, 0
    win = m['Result'] == 'W'
    if (m['Bat/Field First'] == 'Bat') == win:
        return 'runs', abs(ours - theirs)
    return 'wickets', 10 - (lost if win else took)


def test_games_we_can_date(site):
    page, raw = site
    ms = [m for m in raw['m'] if m['Result'] in ('W', 'L', 'T', 'D')]
    lost, took, conceded = (lambda k: lambda m: num(m[k]))('Wickets Lost'), (lambda m: num(m['Wickets Taken'])), (lambda m: num(m['Runs Conceded']))
    checks = {
        'won by 10 wickets': lambda m: m['Result'] == 'W' and margin(m) == ('wickets', 10),
        'lost by 10 wickets': lambda m: m['Result'] == 'L' and margin(m) == ('wickets', 10),
        'won by 1 wicket': lambda m: m['Result'] == 'W' and margin(m) == ('wickets', 1),
        'won by 100 runs': lambda m: m['Result'] == 'W' and margin(m)[0] == 'runs' and margin(m)[1] >= 100,
        'lost by over 150 runs': lambda m: m['Result'] == 'L' and margin(m)[0] == 'runs' and margin(m)[1] > 150,
        'bowled a team out': lambda m: (took(m) or 0) >= 10,
        'bowled a team out for under 50': lambda m: (took(m) or 0) >= 10 and conceded(m) < 50,
        'bowled driffield out': lambda m: (took(m) or 0) >= 10 and m['Opponent'].startswith('Driffield'),
        'were bowled out for under 100': lambda m: (lost(m) or 0) >= 10 and num(m['Runs Scored']) < 100,
    }
    for what, f in checks.items():
        hits = [m for m in ms if f(m)]
        text = ask(page, f'when was the last time we {what}')
        assert day(hits[-1]['Date']) in text and f"{hits[-1]['Team']} XI" in text, (what, hits[-1]['Date'], text)
        assert page.evaluate(ASK, f'how many times have we {what}')['value'] == str(len(hits)), what
    assert 'Yes, ' in ask(page, 'have we ever won by 10 wickets')
    assert 'nobody wins or loses by an innings' in ask(page, 'when was the last time we won by an innings')


def test_runs_of_results(site):
    page, raw = site
    best = {}
    for t in XI:
        run = []
        for m in [m for m in raw['m'] if m['Team'] == t and m['Result'] in 'WLTD'] + [None]:
            if m and m['Result'] == 'W':
                run.append(m)
            else:
                if len(run) >= 5:
                    best[t] = run
                run = []
    last = max(best.values(), key=lambda r: (r[-1]['Date'], XI[r[-1]['Team']]))
    text = ask(page, 'when was the last time we won five in a row')
    assert f"The {last[0]['Team']} XI won {len(last)} in a row, from {day(last[0]['Date'])} to {day(last[-1]['Date'])}" in text, text


def test_players_together_and_against_us(site):
    page, raw = site
    bat = [r for r in raw['bat'] if real(r)]
    by = {}
    for r in bat:
        by.setdefault((r['Date'], r['Team']), []).append(r)
    key = lambda k: (k[0], XI[k[1]])
    two = max((k for k, v in by.items() if sum(r['Runs'] >= 50 for r in v) >= 2), key=key)
    assert day(two[0]) in ask(page, 'when was the last time two players scored fifties in the same game')
    openers = max((k for k, v in by.items() if sum(r['Runs'] >= 50 and r['Pos'] in (1, 2) for r in v) >= 2), key=key)
    assert day(openers[0]) in ask(page, 'when was the last time both openers scored fifties')
    ton = max((r for r in raw['obat'] if (num(r.get('Runs')) or 0) >= 100), key=lambda r: (r['Date'], XI[r['Team']]))
    text = ask(page, 'when was the last time an opponent scored a hundred against us')
    assert ton['Batter'] in text and day(ton['Date']) in text, text
    five = max((r for r in raw['obowl'] if (num(r.get('Wickets')) or 0) >= 5), key=lambda r: (r['Date'], XI[r['Team']]))
    assert day(five['Date']) in ask(page, 'when was the last time someone took five wickets against us')
    stand = max((r for r in raw['pair'] if r['Runs'] >= 100), key=lambda r: (r['Date'], XI[r['Team']]))
    assert day(stand['Date']) in ask(page, 'when was the last time we had a 100 partnership')
    for q in ('when was the last time callis and connell played together', 'when did callis last play with connell'):
        assert '8 August 2026' in ask(page, q), q


def test_what_a_player_last_did(site):
    page, raw = site
    bowl = [r for r in raw['bowl'] if r['Bowler'] == 'Joe Hudson']
    assert day(max(r['Date'] for r in bowl)) in ask(page, 'when was the last time joe hudson bowled')
    assert not any(r['Bowler'] == 'James Adams' for r in raw['bowl'])
    assert 'James Adams has never bowled' in ask(page, 'when was the last time james adams bowled')
    mine = [r for r in raw['bat'] if r['Batter'] == 'Jordan Callis' and real(r)]
    last = lambda f: day(max(r['Date'] for r in mine if f(r)))
    assert last(lambda r: r['Dismissal'].lower() == 'bowled') in ask(page, 'when was the last time callis was bowled')
    assert last(lambda r: r['Pos'] == 3) in ask(page, 'when was the last time callis batted at 3')
    assert last(lambda r: r['Pos'] in (1, 2)) in ask(page, 'when did callis last open')
    duck = last(lambda r: r['Runs'] == 0 and out(r))
    for q in ("when was the last time callis didn't score a run", 'when was the last time callis was out for a duck'):
        assert duck in ask(page, q), q
    assert last(lambda r: r['Runs'] == 0 and out(r) and str(r['Balls']) == '1') in ask(page, 'when was the last time callis was out for a golden duck')


def test_how_long_since(site):
    page, raw = site
    value = lambda q: page.evaluate(ASK, q)['value']
    ms = [m for m in raw['m'] if m['Result'] in ('W', 'L', 'T', 'D')]
    at = max(i for i, m in enumerate(ms) if m['Result'] == 'L')
    assert value('how many games since we lost') == str(len(ms) - 1 - at)
    ones = [m for m in ms if m['Team'] == '1st']
    at = max(i for i, m in enumerate(ones) if m['Result'] == 'L')
    assert value('how many games since the 1st xi lost') == str(len(ones) - 1 - at)
    mine = sorted((r for r in raw['bat'] if r['Batter'] == 'Jordan Callis' and real(r)), key=lambda r: (r['Date'], XI[r['Team']]))
    at = max(i for i, r in enumerate(mine) if r['Runs'] >= 50)
    assert value('how many innings since callis scored a fifty') == str(len(mine) - 1 - at)
    assert value('how many years since we won the league') == '10'
    assert value('how many matches since we last beat driffield') == value('how many games since we beat driffield')


def test_ever_only_and_records(site):
    page, raw = site
    top = max((r for r in raw['bat'] if real(r)), key=lambda r: r['Runs'])
    assert top['Batter'] in (one := ask(page, 'who is the only player to score 200')) and 'only' in one
    assert 'Not just one' in ask(page, 'who is the only player to score a hundred')
    for q in ('how old is the record for highest score', 'how long has the highest score record stood'):
        text = ask(page, q)
        assert day(top['Date']) in text and '17 years' in text, text
    tons = sum(r['Batter'] == 'Jordan Callis' and r['Runs'] >= 100 for r in raw['bat'] if real(r))
    assert f'Yes, {tons} times' in ask(page, 'has callis ever scored a hundred')
    assert 'No. ' in ask(page, 'has callis ever scored a hundred against driffield')
    assert 'No. Nobody has' in ask(page, 'has anyone ever scored 300')
    assert 'Yes, ' in ask(page, 'have we ever beaten welton away')


def test_promotion_is_worked_out_and_says_so(site):
    page, _ = site
    up = ask(page, 'when was the last time we got promoted')
    assert 'moved up for 2027' in up and 'not who was promoted or relegated' in up
    assert 'moved down' in ask(page, 'when was the last time the 2nds got relegated')


def test_on_this_day(site):
    page, raw = site
    text = ask(page, 'what happened on this day')
    assert 'the season runs from April to September' in text, text
    page.evaluate("() => { window._day = hbToday; hbToday = () => '2026-08-15'; }")
    try:
        text = ask(page, 'what happened on this day')
        assert '15 August' in text and 'Driffield Town' in text, text
    finally:
        page.evaluate('() => { hbToday = window._day; }')


def test_what_it_cannot_know_it_still_says(site):
    page, _ = site
    for q in ('when was the last time someone took a hat trick', 'when was the last time callis was captain', 'how old is callis'):
        assert "I can’t tell" in ask(page, q), q
    for q in ('when was the last time callis went out for a drink', 'have you ever seen a ghost', 'how many games since the moon landing'):
        got = page.evaluate(ASK, q)
        assert not got['ok'] and 'I didn’t understand' in got['text'], (q, got['text'][:200])

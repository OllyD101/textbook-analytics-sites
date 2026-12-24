"""Search answers are checked against sums done here, in Python, straight from the scorecard rows: none of the site's own
functions are used to work out what the answer should be."""
import collections
import datetime
import random

import pytest

from conftest import open_site

RAW = """() => ({m: CRICKET_DATA.matches, bat: CRICKET_DATA.batting, bowl: CRICKET_DATA.bowling, fld: CRICKET_DATA.fielding,
  keep: CRICKET_DATA.keeping, mom: CRICKET_DATA.motm})"""
ASK = """q => { QX.asked = null; const r = qxReply(q), d = document.createElement('div'); d.innerHTML = r.html;
  const t = s => { const e = d.querySelector(s); return e ? e.textContent : ''; };
  return {ok: r.ok, value: t('.hb-topv b'), who: t('.hb-topv span'), text: d.textContent}; }"""
SKIP = {'Unsure'}


@pytest.fixture(scope='module')
def site(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    raw = page.evaluate(RAW)
    games = {(m['Date'], m['Team']): m for m in raw['m']}
    for k in ('bat', 'bowl', 'fld', 'keep', 'mom'):
        raw[k] = [(r, games[(r['Date'], r['Team'])]) for r in raw[k] if (r['Date'], r['Team']) in games]
    yield page, raw
    assert not errors


def balls(o):
    whole, part = divmod(round(float(o or 0) * 10), 10)
    return whole * 6 + part


def out(r):
    return r['Dismissal'].lower() not in ('not out', 'retired not out')


# measure: words, rows, name, what each row adds
COUNT = {
    'most runs': ('bat', 'Batter', lambda r: r['Runs']),
    'most fifties': ('bat', 'Batter', lambda r: r['Runs'] >= 50),
    'most ducks': ('bat', 'Batter', lambda r: r['Runs'] == 0 and out(r)),
    'most sixes': ('bat', 'Batter', lambda r: r.get('6s') or 0),
    'most fours': ('bat', 'Batter', lambda r: r.get('4s') or 0),
    'most not outs': ('bat', 'Batter', lambda r: not out(r)),
    'most times out lbw': ('bat', 'Batter', lambda r: r['Dismissal'] == 'LBW'),
    'most wickets': ('bowl', 'Bowler', lambda r: r['Wickets']),
    'most maidens': ('bowl', 'Bowler', lambda r: r.get('Maidens') or 0),
    'most wides': ('bowl', 'Bowler', lambda r: r.get('Wides') or 0),
    'most runs conceded by a bowler': ('bowl', 'Bowler', lambda r: r['Runs']),
    'most 5 wicket hauls': ('bowl', 'Bowler', lambda r: r['Wickets'] >= 5),
    'most man of the match awards': ('mom', 'MOTM', lambda r: 1),
}
MONTHS = {5: 'may', 6: 'june', 7: 'july', 8: 'august'}


def day(m):
    return datetime.date.fromisoformat(m['Date'])


WHERE = [
    ('in 2024', lambda m: m['Date'][:4] == '2024'), ('since 2021', lambda m: m['Date'][:4] >= '2021'), ('before 2013', lambda m: m['Date'][:4] < '2013'),
    ('between 2015 and 2019', lambda m: '2015' <= m['Date'][:4] <= '2019'), ('in 2025 and 2026', lambda m: m['Date'][:4] in ('2025', '2026')), ('not in 2026', lambda m: m['Date'][:4] != '2026'),
    ('for the 1st xi', lambda m: m['Team'] == '1st'), ('for the 2nds', lambda m: m['Team'] == '2nd'), ('for the 3rd team', lambda m: m['Team'] == '3rd'),
    ('v driffield', lambda m: m['Opponent'].startswith('Driffield')), ('against north ferriby', lambda m: m['Opponent'].startswith('North Ferriby')),
    ('at home', lambda m: m['Home/Away'] == 'Home'), ('away', lambda m: m['Home/Away'] == 'Away'),
    ('on sundays', lambda m: day(m).weekday() == 6), ('on saturdays', lambda m: day(m).weekday() == 5),
    ('when batting first', lambda m: m['Bat/Field First'] == 'Bat'), ('when chasing', lambda m: m['Bat/Field First'] != 'Bat'),
    ('in wins', lambda m: m['Result'] == 'W'), ('in defeats', lambda m: m['Result'] == 'L'),
    ('when chasing over 200', lambda m: m['Bat/Field First'] != 'Bat' and m['Runs Conceded'] + 1 > 200), ('when we score 200 or more', lambda m: m['Runs Scored'] >= 200),
] + [(f'in {w}', lambda m, n=n: day(m).month == n) for n, w in MONTHS.items()]


# only one of each of these at a time: nobody asks for the 1st XI and the 2nd XI, or for wins that were defeats
KIND = [0] * 6 + [1] * 3 + [2] * 2 + [3] * 2 + [4] * 2 + [5] * 2 + [6] * 2 + [5, 7] + [8] * 4


def pairs(seed, n):
    rnd = random.Random(seed)
    for _ in range(n):
        picked = {}
        for i in rnd.sample(range(len(WHERE)), rnd.choice((1, 1, 2, 2, 3))):
            picked.setdefault(KIND[i], WHERE[i])
        yield list(picked.values())


def rows(raw, kind, name, conds, ok=lambda r: True):
    for r, m in raw[kind]:
        if r[name] and r[name] not in SKIP and all(f(m) for _, f in conds) and ok(r):
            yield r, m


def real(r):
    return r.get('Dismissal') != 'DNB' and isinstance(r.get('Runs'), (int, float))


def test_most_of_anything(site):
    page, raw = site
    wrong = []
    for i, (words, (kind, name, f)) in enumerate(COUNT.items()):
        for conds in pairs(i, 14):
            tot = collections.Counter()
            for r, _ in rows(raw, kind, name, conds, real if kind == 'bat' else lambda r: True):
                tot[r[name]] += f(r)
            q = ' '.join([words] + [w for w, _ in conds])
            got = page.evaluate(ASK, q)
            top = max(tot.values(), default=0)
            if not top:
                good = 'Nothing on record' in got['text'] or 'no data' in got['text'] 
            else:
                good = got['ok'] and got['value'] == f'{top:,}' and got['who'] in {p for p, v in tot.items() if v == top}
            if not good:
                wrong.append((q, top, [p for p, v in tot.items() if v == top][:3], got['value'], got['who'], got['text'][:80]))
    assert not wrong, '\n'.join(map(str, wrong[:12]))


def test_averages_and_economy(site):
    page, raw = site
    wrong = []
    for conds in pairs(99, 45):
        bat, bowl = collections.defaultdict(lambda: [0, 0, 0]), collections.defaultdict(lambda: [0, 0, 0, 0])
        for r, _ in rows(raw, 'bat', 'Batter', conds, real):
            a = bat[r['Batter']]; a[0] += 1; a[1] += r['Runs']; a[2] += out(r)
        for r, _ in rows(raw, 'bowl', 'Bowler', conds):
            a = bowl[r['Bowler']]; a[0] += 1; a[1] += r['Runs']; a[2] += r['Wickets']; a[3] += balls(r['Overs'])
        tail = ' ' + ' '.join(w for w, _ in conds)
        for q, v in ((f'best batting average{tail} min 5 innings', {p: a[1] / a[2] for p, a in bat.items() if a[0] >= 5 and a[2]}),
                     (f'best bowling average{tail} min 5 spells', {p: -a[1] / a[2] for p, a in bowl.items() if a[0] >= 5 and a[2]}),
                     (f'best economy{tail} min 5 spells', {p: -6 * a[1] / a[3] for p, a in bowl.items() if a[0] >= 5 and a[3]})):
            got = page.evaluate(ASK, q)
            if not v:
                if 'Nothing on record' not in got['text']:
                    wrong.append((q, None, got))
                continue
            top = max(v.values())
            if not got['value'] or abs(float(got['value']) - abs(top)) > 0.051 or got['who'] not in {p for p, x in v.items() if abs(x - top) < 1e-9}:
                wrong.append((q, abs(top), max(v, key=v.get), got['value'], got['who']))
    assert not wrong, '\n'.join(map(str, wrong[:12]))


def test_one_player_and_the_team(site):
    page, raw = site
    wrong = []
    for conds in pairs(7, 40):
        tail = ' ' + ' '.join(w for w, _ in conds)
        for p in ('Jordan Callis', 'Joel Connell', 'Steven Cooper'):
            inns = [r for r, _ in rows(raw, 'bat', 'Batter', conds, real) if r['Batter'] == p]
            wk = [r for r, _ in rows(raw, 'bowl', 'Bowler', conds) if r['Bowler'] == p]
            for q, want, n in ((f'how many runs has {p} scored{tail}', sum(r['Runs'] for r in inns), inns), (f'how many wickets has {p} taken{tail}', sum(r['Wickets'] for r in wk), wk)):
                got = page.evaluate(ASK, q)
                if n and got['value'] != f'{want:,}':
                    wrong.append((q, want, got['value'], got['text'][:90]))
        ms = [m for m in raw['m'] if all(f(m) for _, f in conds)]
        if ms and not any(w in ('in wins', 'in defeats') for w, _ in conds) and len(ms) > 3:
            w = sum(m['Result'] == 'W' for m in ms)
            got = page.evaluate(ASK, f'hessle record{tail}')
            if f' won {w} of {len(ms)} game' not in got['text']:
                wrong.append((f'hessle record{tail}', w, len(ms), got['text'][:120]))
    assert not wrong, '\n'.join(map(str, wrong[:12]))


def test_single_innings_streaks_and_dates(site):
    page, raw = site
    bat = [(r, m) for r, m in rows(raw, 'bat', 'Batter', [], real)]
    best = max(r['Runs'] for r, m in bat if r['Pos'] == 11)
    assert page.evaluate(ASK, 'highest score at number 11')['value'].rstrip('*') == str(best)
    six = max(r['6s'] or 0 for r, _ in bat)
    assert page.evaluate(ASK, 'most sixes in an innings')['value'] == str(six)
    order = {'1st': 1, '2nd': 2, '3rd': 3}
    mine = sorted(((m['Date'], order[m['Team']], r) for r, m in bat if r['Batter'] == 'Jordan Callis'), key=lambda x: x[:2])
    last = [i for i, x in enumerate(mine) if x[2]['Runs'] >= 50][-1]
    got = page.evaluate(ASK, 'when did callis last score a fifty')['text']
    d = datetime.date.fromisoformat(mine[last][0])
    assert f'{d.day} {d:%B %Y}' in got and f'{len(mine) - 1 - last} innings since' in got
    run = longest = 0
    for x in mine:
        run = 0 if x[2]['Runs'] >= 50 else run + 1
        longest = max(longest, run)
    assert page.evaluate(ASK, 'callis longest run without a fifty')['value'] == str(longest)
    by = collections.defaultdict(lambda: [0, 0])
    for r, m in bat:
        by[(r['Batter'], r['Date'], r['Team'])][0] = r['Runs']
    for r, m in rows(raw, 'bowl', 'Bowler', []):
        by[(r['Bowler'], r['Date'], r['Team'])][1] = r['Wickets']
    both = sum(a >= 50 and b >= 5 for a, b in by.values())
    assert page.evaluate(ASK, 'who has scored a fifty and taken 5 wickets in the same game')['value'] == str(both)
    runs, wk = collections.Counter(), collections.Counter()
    for (p, _, _), (a, b) in by.items():
        runs[p] += a; wk[p] += b
    n = sum(runs[p] >= 1000 and wk[p] >= 100 for p in runs)
    assert page.evaluate(ASK, 'players with 1000 runs and 100 wickets')['value'] == str(n)

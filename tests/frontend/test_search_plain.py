"""Questions the way people type them: short names, club names, the team, and players at other clubs.

Each figure is added up again here from the data, so the answer can't drift from it.
"""
import pytest
from conftest import open_site

JS = """async q => { QX.asked = null; let r = qxReply(q); if (r.wait) { await r.wait(); r = qxReply(q); }
  const d = document.createElement('div'); d.innerHTML = r.html; document.body.append(d); const t = d.innerText; d.remove(); return { ok: !!r.ok, t: t.replace(/\\s+/g, ' ') }; }"""


@pytest.fixture(scope="module")
def page(browser, site_url):
    page, errors = open_site(browser, site_url, 390, 844)
    page.evaluate("_loadDetailData()")
    page.wait_for_function("DETAIL_READY")
    yield page
    assert not errors
    page.context.close()


def ask(page, q):
    return page.evaluate(JS, q)


@pytest.mark.parametrize("said,name", [("steve cooper runs", "Steven Cooper"), ("chris inglis runs", "Christopher Inglis"),
                                       ("matty stevenson runs", "Matthew Stevenson"), ("jon leighton wickets", "Jonny Leighton"), ("joels wickets", "Joel Connell")])
def test_short_names(page, said, name):
    r = ask(page, said)
    assert r["ok"] and name in r["t"], r


def test_the_team_s_runs_are_the_totals_not_the_batters(page):
    n = page.evaluate("CRICKET_DATA.matches.filter(m => m.Date.startsWith('2026')).reduce((a, m) => a + (m['Runs Scored'] || 0), 0)")
    bat = page.evaluate("CRICKET_DATA.batting.filter(r => r.Date.startsWith('2026')).reduce((a, r) => a + (r.Runs || 0), 0)")
    t = ask(page, "how many runs did we score in 2026")["t"]
    assert n > bat and f"{n:,}" in t and f"{bat:,} came off the bat" in t


@pytest.mark.parametrize("q,js", [
    ("do we win more at home", "m => m['Home/Away'] === 'Home'"),
    ("do we win more batting first", "m => m['Bat/Field First'] === 'Bat'"),
])
def test_do_we_win_more(page, q, js):
    a, b = page.evaluate("f => { f = eval(f); const M = CRICKET_DATA.matches, p = L => Math.round(100 * L.filter(m => m.Result === 'W').length / L.length); return [p(M.filter(f)), p(M.filter(m => !f(m)))]; }", js)
    t = ask(page, q)["t"]
    assert f"we’ve won {a}% " in t and f" and {b}% " in t and "could easily be chance" in t


def test_do_we_win_more_says_yes_or_no_when_the_gap_is_real(page):
    assert "No, the other way round" in ask(page, "do we play better on sundays")["t"]
    assert "Jordan Callis plays" in ask(page, "do we win more with callis")["t"]                  # a player's question stays his


def test_last_weekend_counts_the_defeats_too(page):
    assert "Won 2, lost 1" in ask(page, "did we win last weekend")["t"]


def test_a_nought_is_a_nought(page):
    t = ask(page, "who scored 0 last week")["t"]
    n = page.evaluate("CRICKET_DATA.batting.filter(r => r.Date >= '2026-09-12' && r.Runs === 0 && r.Dismissal !== 'DNB').length")
    assert f"by {n} players" in t, t                                                              # the ones who didn't bat aren't noughts


def test_best_average_chasing_is_a_player(page):
    assert "Gaz Nicholls" in ask(page, "best average chasing over 150")["t"]
    assert "Average team score" in ask(page, "average score chasing")["t"]


def test_someone_at_another_club(page):
    t = ask(page, "james baker")["t"]
    assert "DRIFFIELD TOWN" in t and "James Adams" not in t
    assert "against us" in ask(page, "north ferriby top run scorer 2026")["t"].lower()


@pytest.mark.parametrize("q", ["who bowled the first over", "opening bowlers", "gaz nicholls sixes in 2015", "how many sixes did we hit in 2015"])
def test_not_recorded_is_said(page, q):
    t = ask(page, q)["t"]
    assert "NOT RECORDED" in t, t


def test_a_miss_offers_questions_about_who_it_did_understand(page):
    r = ask(page, "callis flumph")
    assert not r["ok"] and "flumph" in r["t"] and "Jordan Callis last 5 innings" in r["t"]
    assert "Record v Driffield Town" in ask(page, "driffield blarg wibble")["t"]


def test_seasons_without_fours_and_sixes_are_worked_out_from_the_data(page):
    g = page.evaluate("boundaryGaps()")
    assert g["none"] == ["2014", "2015", "2016"] and "2012" in g["part"] and "2026" not in g["part"], g


@pytest.mark.parametrize("q,want", [
    ("100 partnerships this season", "100+ Stands"), ("who's out of form", "Form"), ("who's close to 1000 runs", "to go"), ("how many players used this season", "different players"),
    ("lowest all out total", "Lowest all-out totals"), ("slowest fifty", "Slowest-scoring innings of 50 or more"), ("most runs in debut season", "In a player’s first season"),
    ("who won the toss last game", "The toss, last time out"), ("what division are the 3rds in", "Sunday Humber Division 2"), ("best win percentage", "Minimum 15 games")])
def test_questions_the_review_found_it_missed(page, q, want):
    r = ask(page, q)
    assert r["ok"] and want in r["t"], r


def test_another_club_in_the_table(page):
    row = page.evaluate("_lgRows('1st', _lgCur()).find(r => /cottingham/i.test(r.team || r.short))")
    assert f"{row['pts']} points" in ask(page, "how many points did cottingham get")["t"]
    assert "Swanland" in ask(page, "where did swanland finish")["t"]


def test_first_season_runs(page):
    top = page.evaluate("""() => { const first = {}, sum = {}; qxData().play.forEach(r => { if (!first[r.p] || r.m.y < first[r.p]) first[r.p] = r.m.y; });
        CRICKET_DATA.batting.forEach(r => { const y = r.Date.slice(0, 4); if (first[r.Batter] === y && y > '2006') sum[r.Batter] = (sum[r.Batter] || 0) + (r.Runs || 0); }); return Object.entries(sum).sort((a, b) => b[1] - a[1])[0]; }""")
    t = ask(page, "most runs in debut season")["t"]
    assert top[0] in t and f"{top[1]}" in t.split(top[0])[0]


def test_net_run_rate_is_the_one_on_trends(page):
    page.evaluate("setFilters(['2026'], ['1st'])")
    page.evaluate("showPage('trends')")
    page.wait_for_selector("#tr-nrr .st-kpi", state="attached")
    front = page.evaluate("document.querySelector('#tr-nrr').textContent")
    page.evaluate("setFilters([], [])")
    t = ask(page, "1sts net run rate 2026")["t"]
    fig = next(w for w in t.replace("runs", " ").split() if w[0] in "+−" and w[1].isdigit())
    assert fig in front, (fig, front[:300])

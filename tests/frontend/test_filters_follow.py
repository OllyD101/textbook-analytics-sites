"""The year and XI picked at the top apply on every page that shows the picker, and nowhere quietly applies one it doesn't show."""
import re
from collections import Counter

import pytest
from conftest import open_site


@pytest.fixture(scope="module")
def page(browser, site_url):
    page, errors = open_site(browser, site_url, 1100, 900)
    page.evaluate("() => { showPage('awards'); }")
    page.wait_for_function("() => DETAIL_READY", timeout=20000)
    yield page
    assert not errors
    page.context.close()


def pick(page, years, xis, name, tab=None):
    page.evaluate("([y, x, p, t]) => { setFilters(y, x); OP.sel = null; showPage(p); if (t) stAwTab(t); }", [years, xis, name, tab])
    page.wait_for_function("() => _pageDeferredPending === 0"); page.wait_for_timeout(80)


def text(page, sel):
    return re.sub(r"\s+", " ", page.inner_text(sel))


def rows(page, ds, years, xis):
    return [r for r in page.evaluate(f"CRICKET_DATA.{ds}") if (not years or r["Date"][:4] in years) and (not xis or r["Team"] in xis)]


TABS = ["hub", "pos", "potm", "motm", "leaderboard", "season", "war"]


@pytest.mark.parametrize("tab", TABS)
def test_every_awards_tab_follows_the_year(page, tab):
    pick(page, ["2019"], ["3rd"], "awards", tab)
    assert page.locator(".filters .yx").is_visible()
    t = text(page, f"#awards-{tab}")
    assert "19" in t and not re.search(r"\b20(0\d|1[0-7]|2\d)\b", t), t[:300]            # nothing from another season (2018 is Most Improved's)
    assert not re.search(r"\b(1st|2nd) XI\b", t)


def test_man_of_the_match_figures_are_all_for_whats_picked(page):
    for years, xis in ((["2019"], ["3rd"]), (["2023", "2025"], ["1st", "2nd"]), ([], [])):
        pick(page, years, xis, "awards", "leaderboard")
        want = Counter(r["MOTM"] for r in rows(page, "motm", years, xis))
        n = re.search(r"(\d+) winners? in (\d+) games?", text(page, "#aw-motm h2") if page.locator("#awards-motm").is_visible() else page.evaluate("() => document.querySelector('#aw-motm h2').textContent"))
        assert (int(n[2]), int(n[1])) == (sum(want.values()), len(want))
        top = page.evaluate("() => { awSort('motm'); return awHonours().sort((a, b) => b.motm - a.motm).slice(0, 8).map(r => [r.name, r.motm]); }")
        board = page.evaluate("() => Object.fromEntries([...document.querySelectorAll('#tblHonours tbody tr')].map(r => [r.querySelector('.aw-who b').firstChild.textContent, +r.querySelector('.aw-c').textContent]))")
        games = page.evaluate("([y, x]) => { const g = gamesByPlayer((d, t) => (!y.length || y.includes(d.slice(0, 4))) && (!x.length || x.includes(t))); return Object.fromEntries(Object.keys(g).map(n => [n, Object.keys(g[n]).length])); }", [years, xis])
        assert all(n == want[name] and board[name] == n for name, n in top)
        often = page.evaluate("() => [...document.querySelectorAll('.aw-two > section:last-child .st-row')].map(r => [r.querySelector('b').firstChild.textContent, r.querySelector('small').textContent, r.querySelector('.st-v').textContent])")
        assert len(often) == 5
        for name, line, rate in often:
            assert line == f"{want[name]} in {games[name]} games" and abs(int(rate[:-1]) - 100 * want[name] / games[name]) <= 0.5, name


def test_a_season_at_a_time_pages_take_the_latest_picked(page):
    pick(page, ["2023", "2024"], [], "awards", "season")
    assert "2024" in text(page, "#sa-eye") and "2024 is the latest" in text(page, ".aw-how")
    pick(page, [], [], "awards", "season")
    assert "2026" in text(page, "#sa-eye")


def test_war_for_several_seasons_adds_up(page):
    got = page.evaluate("""() => { const w = (y, t) => Object.fromEntries(computeWarLeaderboard(y, t).rows.map(r => [r.player, r.war]));
        const a = w('2023', '1st'), b = w('2025', '1st'), c = w('2023', '2nd'), d = w('2025', '2nd'), all = w(['2023', '2025'], ['1st', '2nd']);
        return Math.max(...Object.keys(all).map(p => Math.abs(all[p] - (a[p] || 0) - (b[p] || 0) - (c[p] || 0) - (d[p] || 0)))); }""")
    assert got < 1e-9


def scout(page, club, xi):
    page.evaluate("([c, x]) => scoutOpen(c, x)", [club, xi])
    page.wait_for_function("() => !/Looking up|Reading their/.test(document.getElementById('op-league').innerText)")


def test_clubs_the_league_names_differently_are_found(page):
    pick(page, [], [], "opponents")
    for league, ours in (("Sutton-on-Hull CC", "Sutton"), ("Middleton & North Dalton CC", "Middleton & ND"), ("Bransholme & Kingswood CC", "Bransholme"), ("North Cave Coal Exporters CC", "NCCE")):
        scout(page, league, "1st")
        assert page.inner_text("#op-detail h1") == ours and page.locator("#op-detail .op-sb").count() == 1, league
    scout(page, "Sutton", "1st")
    assert page.locator("#op-league .sc-xi").count() == 1


def test_the_side_the_picked_xi_plays_comes_first(page):
    pick(page, [], ["3rd"], "opponents")
    page.evaluate("openOppDetail('Walkington')")
    page.wait_for_selector("#op-league .sc-pick")
    assert page.locator(".sc-pick button").all_inner_texts() == ["1st XI v our 3rds", "1st XI v our 1sts"]
    assert "SUNDAY" in page.inner_text("#op-league .sc-eye").upper()
    page.evaluate("scoutOpen('Walkington CC', '1st')")                                      # a Scout link says which XI it's for
    page.wait_for_function("() => (document.querySelector('.sc-pick .on') || {}).textContent === '1st XI v our 1sts'")


def test_a_year_picked_shows_that_years_side(page):
    pick(page, ["2019"], [], "opponents")
    page.evaluate("openOppDetail('Cottingham CC')")
    page.wait_for_selector("#op-league .sd-play")
    t = text(page, "#op-league")
    assert "in 2019" in t and "2018–19" in t and "Their XI" in t and "2026" not in t


def test_danger_men_are_recent(page):
    pick(page, [], [], "opponents")
    D = page.evaluate("() => ({ b: CRICKET_DATA.opp_batting, w: CRICKET_DATA.opp_bowling, m: CRICKET_DATA.matches })")
    for club in ("Humbleton", "Sutton", "Walkington", "Eastrington CC"):
        page.evaluate("c => openOppDetail(c)", club)
        last = max(m["Date"] for m in D["m"] if m["Opponent"] == club and m["Result"] in "WLDT")
        since = str(int(last[:4]) - 2)
        late = {r["Batter"] for r in D["b"] if r["Opponent"] == club and r["Date"] >= since} | {r["Bowler"] for r in D["w"] if r["Opponent"] == club and r["Date"] >= since}
        names = page.locator(".op-danger .op-nm").all_inner_texts()
        assert names and set(names) <= late, club


def test_scouting_says_why_when_there_is_nothing(page):
    pick(page, [], [], "opponents")
    assert "Unknown opponent" not in page.inner_text("#op-list")
    page.evaluate("openOppDetail('Hornsea CC')")
    assert "They’re in with our 2nd XI in 2027" in text(page, "#op-league")
    page.evaluate("openOppDetail('Yapham CC')")
    assert "Loading" not in page.inner_text("#op-detail")
    pick(page, ["2009"], ["3rd"], "opponents")
    page.evaluate("openOppDetail('Drax CC')")
    assert "no games against them in 2009 for the 3rd XI" in text(page, "#op-detail")
    page.locator("#op-detail button", has_text="Show every season").click()
    assert page.locator("#op-detail .op-sb").count() == 1


def test_club_records_follow(page):
    pick(page, ["2019"], ["3rd"], "records")
    best = max(r["Runs"] for r in rows(page, "batting", ["2019"], ["3rd"]) if isinstance(r["Runs"], (int, float)))
    card = page.locator("#st-rec .st-rec", has_text="Highest score").first.inner_text()
    assert str(best) in card
    assert not re.search(r"\b(1st|2nd) XI\b", page.inner_text("#st-rec"))
    page.evaluate("document.querySelector('#page-records .tr-more').open = true")
    assert set(re.findall(r"\b(20\d\d)\b", page.inner_text("#milestone-timeline"))) <= {"2019"}


def open_profile(page, name):
    page.evaluate("n => goToPlayer(n)", name)
    page.wait_for_function("n => (document.querySelector('.pf2-id h2') || {}).textContent === n", arg=name)


def test_profiles_follow(page):
    pick(page, ["2019"], ["3rd"], "profiles")
    page.evaluate("() => { document.getElementById('profileSelect').value = ''; renderProfile(); }")
    n = page.evaluate("() => Object.keys(gamesByPlayer((d, t) => d.slice(0, 4) === '2019' && t === '3rd')).length")
    assert page.locator(".pf2g-card").count() == n and f"2019 · 3rd XI ({n})" in text(page, ".pf2g-bar")
    open_profile(page, "John Marrow")
    runs = sum(r["Runs"] or 0 for r in rows(page, "batting", ["2019"], ["3rd"]) if r["Batter"] == "John Marrow" and r["Dismissal"] != "DNB")
    assert f"Runs {runs}" in text(page, ".pf2-tiles")
    page.locator(".pf2-tabs button", has_text="Stats").click()
    assert f"Runs {runs}" in text(page, ".pf2-body") and page.locator(".pf2-seg .on").inner_text() == "2019 · 3rd XI"
    page.locator(".pf2-tabs button", has_text="Profile").click()
    open_profile(page, "Joel Connell")
    assert "didn’t play in 2019 for the 3rd XI" in text(page, "#profile-content")


def test_streaks_follow_and_dont_jump_a_missing_season(page):
    pick(page, ["2023", "2025"], ["1st"], "streaks")
    assert "2024" not in page.inner_text("#sk-body")
    assert "Now:" not in page.inner_text("#sk-body")                                        # 2026 isn't picked, so nothing is still going
    M = sorted(rows(page, "matches", ["2023", "2025"], ["1st"]), key=lambda m: m["Date"])
    best = run = 0
    for i, m in enumerate(M):
        run = (run if i and M[i - 1]["Date"][:4] == m["Date"][:4] else 0) + 1 if m["Result"] == "W" else 0
        best = max(best, run)
    assert page.locator("#sk-body .sk-tile", has_text="Winning run").locator(".wx-tv").inner_text() == str(best)


def test_weather_and_team_picker_follow(page):
    pick(page, ["2024"], ["2nd"], "weather")
    page.wait_for_function("() => WX.data && !WX.loading")
    assert page.evaluate("() => { const g = _wxGames(); return g.length > 5 && g.every(x => x.m.Team === '2nd' && x.m.Date.startsWith('2024')); }")
    pick(page, [], ["3rd"], "bestxi")
    assert page.evaluate("() => [TP.xi, document.getElementById('tpXI').value]") == ["3rd", "3rd"]
    page.select_option("#tpXI", "2nd")
    assert page.evaluate("() => [...selTeams]") == ["2nd"]


def test_stat_query_shows_what_it_counts(page):
    pick(page, ["2019"], ["3rd"], "statquery")
    top = lambda: page.evaluate("() => +document.querySelector('#tblStatQuery tbody tr td:nth-child(3)').textContent.replace(',', '')")
    assert page.evaluate("() => ['sq-team', 'sq-yearfrom', 'sq-yearto'].map(_sqv)") == ["3rd", "2019", "2019"]
    c = Counter()
    for r in rows(page, "batting", ["2019"], ["3rd"]):
        c[r["Batter"]] += r["Runs"] or 0
    assert top() == c.most_common(1)[0][1]
    page.evaluate("() => { ['sq-team', 'sq-yearfrom', 'sq-yearto'].forEach(i => _sqs(i, '')); _sqxRun(); }")   # "any" means any, whatever's picked elsewhere
    c = Counter()
    for r in rows(page, "batting", [], []):
        c[r["Batter"]] += r["Runs"] or 0
    assert top() == c.most_common(1)[0][1]


def test_comparisons_are_never_blank(page):
    pick(page, ["2019"], [], "batting")
    page.evaluate("() => { showTab('batting', 'dismissals'); renderBatDismissals(); renderBatPartnerships(); renderBowlVictims(); }")
    for i in ("bat-dismissals-content", "bat-partners-content", "bowl-victims-content"):
        t = re.sub(r"\s+", " ", page.evaluate("i => document.getElementById(i).textContent", i))
        assert "2025 & 2026" not in t and "every season" in t and not re.search(r"every season: –", t), i

"""Squad Depth: its own page, with each job, who covers it, and who played when. Checked against the scorecards."""
from collections import Counter

import pytest
from conftest import open_site


@pytest.fixture(scope="module")
def page(browser, site_url):
    page, errors = open_site(browser, site_url, 390, 844, touch=True)
    page.evaluate("showPage('squad')")
    page.wait_for_selector("#squad .sq-jobs")
    yield page
    assert not errors
    page.context.close()


def show(page, xi, y):
    page.evaluate("([x, y]) => { SS.xi = x; SS.y = y; renderSquadDepth(); }", [xi, y])


def card(page, name):
    return page.evaluate("""n => { const c = [...document.querySelectorAll('.sq-jobs .sq-card')].find(c => c.querySelector('h3').textContent.startsWith(n));
        return { tag: (c.querySelector('.sq-tag') || {}).textContent, rows: [...c.querySelectorAll('.sq-r')].map(r => [r.querySelector('b').textContent, +r.querySelector('.sq-n i').textContent]), text: c.innerText }; }""", name)


def rows(page, ds, xi="1st", y="2026"):
    return [r for r in page.evaluate(f"CRICKET_DATA.{ds}") if r["Team"] == xi and r["Date"].startswith(y)]


def test_it_has_its_own_tab_and_menu_entry(page):
    assert page.locator("#page-squad .sec-strip button").all_inner_texts() == ["Trends", "Team Picker", "Squad Depth"]
    assert page.locator(".mobile-nav-item", has_text="Squad Depth").count() == 1
    assert page.locator("#page-bestxi #squad").count() == 0


def test_the_jobs_match_the_scorecards(page):
    show(page, "1st", "2026")
    bat = [r for r in rows(page, "batting") if r["Dismissal"] != "DNB" and isinstance(r["Runs"], (int, float))]
    for name, lo, hi, least in (("Opening", 1, 2, 5), ("Numbers 3", 3, 5, 5), ("Numbers 6", 6, 7, 3)):
        want = {p: n for p, n in Counter(r["Batter"] for r in bat if lo <= (r.get("Pos") or 0) <= hi).items() if n >= least}
        assert dict(card(page, name)["rows"]) == want, name
    balls = Counter()
    for r in rows(page, "bowling"):
        balls[r["Bowler"]] += int(r["Overs"]) * 6 + round(r["Overs"] % 1 * 10)
    assert dict(card(page, "Bowling")["rows"]) == {p: b // 6 for p, b in balls.items() if b // 6 >= 48}


def test_the_keeper_is_only_known_from_his_dismissals(page):
    show(page, "1st", "2026")
    kept = {(r["Keeper"], r["Date"]) for r in rows(page, "keeping")}
    days = len({d for _, d in kept})
    c = card(page, "Keeping")
    assert c["rows"] == [["Jordan Callis", sum(p == "Jordan Callis" for p, _ in kept)]] and c["tag"] == "1 regular"
    assert f"{days} of these 19 games" in c["text"].replace("\n", " ")
    show(page, "1st", "2019")                                                       # only two games say who kept: no verdict
    assert card(page, "Keeping")["tag"] is None and "keeper" not in page.inner_text("#squad .tr-hero h2")


def test_a_square_for_every_game_in_the_right_colour(page):
    show(page, "1st", "2026")
    got = page.evaluate("""() => Object.fromEntries([...document.querySelectorAll('.sq-when .sq-r')].map(r => [r.querySelector('b').textContent, [...r.querySelectorAll('.sq-g i')].map(i => i.style.backgroundColor)]))""")
    red, blue = page.evaluate("['1st', '2nd'].map(t => { const d = document.createElement('i'); d.style.backgroundColor = XI_COL[t]; return d.style.backgroundColor; })")
    G = page.evaluate("Object.fromEntries(Object.entries(fxGames()).map(([k, g]) => [k, [...g.players]]))")
    days = sorted(m["Date"] for m in rows(page, "matches"))
    assert len(got) > 15 and all(len(v) == len(days) for v in got.values())
    for p, sq in got.items():
        for d, c in zip(days, sq):
            assert c == (red if p in G[f"{d}|1st"] else blue if p in G.get(f"{d}|2nd", []) else c if p in G.get(f"{d}|3rd", []) else ""), (p, d)


def test_roles_are_the_team_pickers(page):
    show(page, "1st", "2026")
    got = page.evaluate("Object.fromEntries([...document.querySelectorAll('.sq-when .sq-card')].flatMap(c => [...c.querySelectorAll('.sq-r b')].map(b => [b.textContent, c.querySelector('h3 span').firstChild.textContent.trim()])))")
    want = page.evaluate("(() => { TP.xi = '1st'; tpBuildSquad(); return Object.fromEntries(TP.squad.map(v => [v.name, { bat: 'Batters', wk: 'Keepers', ar: 'All-rounders', bowl: 'Bowlers' }[v.role]])); })()")
    assert got and all(want[p] == g for p, g in got.items())


def test_every_season_draws_and_thin_ones_say_so(page):
    for xi, y in page.evaluate("XI_ORDER.flatMap(x => _ssYears().filter(y => _ssMatches(y, x).length).map(y => [x, y]))"):
        show(page, xi, y)
        t = page.inner_text("#squad")
        assert ("regular" in t) != ("isn’t enough to go on" in t) and "undefined" not in t and "NaN" not in t, (xi, y)


def test_picking_an_xi_and_opening_a_player(page):
    show(page, "1st", "2026")
    page.locator("#squad .yx-xi button", has_text="2nd").click()
    assert "2ND XI · 2026" in page.inner_text("#squad .st-eye")
    name = page.locator(".sq-jobs .sq-r b").first.inner_text()
    page.locator(".sq-jobs .sq-r").first.click()
    page.wait_for_selector(".pf2-id h2")
    assert page.inner_text(".pf2-id h2") == name

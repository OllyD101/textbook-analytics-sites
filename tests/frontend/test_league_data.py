"""League section, Task 1: reading the league files (club names, results, form, totals)."""
from conftest import open_site
from league_fixtures import serve_league


def _site(browser, site_url, which="full"):
    page, errors = open_site(browser, site_url)
    serve_league(page, which)
    return page, errors


def _file(page, season="2026", xi="1st"):
    return f"lgFile('{season}', '{xi}')"


def test_club_and_xi_from_team_name(browser, site_url):
    page, _ = _site(browser, site_url)
    assert page.evaluate("() => [lgClubOf('Hull Strikers – 2nd XI'), lgXiOf('Hull Strikers – 2nd XI'), lgClubOf('A – B – 1st XI'), lgXiOf('Hessle CC'), lgClubOf('Hessle CC')]") == \
        ["Hull Strikers", "2nd", "A – B", "", "Hessle CC"]
    assert page.evaluate("() => [lgIsHessle('Hessle CC – 2nd XI'), lgIsHessle('Hessle Town – 1st XI'), lgIsHessle('Cottingham CC – 1st XI')]") == [True, False, False]


EXPECT = {  # game id: (winner side, home side's letter)
    1: ("h", "W"), 2: ("h", "W"), 3: ("a", "L"), 4: (None, "D"), 5: (None, "A"), 6: (None, "D"), 7: ("h", "W"),
    8: ("a", "L"), 9: ("h", "W"), 10: ("h", "W"), 11: (None, None), 12: ("h", "W"),
}


def test_result_wordings(browser, site_url):
    page, errors = _site(browser, site_url)
    got = page.evaluate("async () => { const f = await lgFile('2026', '1st'); const o = {}; f.games.forEach(g => { const r = lgResult(g, f.teams); o[g.id] = [r.win, r.kind, r.margin]; }); return o; }")
    for gid, (win, kind) in EXPECT.items():
        assert got[str(gid)][:2] == [win, kind], gid
    assert got["1"][2] == "by 5 wickets" and got["2"][2] == "by 83 runs" and got["11"][2] == ""
    assert errors == []


def test_two_sides_same_club_result(browser, site_url):
    page, _ = _site(browser, site_url)
    assert page.evaluate("async () => { const f = await lgFile('2026', '2nd'); const r = lgResult(f.games[0], f.teams); return [r.win, r.kind]; }") == ["a", "L"]


def test_totals_check_matches_pipeline(browser, site_url):
    page, _ = _site(browser, site_url)
    bad = page.evaluate("async () => (await lgFile('2026', '1st')).games.filter(g => !lgTotalsOk(g)).map(g => g.id)")
    assert bad == [12]


def test_form_last_five(browser, site_url):
    page, _ = _site(browser, site_url)
    assert page.evaluate("async () => lgForm(await lgFile('2026', '1st'), 'Hessle CC', '1st')") == ["W", "D", "A", "D", "W"]
    assert page.evaluate("async () => lgForm(await lgFile('2026', '1st'), 'Cottingham CC', '1st')") == ["W", "A", "W"]
    assert page.evaluate("async () => lgForm(await lgFile('2026', '1st'), 'Nobody CC', '1st')") == []


def test_seasons_with_files(browser, site_url):
    page, _ = _site(browser, site_url)
    assert page.evaluate("async () => lgSeasonsWithFiles(await lgLoadIndex(), '1st')") == ["2026", "2025"]


def test_missing_index_is_null(browser, site_url):
    page, errors = _site(browser, site_url, "none")
    assert page.evaluate("async () => [await lgLoadIndex(), await lgFile('2026', '1st')]") == [None, None]
    assert errors == []


def test_failed_file_is_not_cached(browser, site_url):
    page, _ = _site(browser, site_url, "broken")
    assert page.evaluate("async () => await lgFile('2026', '1st')") is None
    page.unroute("**/league/*.json*")
    serve_league(page)
    assert page.evaluate("async () => (await lgFile('2026', '1st')).games.length") == 12


def test_form_for_a_side_from_another_xi(browser, site_url):
    """Review: in Hessle's 2nd XI division, Humbleton's 1st XI must still get its form; a club with two sides needs the XI."""
    page, _ = _site(browser, site_url)
    got = page.evaluate("""async () => { const f = await lgFile('2026', '2nd');
        return [lgForm(f, 'Humbleton CC', ''), lgForm(f, 'Hull Strikers CC', ''), lgForm(f, 'Hull Strikers CC', '3rd'), lgForm(f, 'Hessle CC', '2nd')]; }""")
    assert got == [["W"], [], ["W"], ["L", "L", "W"]]


def _r(page, season, xi, gid):
    return page.evaluate("""async ([s, x, id]) => { const f = await lgFile(s, x); const r = lgResult(f.games.find(g => g.id === id), f.teams); return [r.win, r.kind, r.margin, r.con]; }""", [season, xi, gid])


def test_won_without_margin_gets_margin_from_scores(browser, site_url):
    page, _ = _site(browser, site_url)
    assert _r(page, "2026", "1st", 2) == ["h", "W", "by 83 runs", None]
    assert _r(page, "2026", "2nd", 34)[:3] == ["h", "W", "by 10 wickets"]


def test_conceded_named_side_loses(browser, site_url):
    page, _ = _site(browser, site_url)
    assert _r(page, "2026", "1st", 9) == ["h", "W", "", "a"]


def test_sunday_xi_team_name_read(browser, site_url):
    page, _ = _site(browser, site_url)
    assert _r(page, "2026", "2nd", 34)[0] == "h"


def test_margin_not_invented(browser, site_url):
    page, _ = _site(browser, site_url)
    assert _r(page, "2026", "2nd", 35) == ["h", "W", "", None]


def test_real_files_all_readable(browser, site_url):
    """Every won or conceded game in the site's own league files has a side named (none left unread)."""
    import json, pathlib
    page, _ = open_site(browser, site_url)
    names = [f["file"] for f in json.loads((pathlib.Path(__file__).resolve().parents[2] / "docs/league/index.json").read_text())["files"]]
    bad = page.evaluate("""async (names) => { const out = [];
        for (const n of names) { const f = await (await fetch('league/' + n)).json();
          f.games.forEach(g => { if (/won|conceded/i.test(g.res) && !lgResult(g, f.teams).win) out.push(n + ': ' + g.res); }); }
        return out; }""", names)
    assert bad == []


def test_result_naming_a_side_by_another_name(browser, site_url):
    """Older results name a side 'South Holderness CC - An XI' while the team list says '– 2nd XI'."""
    page, _ = _site(browser, site_url)
    got = page.evaluate("""() => { const T = { 1: 'South Holderness CC – 2nd XI', 2: 'Walkington CC – 1st XI' };
      const r = s => { const x = lgResult({ h: '1', a: '2', res: s }, T); return [x.win, x.kind]; };
      return [r('South Holderness CC - An XI - Won'), r('South Holderness CC - An XI - Conceded'), r('Walkington CC - Sunday XI - Won')]; }""")
    assert got == [["h", "W"], ["a", "L"], ["a", "L"]]

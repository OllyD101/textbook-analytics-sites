"""League section, Task 5: the Leaders tab, counted from the saved league files by hand here."""
import json
from league_fixtures import FIX
from test_league_section import open_league

FOOT = "Averages need 5 innings or 10 overs. Strike rate counts only innings with balls recorded."


def _games(*files):
    for n in files:
        f = json.loads((FIX / n).read_text())
        for g in f["games"]:
            if g.get("nosc"):
                continue
            ok = all(not i["bat"] or i["r"] is None or sum(b[2] or 0 for b in i["bat"]) + (i["x"] or 0) == i["r"] for i in g["inn"])
            if ok:
                yield f, g


def _runs(*files):
    t = {}
    for f, g in _games(*files):
        for i in g["inn"]:
            for b in i["bat"]:
                if "did not bat" in (b[4] or ""):
                    continue
                t[b[1]] = t.get(b[1], 0) + (b[2] or 0)
    return t


def _top(page):
    return page.evaluate("""() => [...document.querySelectorAll('#lg-body .lgl-list:first-of-type .lgl-r:not(.lgl-h)')].map(r => ({
        name: r.querySelector('.lgl-nm').textContent.trim(), v: r.querySelector('.lgl-v').textContent.trim(), me: r.classList.contains('me') }))""")


def _measure(page, label):
    page.click(f"#lg-body .lgl-meas button:has-text('{label}')")
    page.wait_for_timeout(200)
    return _top(page)


def _open(browser, site_url, q="lgt=leaders"):
    page, errors = open_league(browser, site_url, query=q)
    page.wait_for_selector("#lg-body .lgl-r")
    return page, errors


def test_runs_top10_matches_hand_count(browser, site_url):
    page, errors = _open(browser, site_url)
    want = sorted(_runs("2026-1st.json").items(), key=lambda kv: (-kv[1], "P" + kv[0]))[:10]
    got = _top(page)
    assert [(r["name"], int(r["v"])) for r in got] == [("P" + k, v) for k, v in want]
    assert errors == []


def test_minimums_apply(browser, site_url):
    page, _ = _open(browser, site_url)
    bavg = [r["name"] for r in _measure(page, "Batting avg")]
    assert "P1000" in bavg and "P1002" not in bavg
    econ = [r["name"] for r in _measure(page, "Economy")]
    assert "P1000" in econ and "P6001" not in econ
    sr = {r["name"]: r["v"] for r in _measure(page, "Strike rate")}
    assert sr["P1001"] == "81.9"


def test_mismatched_game_left_out(browser, site_url):
    page, _ = _open(browser, site_url)
    assert next(int(r["v"]) for r in _top(page) if r["name"] == "P6000") == 120


def test_hessle_highlight_and_count(browser, site_url):
    page, _ = _open(browser, site_url)
    got = _top(page)
    n = sum(1 for r in got if r["name"].startswith("P1"))
    assert all(r["me"] == r["name"].startswith("P1") for r in got)
    assert f"{n} Hessle in the top 10" in page.inner_text("#lg-body .lgl-list")


def test_last_five_combines_files_and_lists_divisions(browser, site_url):
    page, _ = _open(browser, site_url)
    page.click("#lg-body .lgl-span button:has-text('Last 5 seasons')")
    page.wait_for_timeout(400)
    both = _runs("2026-1st.json", "2025-1st.json")
    assert next(int(r["v"]) for r in _top(page) if r["name"] == "P1000") == both["1000"]
    t = page.inner_text("#lg-body .lgl-divs")
    assert "Premier Division 2026" in t and "Division One 2025" in t


def test_footnote_copy(browser, site_url):
    page, _ = _open(browser, site_url)
    assert FOOT in page.inner_text("#lg-body")


def test_retired_hurt_not_out_and_absent_skipped(browser, site_url):
    """Review: 'retired hurt' is not out; 'absent' / 'absent hurt' is no innings."""
    page, _ = _open(browser, site_url)
    got = page.evaluate("""() => { const f = {teams: {"1": "A CC – 1st XI", "2": "B CC – 1st XI"}, games: [{id: 1, d: "2026-05-01", h: "1", a: "2", res: "",
        inn: [{t: "1", r: 50, w: 1, o: "20", x: 0, bat: [["A", "9", 30, 40, "retired hurt", ""], ["C", "8", 20, 20, "b", "X"], ["D", "7", 0, null, "absent hurt", ""]], bowl: []}]}]};
        const ps = lgLeaderStats([f]), a = ps.find(p => p.id === "9"), d = ps.find(p => p.id === "7");
        return [a.inns, a.outs, a.hs, a.hsNo, d ? d.inns : 0]; }""")
    assert got == [1, 0, 30, True, 0]

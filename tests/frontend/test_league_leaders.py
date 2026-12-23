"""League section, Task 5: the Leaders tab, counted from the saved league files by hand here."""
import json
from league_fixtures import FIX
from test_league_section import open_league

FOOT = "Averages need 5 innings or 10 overs. Strike rate counts only innings with balls recorded. Every game with a scorecard counts, abandoned ones too."


def _games(*files):
    for n in files:
        f = json.loads((FIX / n).read_text())
        for g in f["games"]:
            if g.get("nosc"):
                continue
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
    return page.evaluate("""() => [...document.querySelectorAll('#lg-body .lgl-list:first-of-type tbody .lgl-r')].map(r => ({
        name: r.querySelector('.lgl-nm').textContent.trim(), v: r.querySelector('.lgl-v').textContent.trim(), me: r.classList.contains('me') }))""")


def _measure(page, label):
    page.click(f"#lg-body .lgl-meas button:has-text('{label}')")
    page.wait_for_timeout(200)
    return _top(page)


def _open(browser, site_url, q="lgt=leaders", width=390):
    page, errors = open_league(browser, site_url, query=q, width=width)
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


def test_a_card_that_does_not_add_up_still_counts_and_is_mentioned(browser, site_url):
    page, _ = _open(browser, site_url)
    assert next(int(r["v"]) for r in _top(page) if r["name"] == "P6000") == _runs("2026-1st.json")["6000"] > 120
    assert "In 1 of them the batting and extras don’t quite add up" in page.inner_text("#lg-body .lgl-foot")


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



def _heads(page):
    return page.evaluate("() => [...document.querySelectorAll('#lg-body .lgl-list:first-of-type thead th')].map(t => t.textContent.replace(/[▲▼]/g, '').trim())")


def _batters():
    t = set()
    for f, g in _games("2026-1st.json"):
        for i in g["inn"]:
            for b in i["bat"]:
                if "did not bat" not in (b[4] or "") and not (b[4] or "").startswith("absent"):
                    t.add(b[1])
    return t


def test_batting_table_columns(browser, site_url):
    page, _ = _open(browser, site_url)
    assert _heads(page) == ["#", "Player", "Runs", "Inns", "NO", "HS", "Avg", "SR", "50s", "100s"]


def test_bowling_table_columns(browser, site_url):
    page, _ = _open(browser, site_url)
    _measure(page, "Wickets")
    assert _heads(page) == ["#", "Player", "Wkts", "Overs", "Mdns", "Runs", "Best", "Avg", "Econ", "5w"]


def test_header_tap_sorts_and_reverses(browser, site_url):
    page, _ = _open(browser, site_url)
    page.click("#lg-body .lgl-list:first-of-type thead th:has-text('HS')")
    page.wait_for_timeout(200)
    assert _heads(page)[2] == "HS"
    vals = [int(r["v"].rstrip("*")) for r in _top(page)]
    assert vals == sorted(vals, reverse=True)
    page.click("#lg-body .lgl-list:first-of-type thead th:has-text('HS')")
    page.wait_for_timeout(200)
    vals2 = [int(r["v"].rstrip("*")) for r in _top(page)]
    assert vals2 == sorted(vals2) and vals2[0] <= vals[-1]


def test_show_all_lists_everyone(browser, site_url):
    page, _ = _open(browser, site_url)
    assert len(_top(page)) == 10
    page.click("#lg-body .lgl-more")
    page.wait_for_timeout(200)
    assert len(_top(page)) == len(_batters())


def test_search_filters_by_player_and_club(browser, site_url):
    page, _ = _open(browser, site_url)
    page.fill("#lg-body .lgl-q", "p30")
    page.wait_for_timeout(300)
    names = [r["name"] for r in _top(page)]
    assert names and all(n.startswith("P30") for n in names)
    page.fill("#lg-body .lgl-q", "welton")
    page.wait_for_timeout(300)
    clubs = page.evaluate("() => [...document.querySelectorAll('#lg-body .lgl-list:first-of-type tbody .lgl-r small')].map(s => s.textContent.trim())")
    assert clubs and set(clubs) == {"Welton"}


def test_minimum_only_when_sorting_by_average(browser, site_url):
    page, _ = _open(browser, site_url)
    page.click("#lg-body .lgl-more")
    page.wait_for_timeout(200)
    assert "P1002" in [r["name"] for r in _top(page)]
    page.click("#lg-body .lgl-list:first-of-type thead th:has-text('Avg')")
    page.wait_for_timeout(200)
    assert "P1002" not in [r["name"] for r in _top(page)]


def test_nobody_past_minimum_message(browser, site_url):
    page, errors = _open(browser, site_url, q="lgt=leaders&lgx=2nd")
    _measure(page, "Batting avg")
    assert "Nobody has reached the minimum yet." in page.inner_text("#lg-body")
    assert errors == []


def test_phone_table_scrolls_inside_card(browser, site_url):
    page, _ = _open(browser, site_url, width=360)
    assert page.evaluate("() => { const s = document.querySelector('#lg-body .lgl-scroll'); return s.scrollWidth > s.clientWidth; }")
    assert page.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth")


def test_search_keeps_focus_while_typing(browser, site_url):
    """Review: on phones the keyboard must stay open while the list filters."""
    page, _ = _open(browser, site_url)
    page.click("#lg-body .lgl-q")
    page.keyboard.type("p3")
    page.wait_for_timeout(700)
    assert page.evaluate("() => document.activeElement.classList.contains('lgl-q')")
    page.keyboard.type("0")
    page.wait_for_timeout(700)
    assert page.evaluate("() => document.activeElement.value") == "p30"
    names = [r["name"] for r in _top(page)]
    assert names and all(n.startswith("P30") for n in names)


def test_sticky_rank_column_not_covered(browser, site_url):
    page, _ = _open(browser, site_url, width=360)
    ok = page.evaluate("""() => { const k = document.querySelector('#lg-body .lgl-t td.lgl-k'), p = document.querySelector('#lg-body .lgl-t td.lgl-p');
        k.textContent = '916'; return parseFloat(getComputedStyle(p).left) >= k.getBoundingClientRect().width - 0.5 && k.scrollWidth <= k.clientWidth; }""")
    assert ok

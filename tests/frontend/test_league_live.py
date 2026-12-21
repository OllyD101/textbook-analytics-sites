"""League live scores: Watch › Around the league, today's games on League › Results, and the live scorecard."""
import json
from datetime import date
from conftest import open_site
from league_fixtures import serve_league

TODAY = [date.today().isoformat()]   # set to the page's own (frozen) date in _site
T = {"11": "Cottingham CC – 1st XI", "12": "Beverley Town CC – 1st XI", "13": "Hessle CC – 1st XI", "14": "Welton CC – 1st XI",
     "15": "Kirkella CC – 1st XI", "16": "Walkington CC – 1st XI", "21": "Hessle CC – 2nd XI", "22": "Sutton CC – 2nd XI"}


def _inn(t, r, w, o, bat):
    return {"t": t, "r": r, "w": w, "o": o, "x": 0, "bat": [[n, str(i), runs, balls, how, "B Bowler"] for i, (n, runs, balls, how) in enumerate(bat)],
            "bowl": [["B Bowler", "99", "8", 1, 30, 1]]}


def _g(mid, h, a, status, inn=(), res="", chase=None, start="13:00", xi="1st", wc=None, wch=None):
    sub = {k: T[k] for k in (h, a)}
    return {"key": f"L|{mid}", "id": mid, "date": TODAY[0], "xi": xi, "div": "Division 1 Holderness" if xi == "1st" else "Division 2",
            "start": start, "max_overs": 45, "teams": sub, "h": h, "a": a, "res": res, "status": status, "inn": list(inn), "chase": chase,
            "updated": "2020-01-01T00:00:00Z", "wc": wc, "wch": wch, "wcn": 1382 if wc else None, "wcf": 2006 if wc else None}


def rows(need=117):
    return [
        _g(1, "11", "12", "live", [_inn("11", 212, 4, "40", [("A One", 100, 90, "ct"), ("A Two", 112, 100, "not out")]),
                                   _inn("12", 213 - need, 3, "21.4", [("B One", 40, 50, "b"), ("B Two", 213 - need - 40, 44, "not out")])],
           chase={"need": need, "balls_left": 140, "batting": "12"}, wc={"11": 83, "12": 17}, wch=[[240, 60], [300, 75], [370, 83]]),
        _g(2, "13", "14", "live", [_inn("14", 231, 10, "44.5", [("W One", 231, 200, "b")]), _inn("13", 187, 6, "38.2", [("H One", 187, 150, "not out")])],
           chase={"need": 45, "balls_left": 46, "batting": "13"}),
        _g(3, "15", "16", "not started", start="23:59"),
        _g(4, "16", "11", "result", [_inn("16", 100, 10, "30", [("X", 100, 90, "b")]), _inn("11", 101, 1, "20", [("Y", 101, 80, "not out")])],
           res="Cottingham CC - 1st XI - Won"),
        _g(5, "22", "15", "live", [_inn("22", 50, 2, "12", [("S", 50, 60, "not out")])], xi="2nd"),
    ]


def _site(browser, site_url, data, width=390, height=900):
    page, errors = open_site(browser, site_url, width=width, height=height)
    TODAY[0] = page.evaluate("() => _lgToday()")
    seen = []

    def handle(r):
        seen.append(r.request.url)
        u = r.request.url.replace("%7C", "|"); league = "like.L" in u and "not.like" not in u
        body = [{"data": d, "updated_at": d["updated"]} for d in data()] if league else []
        r.fulfill(status=200, body=json.dumps(body), content_type="application/json", headers={"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "GET, OPTIONS"})
    page.route("**/rest/v1/live_scores**", handle)
    serve_league(page)
    page.evaluate("() => { loadLiveScores(); return loadLeagueLive(); }")
    page.wait_for_timeout(300)
    return page, errors, seen


def test_hessle_scoreboard_leaves_out_league_rows(browser, site_url):
    page, _, seen = _site(browser, site_url, rows)
    hessle = [u for u in seen if "not.like" in u]
    assert hessle and all("L%7C" in u or "L|" in u for u in hessle)


def test_watch_around_the_league(browser, site_url):
    page, errors, _ = _site(browser, site_url, rows)
    page.evaluate("() => showPage('watch')")
    page.wait_for_selector("#watch-league .lgl-watch")
    xis = page.evaluate("() => [...document.querySelectorAll('#watch-league .lgx-xis button')].map(b => b.textContent.trim())")
    assert xis == ["1st XI · 3", "2nd XI · 1"]
    t = page.inner_text("#watch-league")
    assert "Hessle" not in [n.strip() for n in page.evaluate("() => [...document.querySelectorAll('#watch-league .lgr-n')].map(n => n.textContent)")]
    assert "Beverley Town need 117 from 23.2 overs" in t and "Starts 23:59" in t and "Cottingham won by 9 wickets" in t
    assert page.locator("#watch-league .lgl-live").count() >= 1 and page.locator("#watch-league .lgl-fin").count() == 1
    assert page.locator("#watch-league .lgl-bat").count() == 1
    page.click("#watch-league .lgx-xis button:has-text('2nd XI')")
    assert "Sutton" in page.inner_text("#watch-league") and "Division 2" in page.inner_text("#watch-league")
    assert errors == []


def test_results_today_at_the_top(browser, site_url):
    page, errors, _ = _site(browser, site_url, rows)
    page.evaluate("() => { LG.y = String(new Date().getFullYear()); LG.picked = true; showPage('league'); lgSetTab('results'); }")
    page.wait_for_selector("#lg-live .lgl-g")
    assert "today" in page.inner_text("#lg-live .lgl-today").lower() and page.locator("#lg-live .lgl-today .lgl-live").count() == 1
    first = page.evaluate("() => [...document.querySelectorAll('#lg-live .lgl-g')[0].querySelectorAll('.lgr-n')].map(n => n.textContent.trim())")
    assert any("Hessle" in n for n in first)                  # Hessle's game first
    assert page.locator("#lg-live .lgl-g").count() == 4
    page.evaluate("() => lgClubResults('kirkella')")
    page.wait_for_timeout(300)
    assert page.locator("#lg-live .lgl-g").count() == 1
    assert errors == []


def test_live_scorecard_updates_while_open(browser, site_url):
    state = {"need": 117}
    page, errors, _ = _site(browser, site_url, lambda: rows(state["need"]))
    page.evaluate("() => showPage('watch')")
    page.wait_for_selector("#watch-league .lgl-g")
    page.click("#watch-league .lgl-g >> nth=0 >> .lgr-n >> nth=0")
    page.wait_for_selector("#lgc[open] .lgc-bat")
    head = page.inner_text("#lgc .lgc-head")
    assert "LIVE" in head and "Beverley Town need 117" in head
    assert page.evaluate("() => [...document.querySelectorAll('#lgc .lgc-bat .lgc-in')].map(s => s.textContent)") == ["batting"]
    state["need"] = 60
    page.evaluate("() => loadLeagueLive()")
    page.wait_for_timeout(300)
    assert "Beverley Town need 60" in page.inner_text("#lgc .lgc-head")
    page.keyboard.press("Escape")
    page.wait_for_timeout(200)
    assert page.evaluate("() => document.activeElement.classList.contains('lgr-sc')")
    assert errors == []


def test_no_league_games_no_section(browser, site_url):
    page, errors, _ = _site(browser, site_url, lambda: [])
    page.evaluate("() => showPage('watch')")
    page.wait_for_timeout(300)
    assert page.inner_text("#watch-league").strip() == ""
    assert errors == []


def test_refresh_keeps_the_sheets_scroll_and_focus(browser, site_url):
    """Review: the minute's refresh mustn't jump the open scorecard to the top or drop keyboard focus."""
    page, errors, _ = _site(browser, site_url, rows, width=390, height=420)
    page.evaluate("() => showPage('watch')")
    page.wait_for_selector("#watch-league .lgl-g")
    page.click("#watch-league .lgl-g >> nth=0 >> .lgr-n >> nth=0")
    page.wait_for_selector("#lgc[open] .lgc-bat")
    page.evaluate("() => { const s = document.querySelector('#lgc .lgc-sheet'); s.scrollTop = 120; document.querySelector('#lgc .lgc-inns button').focus(); }")
    page.evaluate("() => loadLeagueLive()")
    page.wait_for_timeout(300)
    assert page.evaluate("() => document.querySelector('#lgc .lgc-sheet').scrollTop") >= 100
    assert page.evaluate("() => document.activeElement.closest('.lgc-inns') !== null")
    assert errors == []


def test_xi_count_matches_the_cards(browser, site_url):
    page, _, _ = _site(browser, site_url, rows)
    page.evaluate("() => showPage('watch')")
    page.wait_for_selector("#watch-league .lgl-g")
    label = page.inner_text("#watch-league .lgx-xis button.on")
    assert label == f"1st XI · {page.locator('#watch-league .lgl-g').count()}"


PTS = """(c) => {
  const T = {'1': 'Aaa CC – 1st XI', '2': 'Bbb CC – 1st XI'};
  const g = (res, inn, status, key) => ({key: key || 'L|1', teams: T, h: '1', a: '2', res: res, status: status || 'result', inn: inn, date: '2026-12-09', chase: null});
  const I = (t, r, w) => ({t: t, r: r, w: w, o: '40', bat: [], bowl: []});
  const done = (k) => g('Aaa CC - 1st XI - Won', [I('1', 100, 10), I('2', 50, 10)], 'result', 'L|' + k);
  const cases = {
    runs80: lgGamePoints(g('Aaa CC - 1st XI - Won', [I('1', 200, 10), I('2', 160, 10)])),
    runs92: lgGamePoints(g('Aaa CC - 1st XI - Won', [I('1', 200, 10), I('2', 185, 10)])),
    runs70: lgGamePoints(g('Aaa CC - 1st XI - Won', [I('1', 200, 10), I('2', 140, 10)])),
    wkts8: lgGamePoints(g('Aaa CC - 1st XI - Won', [I('2', 150, 10), I('1', 151, 8)])),
    wkts6: lgGamePoints(g('Aaa CC - 1st XI - Won', [I('2', 150, 10), I('1', 151, 6)])),
    tie: lgGamePoints(g('Match tied', [I('1', 150, 10), I('2', 150, 10)])),
    wash: lgGamePoints(g('Abandoned', [])),
    con2: lgGamePoints(g('Bbb CC - 1st XI - Conceded', []), [done(7), done(8)]),
    con1: lgGamePoints(g('Bbb CC - 1st XI - Conceded', []), [done(7)]),
    notyet: lgGamePoints(g('', [I('1', 100, 3)], 'live')),
  };
  const out = {}; Object.keys(cases).forEach(k => { const v = cases[k]; out[k] = v ? [v['1'].pts, v['2'].pts] : null; });
  return out;
}"""


def test_points_rules(browser, site_url):
    page, _, _ = _site(browser, site_url, rows)
    got = page.evaluate(PTS, 0)
    assert got == {"runs80": [10, 2], "runs92": [10, 4], "runs70": [10, 0], "wkts8": [10, 4], "wkts6": [10, 2],
                   "tie": [5, 5], "wash": [4, 4], "con2": [10, 0], "con1": [4, 0], "notyet": None}


def test_if_it_finished_now_table(browser, site_url):
    page, errors, _ = _site(browser, site_url, rows)
    page.evaluate("() => showPage('watch')")
    page.wait_for_selector("#watch-league .lgl-proj")
    got = page.evaluate("""() => [...document.querySelectorAll('#watch-league .lgl-pr')].map(r => [r.querySelector('.lgl-pn').textContent, r.querySelector('b').textContent, r.querySelector('.lgl-pplus').textContent])""")
    by = {n: (int(p), plus) for n, p, plus in got}
    base = page.evaluate("() => Object.fromEntries(LEAGUE_TABLE.map(r => [_lgName(r), r.pts]))")
    assert by["Cottingham"] == (base["Cottingham"] + 10, "+10")       # ahead in the chase
    assert by["Beverley Town"] == (base["Beverley Town"], "+0")       # 96 of 212: under 75%
    assert by["Welton"] == (base["Welton"] + 10, "+10") and by["Hessle"] == (base["Hessle"] + 2, "+2")   # 187 of 231 = 81%
    assert by["Walkington"] == (base["Walkington"], "")               # finished before the table was fetched: already in it
    pts = [int(p) for _, p, _ in got]
    assert pts == sorted(pts, reverse=True)
    assert errors == []



def test_wincast_bar_on_live_cards(browser, site_url):
    page, errors, _ = _site(browser, site_url, rows)
    page.evaluate("() => showPage('watch')")
    page.wait_for_selector("#watch-league .wcb")
    assert page.locator("#watch-league .wcb").count() == 1          # only the game with a WinCast
    label = page.get_attribute("#watch-league .wcb", "aria-label")
    assert label == "WinCast: Cottingham 83%, Beverley Town 17%"
    widths = page.evaluate("() => [...document.querySelectorAll('#watch-league .wcb-bar i')].map(i => i.style.width)")
    assert widths == ["83%", "17%"]
    assert errors == []


def test_wincast_chart_on_live_scorecard(browser, site_url):
    page, errors, _ = _site(browser, site_url, rows)
    page.evaluate("() => showPage('watch')")
    page.wait_for_selector("#watch-league .lgl-g")
    page.click("#watch-league .lgl-g >> nth=0 >> .lgr-n >> nth=0")
    page.wait_for_selector("#lgc[open] .wcc")
    assert page.evaluate("() => document.querySelector('#lgc .wcc polyline').getAttribute('points').trim().split(' ').length") == 3
    assert "1,382 league games since 2006" in page.inner_text("#lgc .wc-note")
    assert errors == []


def _bar_colours(page):
    return page.evaluate("() => [...document.querySelectorAll('#watch-league .wcb-bar i')].map(i => getComputedStyle(i).backgroundColor)")


def test_wincast_bar_uses_club_colours(browser, site_url):
    page, errors, _ = _site(browser, site_url, rows)
    page.evaluate("() => showPage('watch')")
    page.wait_for_selector("#watch-league .wcb")
    want = page.evaluate("() => [clubColour('Cottingham CC'), clubColour('Beverley Town CC')].map(c => { const d = document.createElement('i'); d.style.background = c; document.body.appendChild(d); const v = getComputedStyle(d).backgroundColor; d.remove(); return v; })")
    assert _bar_colours(page) == want and want[0] != want[1]
    assert errors == []


def test_club_colours_readable_and_distinct(browser, site_url):
    page, _, _ = _site(browser, site_url, rows)
    got = page.evaluate("""() => {
      const lum = h => { const n = parseInt(h.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
      const all = Object.keys(CREST_COLOURS).map(k => clubColour(k.replace(/-/g, ' ')));
      const pair = wcPair('Welton CC', 'Newport CC');          // both maroon: the second gets its other colour
      return {dark: all.filter(c => lum(c) < 0.06).length, pair: pair, unknown: clubColour('Nowhere CC'), hessle: clubColour('Hessle CC'),
              withHessle: wcPair('Welton CC', 'Hessle CC'), welton: clubColour('Welton CC')};
    }""")
    assert got["dark"] == 0                                    # every colour shows up on the dark cards
    assert got["pair"][0] != got["pair"][1]
    assert got["unknown"] == "#8b949e" and got["hessle"] == "#e5484d"
    assert got["withHessle"][1] == "#e5484d" and got["withHessle"][0] != got["welton"]   # Hessle keeps red; Welton switches

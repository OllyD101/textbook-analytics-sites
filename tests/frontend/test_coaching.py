"""Coaching: the drills, the winter plan, team nets and match day. The figures are checked against sums done here."""
import re
from collections import Counter

import pytest

from conftest import open_site

ACTIVE = "() => document.querySelector('.page.active').id.replace('page-', '')"
VIEWS = ("you", "drills", "plan", "nets", "match")


def coaching(browser, site_url, width=390, me="Matthew Stevenson"):
    page, errors = open_site(browser, site_url, width=width)
    page.evaluate("n => { if (n) { localStorage.setItem('hessle.me', n); ME.name = n; ME.ok = null; } showPage('coaching'); }", me)
    page.wait_for_function("() => DETAIL_READY")
    return page, errors


def test_every_drill_is_complete_and_every_pointer_has_one(browser, site_url):
    page, errors = coaching(browser, site_url)
    D = page.evaluate("() => CO_DRILLS")
    assert len({d["id"] for d in D}) == len(D) >= 18
    for d in D:
        assert d["skill"] in ("bat", "bowl", "keep", "field") and set(d["where"]) <= {"home", "net", "pair"} and d["where"], d["id"]
        assert 5 <= d["mins"] <= 20 and 3 <= len(d["steps"]) <= 4 and d["harder"] and d["game"] and d["kit"] and d["aim"], d["id"]
        assert d["score"][0] > 0 and d["score"][1], d["id"]
        # full-pace bowling always carries the ECB's limits
        assert d["skill"] != "bowl" or d.get("fast") or d["where"] == ["home"], d["id"]
    src = page.evaluate("() => woFor.toString()")
    titles = page.evaluate("() => { const t = new Set(); clubPlayers().forEach(p => woFor(p).bad.forEach(x => t.add(x.title))); return [...t]; }")
    titles += ["No-balls", "Wides", "Runs an over", "Taking wickets", "Batting first", "Chasing", "At home", "Away", "Getting bowled", "LBW", "Getting caught",
               "Run outs", "Getting stumped", "Getting started", "Going on to fifty", "Bowling first", "Defending a score"]
    for t in set(titles):
        assert page.evaluate("t => coFor(t).length > 0 && !!CO_DAY[t]", t), t
    assert "title:" in src and errors == []


def test_views_drills_and_back(browser, site_url):
    page, errors = coaching(browser, site_url)
    for v in VIEWS[1:]:
        page.locator(f"#co .co-views [data-v={v}]").click()
        assert f"view={v}" in page.url and page.locator("#co .co-views .on").get_attribute("data-v") == v
        page.wait_for_timeout(600)
    page.evaluate("() => coOpen('drills')")
    page.locator("#co [data-k=skill][data-x=keep]").click()
    page.locator("#co [data-k=where][data-x=home]").click()
    assert page.locator("#co .co-grid .co-r").count() == 1
    page.wait_for_timeout(600)
    page.locator("#co .co-grid .co-r").click()
    assert "drill=wall" in page.url and "Low and soft" in page.locator("#co").inner_text()
    link = page.url
    page.wait_for_timeout(700)
    page.go_back()
    page.wait_for_selector("#co .co-grid .co-r")
    page.evaluate("() => showPage('batting')")
    assert "view=" not in page.url and "drill=" not in page.url
    page.goto(link)
    page.wait_for_function("() => /Low and soft/.test(document.getElementById('co').textContent)", timeout=30000)
    page.goto(site_url + "/index.html?page=workon")   # the old address
    page.wait_for_function("() => document.querySelector('#page-coaching.active #wo')", timeout=30000)
    assert errors == []


def test_scores_are_kept_and_checked(browser, site_url):
    page, errors = coaching(browser, site_url)
    page.evaluate("() => coOpen('drills', 'gate')")
    assert page.locator("#co .co-young").count() == 1
    page.fill("#coS", "18")
    page.locator("#co .co-add button").click()
    assert page.locator("#co .co-sc b").all_inner_texts() == ["18"]
    page.fill("#coS", "21")   # the same day: the later one counts
    page.locator("#co .co-add button").click()
    assert page.locator("#co .co-sc b").all_inner_texts() == ["21"]
    page.fill("#coS", "99")
    page.locator("#co .co-add button").click()
    assert page.locator("#co .co-sc b").all_inner_texts() == ["21"]
    page.locator("#co .co-undo").click()
    assert page.locator("#co .co-sc").count() == 0
    assert errors == []


def test_the_plan_from_start_to_finish(browser, site_url):
    page, errors = coaching(browser, site_url)
    page.evaluate("() => coOpen('plan')")
    want = page.evaluate("() => woFor(meName()).bad.map(x => coFor(x.title)[0].id)")
    picked = page.evaluate("() => [...document.querySelectorAll('#co .co-pk input:checked')].map(x => x.value)")
    assert sorted(picked) == sorted(want) and 1 <= len(picked) <= 3
    if len(picked) == 3:
        assert page.locator("#co .co-pk input:not(:checked):not(:disabled)").count() == 0
    assert "Start with nets on Sun 24 Jan" in page.locator("#co .cf-go").inner_text()
    page.locator("#co [data-now]").click()
    P = page.evaluate("() => _coGet('plan')")
    assert P["start"] == "2026-12-07"   # the tests' clock is Wednesday 9 December: that week's Monday
    assert "Week 1 of 12" in page.locator("#co").inner_text()
    page.locator("#co .co-tick").first.click()
    page.locator("#co .co-tick").nth(1).click()
    assert "2 of 24 sessions" in page.locator("#co").inner_text()
    page.locator("#co .co-tick").first.click()
    assert "1 of 24 sessions" in page.locator("#co").inner_text()
    for w in range(1, 13):
        S = page.evaluate("w => coSessions(_coGet('plan'), w).map(d => [d.id, d.where])", w)
        assert S[0][0] in picked and S[1][0] in picked and (len(picked) == 1 or S[0][0] != S[1][0]) and "home" in S[2][1], w
    for start, text in (("2026-11-02", "Make it harder"), ("2026-10-05", "Like a game"), ("2026-08-03", "Twelve weeks done")):
        page.evaluate("s => { const p = _coGet('plan'); p.start = s; _coPut('plan', p); renderCoaching(); }", start)
        assert text in page.locator("#co .wi-red").inner_text(), start
    page.locator("#co .cf-go[data-new]").click()
    page.locator("#co .co-pk input:checked").first.wait_for()
    assert errors == []


def test_calendar_reminders(browser, site_url):
    page, errors = coaching(browser, site_url)
    ics = page.evaluate("() => coIcs({ start: '2026-12-07', focus: ['line', 'defend'] }, 2)")
    assert ics.count("BEGIN:VEVENT") == ics.count("END:VEVENT") == 11
    days = re.findall(r"DTSTART;VALUE=DATE:(\d+)", ics)
    assert days[0] == "20261214" and days[-1] == "20270228"   # the last weeks have nets, on the Sunday
    assert "SUMMARY:Cricket\\, week 2 of 12: Call the line and Defend 30" in ics and "\n" not in ics.replace("\r\n", "")
    page.evaluate("() => { _coPut('plan', { start: '2026-12-07', focus: ['line'], done: {} }); coOpen('plan'); }")
    with page.expect_download() as d:
        page.locator("#co [data-cal]").click()
    # a week with nets goes on the Sunday, with the alert at 6 the evening before
    ics = page.evaluate("() => coIcs({ start: '2027-01-18', focus: ['line', 'defend'] }, 1)")
    days = re.findall(r"DTSTART;VALUE=DATE:(\d+)", ics)
    assert days[:2] == ["20270124", "20270131"] and days[8:] == ["20270321", "20270322", "20270329", "20270405"]
    assert ics.count("TRIGGER:-PT6H") == 9 and ics.count("TRIGGER:PT18H") == 3 and "Nets\\, week 1 of 12" in ics
    assert d.value.suggested_filename == "hessle-winter-plan.ics"
    assert errors == []


def test_team_nets_figures_and_session(browser, site_url):
    page, errors = coaching(browser, site_url, me="")
    page.evaluate("() => coOpen('nets')")
    d = page.evaluate("() => ({ y: _ctSeason(), m: CRICKET_DATA.matches, bowl: CRICKET_DATA.bowling, bat: CRICKET_DATA.batting, t: Object.fromEntries(_ctXIs(_ctSeason()).map(x => [x, ctTeam(x).list.map(l => [l.fix, l.f(x)])])) })")
    assert len(d["t"]) == 3
    assert page.evaluate("() => ctTeam('all').list.filter(l => l.fix === 'Wides')[0].f(_ctSeason())") == pytest.approx(
        sum(r["Wides"] or 0 for r in d["bowl"] if r["Date"][:4] == d["y"]) / sum(m["Date"][:4] == d["y"] for m in d["m"]))
    for xi, L in d["t"].items():
        got = dict(L)
        inn = lambda rows: [r for r in rows if r["Team"] == xi and r["Date"][:4] == d["y"]]
        games = len(inn(d["m"]))
        assert got["Wides"] == pytest.approx(sum(r["Wides"] or 0 for r in inn(d["bowl"])) / games)
        assert got["No-balls"] == pytest.approx(sum(r["No Balls"] or 0 for r in inn(d["bowl"])) / games)
        outs = [r for r in inn(d["bat"]) if r["Dismissal"] != "DNB" and r["Runs"] is not None and not re.match(r"(retired )?not out$", r["Dismissal"], re.I)]
        assert got["Getting bowled"] == pytest.approx(sum(r["Dismissal"] == "Bowled" for r in outs) / len(outs))
        top = [r for r in outs if r["Pos"] and r["Pos"] <= 3]
        assert got["Early wickets"] == pytest.approx(sum(r["Runs"] < 10 for r in top) / len(top))
        for mins in (60, 90):
            S = page.evaluate("a => { const T = ctTeam(a[0]); return ctSession(T, a[1]); }", [xi, mins])
            assert sum(s[0] for s in S) == mins and len(S) == 5 and all(s[2] for s in S)
            ids = [s[3] for s in S[1:4]]
            skills = {page.evaluate("i => coDrill(i).skill", i) for i in ids}
            assert len(set(ids)) == 3 and skills == {"bat", "bowl"}, (xi, ids)
    # it never says who
    names = page.evaluate("() => clubPlayers()")
    text = page.locator("#co").inner_text()
    assert not [n for n in names if n in text]
    page.evaluate("() => { navigator.share = undefined; window.__t = ''; navigator.clipboard.writeText = t => { window.__t = t; return Promise.resolve(); }; }")
    page.locator("#co [data-send]").click()
    sent = page.evaluate("() => window.__t")
    assert "Hessle nets, Sun 24 Jan, 90 minutes" in sent and "Warm up" in sent and not [n for n in names if n in sent]
    assert errors == []


def test_match_day_figures(browser, site_url):
    page, errors = coaching(browser, site_url, me="Joel Connell")
    page.evaluate("() => { CT.mxi = '1st'; coOpen('match'); }")
    d = page.evaluate("() => ({ y: +_ctSeason(), ob: CRICKET_DATA.opp_batting, ow: CRICKET_DATA.opp_bowling, bowl: CRICKET_DATA.bowling, clubs: _ctClubs('1st') })")
    checked = 0
    for opp in d["clubs"][:6]:
        since = str(d["y"] - 2)
        ok = lambda r: r["Opponent"] == opp and r["Team"] == "1st" and r["Date"][:4] >= since
        runs, wk = Counter(), Counter()
        for r in filter(ok, d["ob"]):
            runs[r["Batter"]] += r["Runs"] or 0
        for r in filter(ok, d["ow"]):
            wk[r["Bowler"]] += r["Wickets"] or 0
        W = page.evaluate("o => ctWatch('1st', o)", opp)
        for name, line in W:
            n = int(line.split()[0].replace(",", ""))
            checked += 1
            assert n == (max(runs.values()) if " runs in " in line else max(wk.values())), (opp, name, line)
            assert (runs if " runs in " in line else wk)[name] == n
        for title, line in page.evaluate("o => ctTips('Joel Connell', '1st', o)", opp):
            if title == "You’ve done it before":
                best = max((r["Wickets"], -r["Runs"]) for r in d["bowl"] if r["Bowler"] == "Joel Connell" and r["Opponent"] == opp)
                assert f"{best[0]} for {-best[1]} " in line or not re.match(r"\d+ for ", line)
        page.select_option("#coOpp", opp)
        page.wait_for_function("o => document.querySelector('#co .wi-red h2').textContent.includes(o)", arg=opp.replace(" CC", ""), timeout=5000)
    assert checked >= 6
    page.locator("#co [data-scout]").click()
    page.wait_for_function("() => document.querySelector('#page-opponents.active')")
    assert errors == []


def test_next_fixture_comes_first(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    page.evaluate("() => { HBX.fxAsked = true; HBX.fx = [{ date: '2026-12-12', xi: '2nd', opp: 'Swanland', ha: 'Away' }]; scNextUp(); }")
    page.locator("#hb-next button", has_text="Tips before you play").click()
    page.wait_for_function("() => document.querySelector('#page-coaching.active #coOpp')")
    head = page.locator("#co .wi-red").inner_text()
    assert "Swanland away" in head and "2nd XI, Sat 12 Dec 26" in head and "aren’t out yet" not in head
    assert errors == []


@pytest.mark.parametrize("width", [320, 390, 1280])
def test_every_view_fits(browser, site_url, width):
    page, errors = coaching(browser, site_url, width=width)
    for v in VIEWS:
        page.evaluate("v => coOpen(v)", v)
        page.wait_for_timeout(250)
        assert page.evaluate("() => document.documentElement.scrollWidth <= innerWidth + 1"), v
        small = page.evaluate("""() => [...document.querySelectorAll('#page-coaching *')].filter(e => e.offsetParent && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && !e.closest('svg') && parseFloat(getComputedStyle(e).fontSize) < 12).map(e => e.textContent.slice(0, 30))""")
        assert small == [], v
        tiny = page.evaluate("() => [...document.querySelectorAll('#page-coaching button, #page-coaching summary, #page-coaching input, #page-coaching select')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 24).map(e => e.outerHTML.slice(0, 80))")
        assert tiny == [], v
    for i in page.evaluate("() => CO_DRILLS.map(d => d.id)"):
        page.evaluate("i => coOpen('drills', i)", i)
        assert page.evaluate("() => document.documentElement.scrollWidth <= innerWidth + 1"), i
    assert errors == []


def test_sunday_nets(browser, site_url):
    page, errors = coaching(browser, site_url, me="Oliver Davison")
    N = page.evaluate("() => netsAll()")
    assert N[0] == "2027-01-24" and all(page.evaluate("d => new Date(d + 'T12:00:00').getDay()", d) == 0 for d in N)
    page.evaluate("() => coOpen('nets')")
    assert page.locator("#co [data-day]").count() == len(N) and "Sun 24 Jan’s session" in page.locator("#co").inner_text()
    # every Sunday: the main problem, something for batters and bowlers, and a change from the week before
    for xi in ("all", "1st", "2nd", "3rd"):
        W = page.evaluate("x => { const T = ctTeam(x); return netsAll().map((d, i) => ctSession(T, 90, i).map(s => s[3])); }", xi)
        assert len({w[1] for w in W}) == 1
        for i, w in enumerate(W):
            assert len(set(w[1:4])) == 3 and {page.evaluate("i => coDrill(i).skill", x) for x in w[1:4]} == {"bat", "bowl"}, (xi, w)
            assert not i or w != W[i - 1], (xi, i)
    page.locator("#co [data-day]").nth(2).click()
    assert "Sun 07 Feb’s session" in page.locator("#co").inner_text()
    # the plan waits for nets, and says when
    page.evaluate("() => coOpen('plan')")
    page.locator("#co .cf-go").click()
    assert page.evaluate("() => _coGet('plan').start") == "2027-01-18"
    text = page.locator("#co").inner_text()
    assert "Starts 18 Jan 27" in text and "at nets on Sun 24 Jan" in text
    # Home: only from four weeks before, and never once they're over
    assert page.evaluate("() => netsHome()") == ""
    for day, want in (("2026-12-31", "Nets: Sun 24 Jan"), ("2027-01-24", "Nets: today"), ("2027-01-25", "Nets: Sun 31 Jan"), ("2027-03-22", "")):
        got = page.evaluate("d => { const f = hbToday; hbToday = () => d; try { return netsHome(); } finally { hbToday = f; } }", day)
        assert (want in got) if want else got == "", day
    assert errors == []

"""Hessle numbers, Claims to fame and What to work on: the figures against sums done here in Python, who sees what, and getting about."""
import re
from collections import Counter, defaultdict

import pytest

from conftest import open_site

ACTIVE = "() => document.querySelector('.page.active').id.replace('page-', '')"
OUT = re.compile(r"^(retired )?not out$", re.I)


@pytest.fixture(scope="module")
def data(browser, site_url):
    page, _ = open_site(browser, site_url, width=1280)
    page.evaluate("() => showPage('numbers')")
    page.wait_for_function("() => DETAIL_READY")
    d = page.evaluate("""() => ({ bat: CRICKET_DATA.batting, bowl: CRICKET_DATA.bowling, field: CRICKET_DATA.fielding, keep: CRICKET_DATA.keeping,
        app: CRICKET_DATA.appearances, players: clubPlayers(), numbers: hnNumbers().list, claims: cfAll().by, counts: cfAll().n,
        work: Object.fromEntries(clubPlayers().map(p => [p, woFor(p)])) })""")
    page.context.close()
    return d


def me(page, name):
    page.evaluate("n => { localStorage.setItem('hessle.me', n); ME.name = n; ME.ok = null; }", name)


def test_numbers_are_the_order_of_first_games(data):
    first = {}
    for rows, who in (("bat", "Batter"), ("bowl", "Bowler"), ("field", "Fielder"), ("keep", "Keeper"), ("app", "Player")):
        for r in data[rows]:
            n = r.get(who)
            if n and n != "Unsure":
                first[n] = min(first.get(n, ("9", "9")), (r["Date"], r["Team"]))
    want = sorted(first, key=lambda n: (*first[n], n.split()[-1].lower(), n))
    assert [x["p"] for x in data["numbers"]] == want
    assert [x["n"] for x in data["numbers"]] == list(range(1, len(want) + 1))
    assert sorted(want) == sorted(data["players"])


def test_everyone_has_a_claim_and_the_big_ones_are_right(data):
    assert set(data["claims"]) == set(data["players"]) and all(data["claims"].values())
    assert sum(data["counts"].values()) == len(data["players"])
    runs, wkts, pos5, outs = Counter(), Counter(), Counter(), Counter()
    for r in data["bat"]:
        if r["Batter"] != "Unsure" and r["Dismissal"] != "DNB":
            runs[r["Batter"]] += r["Runs"] or 0
            if r["Pos"] == 5:
                pos5[r["Batter"]] += r["Runs"] or 0
    for r in data["bowl"]:
        if r["Bowler"] != "Unsure":
            wkts[r["Bowler"]] += r["Wickets"] or 0
    for r in data["field"]:
        if r["Dismissal"] == "Run Out" and r["Fielder"] != "Unsure":
            outs[r["Fielder"]] += 1
    for title, c in (("Most runs", runs), ("Most wickets", wkts), ("Most runs at number 5", pos5), ("Most run outs in the field", outs)):
        (who, n), (nxt, m) = c.most_common(2)
        hit = [x for x in data["claims"][who] if x["title"] == title]
        assert hit and hit[0]["kind"] == "first" and hit[0]["show"] == f"{n:,}", (title, who)
        assert hit[0]["sub"] == f"next best: {nxt}, {m:,}"
        assert not [p for p, L in data["claims"].items() if p != who for x in L if x["title"] == title and x["kind"] == "first"], title


def test_only_one_player_is_first_unless_its_a_stand(data):
    firsts = defaultdict(list)
    for p, L in data["claims"].items():
        for x in L:
            if x["kind"] == "first":
                firsts[x["title"]].append(p)
    for t, ps in firsts.items():
        assert len(ps) == (2 if t.startswith("Biggest stand") else 1), (t, ps)


def test_no_claim_is_an_insult(data):
    words = " ".join(x["title"] for L in data["claims"].values() for x in L).lower()
    for bad in ("duck", "times out", "wides", "no-ball", "worst", "lowest", "unknown", "undefined", "nan"):
        assert bad not in words, bad


def test_work_on_figures_match_the_scorecards(data):
    last = max(r["Date"] for r in data["bat"])[:4]
    start = str(int(last) - 4)
    balls = lambda o: int(o) * 6 + round((o - int(o)) * 10)
    bowl = [r for r in data["bowl"] if r["Date"][:4] >= start and r["Overs"] and r["Bowler"] != "Unsure"]
    club = sum(r["No Balls"] or 0 for r in bowl) / sum(balls(r["Overs"]) for r in bowl)
    seen = 0
    for p, w in data["work"].items():
        assert w["from"] == start
        mine = [r for r in bowl if r["Bowler"] == p]
        for x in w["bad"]:
            assert x["z"] >= 1.5
            if x["title"] == "No-balls":
                seen += 1
                n, b = sum(r["No Balls"] or 0 for r in mine), sum(balls(r["Overs"]) for r in mine)
                assert x["line"] == f"{n} in {b // 6} overs. A typical Hessle bowler would have {int(b * club + .5)}."
            if x["title"] == "Batting first":
                seen += 1
                r1 = [r for r in data["bat"] if r["Batter"] == p and r["Date"][:4] >= start and r["Innings"] == 1 and r["Dismissal"] != "DNB"]
                avg = sum(r["Runs"] for r in r1) / sum(not OUT.match(r["Dismissal"]) for r in r1)
                assert f"average {avg:.1f} batting first" in x["line"]
        if not w["ok"]:
            assert not w["bad"] and not w["good"]
    assert seen >= 4


def test_what_to_work_on_is_only_on_your_own_profile(browser, site_url, data):
    who = next(p for p, w in data["work"].items() if w["bad"])
    page, errors = open_site(browser, site_url, width=390)
    page.evaluate("p => sdOpenProfile(p)", who)
    page.wait_for_selector("#profile-content .pf2-no")
    assert page.locator("#profile-content .wo-mini").count() == 0
    page.locator("#profile-content .me-btn").click()
    page.wait_for_selector("#profile-content .wo-mini")
    page.locator("#profile-content .wo-mini + .w-more").click()
    page.wait_for_function("() => document.querySelector('#page-coaching.active #wo .wo-try')")
    assert who in page.locator("#wo").inner_text() and data["work"][who]["bad"][0]["line"] in page.locator("#wo").inner_text()
    other = next(p for p in data["work"] if p != who and data["work"][p]["bad"])
    page.evaluate("p => sdOpenProfile(p)", other)
    page.wait_for_function("p => document.querySelector('#profile-content h2').textContent === p", arg=other)
    assert page.locator("#profile-content .wo-mini").count() == 0
    assert errors == []


def test_nobody_picked_and_too_few_games(browser, site_url, data):
    page, errors = open_site(browser, site_url, width=390)
    page.evaluate("() => showPage('workon')")
    page.locator("#wo button", has_text="Pick your name").click()
    few = next(p for p, w in data["work"].items() if not w["ok"])
    page.fill("#meQ", few)
    page.locator(f'.me-list [data-n="{few}"]').click()
    page.wait_for_function("() => /Not enough to go on yet/.test(document.getElementById('wo').textContent)")
    assert errors == []


def test_cards_links_and_back(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    page.evaluate("() => sdOpenProfile('Joel Connell')")
    page.locator("#profile-content .cf-in").click()
    page.wait_for_selector("#cf .cf-card")
    assert "who=Joel+Connell" in page.url and "Most wickets" in page.locator("#cf .cf-card").inner_text()
    link = page.url
    page.wait_for_timeout(700)
    page.locator("#cf .w-more", has_text="See everyone").click()
    page.wait_for_selector("#cf-list .cf-r")
    assert "who=" not in page.url
    page.wait_for_timeout(700)
    page.go_back()
    page.wait_for_selector("#cf .cf-card")
    page.evaluate("() => showPage('numbers')")
    assert "who=" not in page.url
    page.evaluate("() => showPage('claims')")   # from a menu it's the list again
    page.wait_for_selector("#cf-list .cf-r")
    page.goto(link)
    page.wait_for_selector("#cf .cf-card", timeout=30000)
    assert "Joel Connell" in page.locator("#cf .cf-card h2").inner_text()
    assert errors == []


def test_find_a_name_or_number_and_share_picture(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    page.evaluate("() => showPage('numbers')")
    page.fill("#hnQ", "15")
    assert page.locator("#hn-list .hn-r").count() == 1
    page.fill("#hnQ", "connell")
    assert "Joel Connell" in page.locator("#hn-list").inner_text()
    page.fill("#hnQ", "zzzz")
    assert "No player or number" in page.locator("#hn-list").inner_text()
    page.fill("#hnQ", "")
    page.locator("#hn-list [data-all='1']").click()
    assert page.locator("#hn-list .hn-r").count() == page.evaluate("() => clubPlayers().length")
    for p in ("Joel Connell", "Craig Elder"):   # with a photo, and without
        page.evaluate("p => cfShare(p)", p)
        page.wait_for_selector("#shareModal.on")
        assert page.evaluate("() => document.getElementById('shImg').src.length") > 50000
        page.evaluate("() => document.getElementById('shareModal').classList.remove('on')")
    assert errors == []


@pytest.mark.parametrize("width", [320, 390, 1280])
def test_pages_fit_and_open_clean(browser, site_url, width):
    page, errors = open_site(browser, site_url, width=width)
    me(page, "Matthew Stevenson")
    for p in ("numbers", "claims", "coaching"):
        page.evaluate("p => showPage(p)", p)
        page.wait_for_timeout(400)
        assert page.evaluate(ACTIVE) == p
        assert page.evaluate("() => document.documentElement.scrollWidth <= innerWidth + 1"), p
        cut = page.evaluate("() => [...document.querySelectorAll('.page.active *')].filter(e => e.children.length === 0 && !e.classList.contains('sr-only') && e.scrollWidth > e.clientWidth + 2 && e.clientWidth && getComputedStyle(e).display !== 'inline' && getComputedStyle(e).overflow === 'hidden').map(e => e.textContent.slice(0, 40))")
        assert cut == [], (p, cut)
    page.evaluate("() => cfOpen('Matthew Stevenson')")
    assert page.evaluate("() => document.documentElement.scrollWidth <= innerWidth + 1")
    assert errors == []

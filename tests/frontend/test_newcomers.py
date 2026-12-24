"""The loading screen's club records, the guided start in Fantasy and the introduction in Cards."""
import json

import pytest
from conftest import open_site

EMPTY = {"status": 200, "content_type": "application/json", "headers": {"access-control-allow-origin": "*", "access-control-allow-headers": "*"}, "body": "[]"}


def _open(browser, site_url, page, width=390):
    ctx = browser.new_context(viewport={"width": width, "height": 844}); p = ctx.new_page(); errors = []
    p.on("pageerror", lambda e: errors.append(str(e))); p.route("**/*supabase.co/**", lambda r: r.fulfill(**EMPTY))
    p.goto(site_url.rsplit("/index.html", 1)[0].rstrip("/") + "/" + page)
    return p, errors


# ── loading screen
def test_records_are_right_and_no_two_people_share_one(browser, site_url):
    page, errors = open_site(browser, site_url)
    got = page.evaluate("() => clubRecords()")
    top = page.evaluate("() => Math.max(...CRICKET_DATA.batting.map(r => r.Runs || 0))")
    assert len(got) >= 6 and all(len(x) == 3 and all(x) for x in got)
    high = [x for x in got if "highest score" in x[2]]
    assert high and high[0][0] == str(top)
    page.evaluate("""() => { const r = CRICKET_DATA.batting.reduce((a, b) => (b.Runs || 0) > (a.Runs || 0) ? b : a); CRICKET_DATA.batting.push(Object.assign({}, r, {Batter: 'Someone Else'})); }""")
    assert not [x for x in page.evaluate("() => clubRecords()") if "highest score" in x[2]]
    assert not errors


@pytest.mark.parametrize("pagefile", ["index.html", "cards.html", "fantasy.html"])
@pytest.mark.parametrize("width", [320, 390, 1280])
def test_each_visit_shows_another_record_and_it_fits(browser, site_url, pagefile, width):
    p, errors = _open(browser, site_url, "privacy.html", width)
    recs = {"games": "816", "next": 0, "list": [["201", "A Batter v Somebody Else Second", "Line"], ["8-22", "B", "Line"], ["3,808", "C", "Line"], ["10,808", "<b>D</b>", "Line"]]}
    p.evaluate("r => localStorage.setItem('hessle.records', r)", json.dumps(recs))
    p.route("**/data.json*", lambda r: None); p.route("**/*supabase.co/**", lambda r: None)   # never answers: the screen stays up
    seen = []
    for _ in range(4):
        p.goto(site_url.rsplit("/index.html", 1)[0].rstrip("/") + "/" + pagefile, wait_until="commit"); p.wait_for_function("() => document.getElementById('ldP')")
        p.wait_for_function("() => document.fonts.check(\"800 100px 'Barlow Condensed'\")")
        seen.append(p.inner_text("#ldN"))
        right = p.evaluate("() => { const g = document.createRange(); g.selectNodeContents(document.getElementById('ldN')); return g.getBoundingClientRect().right; }")
        assert right <= width - 8, (seen[-1], right)
    assert seen == [x[0] for x in recs["list"]] and p.inner_text("#ldT") == "<b>D</b>"
    assert not errors


def test_the_first_visit_names_nobody(browser, site_url):
    p, _ = _open(browser, site_url, "privacy.html"); p.route("**/data.json*", lambda r: None)
    p.goto(site_url, wait_until="commit"); p.wait_for_function("() => document.getElementById('ldP')")
    assert p.inner_text("#ldN") == "2006" and "Loading every game" in p.inner_text(".ld")


# ── Fantasy
def test_a_filled_team_always_obeys_the_rules(browser, site_url):
    p, errors = _open(browser, site_url, "fantasy-demo.html"); p.wait_for_selector(".start")
    p.get_by_role("button", name="Fill a team for me").click()
    assert "Here’s a side to start with" in p.inner_text("#view") and p.locator("#savebar button.btn-red").is_enabled()
    bad, kinds = p.evaluate("() => { const o = [], s = new Set(); for (let i = 0; i < 80; i++) { fillTeam(true); o.push(...checkTeam(S.draft)); s.add(squad().slice().sort().join()); } return [o, s.size]; }")
    assert bad == [] and kinds > 5
    assert not errors


def test_filling_keeps_who_you_picked(browser, site_url):
    p, errors = _open(browser, site_url, "fantasy-demo.html"); p.wait_for_selector(".start")
    mine = p.evaluate("() => { const m = S.players.slice().sort((a, b) => b.price - a.price).slice(0, 3).map(x => x.name); m.forEach(toggle); go('home'); return m; }")
    p.get_by_role("button", name="Fill the rest for me").click()
    assert p.evaluate("m => m.every(n => squad().includes(n)) && !checkTeam(S.draft).length", mine)
    assert not errors


def test_the_steps_tick_off_and_go_away(browser, site_url):
    p, errors = _open(browser, site_url, "fantasy-demo.html"); p.wait_for_selector(".start")
    assert "0 of 2 done" in p.inner_text(".start")
    p.evaluate("() => { fillTeam(); go('home'); }"); p.wait_for_function("() => /1 of 2 done/.test((document.querySelector('.start') || {}).innerText || '')")
    p.evaluate("async () => { await saveTeam(); go('home'); }"); p.wait_for_selector(".home-grid")
    assert p.locator(".start").count() == 0 and not errors


def test_someone_new_is_shown_create_account_first(browser, site_url):
    p, _ = _open(browser, site_url, "fantasy.html"); p.wait_for_selector(".login")
    assert p.inner_text(".login-card h2") == "Join the game"
    p.get_by_role("tab", name="Sign in").click(); assert p.inner_text(".login-card h2") == "Welcome back"
    p.evaluate("() => localStorage.setItem('hessle.fantasySeen', '1')"); p.reload(); p.wait_for_selector(".login")
    assert p.inner_text(".login-card h2") == "Welcome back"


# ── Cards
@pytest.mark.parametrize("width", [320, 390])
def test_cards_introduces_itself_then_asks(browser, site_url, width):
    p, errors = _open(browser, site_url, "cards.html", width); p.wait_for_selector(".intro")
    assert p.locator(".in-cards .card").count() == 3 and p.locator("#ld").count() == 0
    assert p.evaluate("() => document.documentElement.scrollWidth <= innerWidth") and p.locator("#aEmail").count() == 0
    p.get_by_role("button", name="Create a free account").click()
    assert p.get_attribute("#aPass", "autocomplete") == "new-password"
    p.get_by_role("button", name="I already have an account").click()
    assert p.get_attribute("#aPass", "autocomplete") == "current-password" and "Reset it" in p.inner_text(".welcome")
    assert not errors


@pytest.mark.parametrize("pagefile", ["fantasy.html", "fantasy-demo.html"])
def test_fantasy_takes_its_loading_screen_away_even_when_it_cannot_load(browser, site_url, pagefile):
    p, _ = _open(browser, site_url, pagefile)       # nothing outside the site answers here, so the real page can't open the game
    p.wait_for_function("() => !document.getElementById('ld')", timeout=30000)
    assert p.inner_text("#app").strip() and "Loading" not in p.inner_text("#app")

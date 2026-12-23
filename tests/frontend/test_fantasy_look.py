"""Fantasy in the site's newer look: Home opens with the headline, Team is the pitch with player photos."""
import re

import pytest
from conftest import DOCS, open_site

PICK = """async (save) => {
  const P = S.players.slice().sort((a, b) => a.price - b.price || a.name.localeCompare(b.name)), t = [];
  for (const k of POS_ORDER) t.push(...P.filter(x => x.position === k).slice(0, RULES.squad[k]));
  const bench = P.filter(x => !t.includes(x) && x.position === 'BAT').slice(0, 3);
  S.draft = { players: t.map(x => x.name), bench: bench.map(x => x.name), captain: t[1].name, vice: t[2].name, wildcard: false, chip: null };
  if (save) await saveTeam();
  return S.draft;
}"""


def _demo(browser, site_url, width=390, pick=True, saturdays=0):
    page, errors = open_site(browser, site_url, width=width, height=844)
    page.goto(f"{site_url}/fantasy-demo.html")
    page.wait_for_function("() => typeof S !== 'undefined' && S.manager && document.querySelector('#view') && S.photos", timeout=30000)
    page.wait_for_timeout(300)
    draft = page.evaluate(PICK, True) if pick else None
    for _ in range(saturdays):
        page.evaluate("() => demoNext()")
    return page, errors, draft


def _go(page, view):
    page.evaluate("v => go(v)", view)
    page.wait_for_function("() => !/Loading…/.test(document.getElementById('view').innerText)", timeout=10000)
    page.wait_for_timeout(150)


def test_home_says_where_you_stand(browser, site_url):
    page, errors, draft = _demo(browser, site_url, saturdays=1)
    _go(page, "home")
    hero = page.locator("#view .fh")
    text = hero.inner_text()
    assert re.search(r"Team set", hero.locator("h2").inner_text())
    assert draft["captain"] + " is captain" in text and "in the bank" in text
    rows = page.evaluate("async () => { const r = await API.standings(), me = r.find(x => x.user_id === S.session.id); const i = r.indexOf(me); return [me.total, me.position, r.length, i ? r[i - 1].total - me.total : null]; }")
    assert str(rows[0]) in text and f"of {rows[2]} teams" in text
    if rows[3]:
        assert f"{rows[3]:,}" in text
    page.get_by_role("button", name="Change team").click()
    assert page.evaluate("() => S.view") == "team"
    assert not errors


def test_home_asks_for_a_team_when_there_is_none(browser, site_url):
    page, errors, _ = _demo(browser, site_url, pick=False)
    _go(page, "home")
    assert "Pick your 14 players" in page.locator("#view .fh h2").inner_text()
    page.get_by_role("button", name="Pick your players").click()
    assert page.evaluate("() => S.view") == "transfers"
    assert not errors


def test_unsaved_changes_are_not_called_set(browser, site_url):
    page, errors, draft = _demo(browser, site_url)
    page.evaluate("([p]) => { go('team'); setCap(p, 'captain'); go('home'); }", [draft["players"][5]])
    page.wait_for_timeout(500)
    assert "saved" in page.locator("#view .fh h2").inner_text()
    page.evaluate("() => { resetDraft(); go('home'); }"); page.wait_for_timeout(500)
    assert "Team set" in page.locator("#view .fh h2").inner_text()


def test_tap_a_player_to_make_him_captain(browser, site_url):
    page, errors, draft = _demo(browser, site_url)
    _go(page, "team")
    assert page.locator("#view .ptk").count() == 14
    assert page.locator("#savebar").count() == 0, "nothing to save yet"
    man = draft["players"][6]
    page.locator("#view .ptk", has_text=man.split(" ")[-1]).first.click()
    sheet = page.locator("#view .psheet")
    assert man in sheet.inner_text()
    sheet.get_by_role("button", name="Captain", exact=True).click()
    assert page.evaluate("() => S.draft.captain") == man
    assert sheet.get_by_role("button", name="Captain", exact=True).get_attribute("aria-pressed") == "true"
    page.locator("#savebar").get_by_role("button", name="Save").click()
    page.wait_for_function("() => !S.saving"); page.wait_for_timeout(200)
    assert page.evaluate("() => S.entries.find(e => e.gw === nextGw().gw).captain") == man
    assert page.locator("#savebar").count() == 0
    assert not errors


def test_swap_and_transfer_out(browser, site_url):
    page, errors, draft = _demo(browser, site_url)
    _go(page, "team")
    bat, sub = draft["players"][3], draft["bench"][0]        # both batters
    page.evaluate("n => pickPlayer(n)", bat)
    page.locator("#view .psheet").get_by_role("button", name=re.compile("^Swap for")).click()
    d = page.evaluate("() => S.draft")
    assert sub in d["players"] and bat in d["bench"]
    # a sub picks who he replaces: only players in his position can be tapped
    page.evaluate("n => pickPlayer(n)", bat)
    page.locator("#view .psheet").get_by_role("button", name="Bring into your 11").click()
    assert page.locator("#view .ptk.swaptarget").count() == 4
    page.locator("#view .ptk.swaptarget").first.click()
    assert bat in page.evaluate("() => S.draft.players")
    page.evaluate("n => pickPlayer(n)", bat)
    page.locator("#view .psheet").get_by_role("button", name="Transfer out").click()
    assert page.evaluate("() => [S.view, S.filter, squad().length]") == ["transfers", "BAT", 13]
    page.locator("#savebar").get_by_role("button", name="Undo").click()
    assert page.evaluate("() => squad().length") == 14
    assert not errors


def test_transfers_list(browser, site_url):
    page, errors, draft = _demo(browser, site_url, saturdays=1)
    _go(page, "transfers")
    rows = page.locator("#mlist .trow")
    assert rows.count() == page.evaluate("() => S.players.length")
    pts = [int(x.replace(",", "")) for x in rows.locator(".trow-v").all_inner_texts()]
    assert pts == sorted(pts, reverse=True), "most points first"
    page.locator("#view select[aria-label='Sort players']").select_option("price")
    got = page.evaluate("() => [...document.querySelectorAll('#mlist .trow')].slice(0, 5).map(r => S.byName[r.dataset.n].price)")
    assert got == sorted(got, reverse=True)
    page.locator("#view input[type=search]").fill("callis")
    page.wait_for_timeout(200)
    assert all("Callis" in t for t in rows.all_inner_texts()) and rows.count() >= 1
    assert page.evaluate("() => document.activeElement.type") == "search", "typing keeps the search box"
    assert not errors


@pytest.mark.parametrize("width", [360, 1280])
def test_every_screen_fits(browser, site_url, width):
    page, errors, _ = _demo(browser, site_url, width=width, saturdays=2)
    for v in ("home", "team", "transfers", "points", "league", "awards", "rules"):
        _go(page, v)
        assert page.evaluate("() => document.documentElement.scrollWidth") <= width, v
        if width == 360:
            small = page.evaluate("""() => [...document.querySelectorAll('#view button, #tabbar button')].filter(b => b.offsetParent && !b.matches('.linkish,.pname'))
                .map(b => [b.innerText.slice(0, 30) || b.getAttribute('aria-label'), b.getBoundingClientRect().height]).filter(x => x[1] < 40)""")
            assert not small, (v, small)
    assert not errors


def test_phone_bar_follows_the_page(browser, site_url):
    page, errors, _ = _demo(browser, site_url)
    names = page.locator("#tabbar button").all_inner_texts()
    assert [n.strip() for n in names] == ["Home", "Team", "Transfers", "Points", "League"]
    page.locator("#tabbar button", has_text="Points").click()
    page.wait_for_timeout(700)
    lens, btn = page.locator("#tabbar .tb-lens").bounding_box(), page.locator("#tabbar button.active").bounding_box()
    assert abs((lens["x"] + lens["width"] / 2) - (btn["x"] + btn["width"] / 2)) < 4
    _go(page, "rules")
    assert page.locator("#tabbar .tb-lens.off").count() == 1, "How to play isn't on the bar"
    assert not errors


def test_the_demo_is_the_real_page():
    """The demo is a copy of the real page: only its description, its links and the database settings differ."""
    a, b = ((DOCS / f).read_text(encoding="utf-8").splitlines() for f in ("fantasy.html", "fantasy-demo.html"))
    assert len(a) == len(b)
    diff = [x for x, y in zip(a, b) if x != y]
    assert all(re.search(r"<meta |supabase|fantasy-demo\.html", x) for x in diff), diff


@pytest.mark.parametrize("width", [320, 350, 360, 375, 390, 412, 430, 480, 700])
def test_the_number_boxes_hold_their_numbers_on_every_phone(browser, site_url, width):
    page, _, _ = _demo(browser, site_url, width=width, pick=False)
    _go(page, "transfers")
    spill = page.evaluate("""() => [...document.querySelectorAll('.kps .kp')].filter(k => k.getBoundingClientRect().width).map(k => { const r = document.createRange(); r.selectNodeContents(k); return r.getBoundingClientRect().right - k.getBoundingClientRect().right; })""")
    assert spill and max(spill) <= -4, spill   # clear of the box's edge

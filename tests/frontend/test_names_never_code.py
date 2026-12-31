"""Every player's and club's name ends in something that would become part of the page if any page showed it unguarded. Then every
page is opened, with its tabs, a profile, scorecards, an opponent, the league and search. Names come from Play-Cricket, where any
club's scorer can type them. (The pipeline cleans them as well: tests/test_no_markup.py.)"""
import json

import pytest

from conftest import data_file, open_site

BITE = "\" data-pwn=\"1\" x=\"' data-pwn='1"


def poison(rel, obj):
    """The same names, bitten, wherever they are: as a value, or as the key of something."""
    def walk(v, key=None):
        if isinstance(v, str):
            return v + BITE if v in NAMES else v
        if isinstance(v, list):
            return [walk(x) for x in v]
        if isinstance(v, dict):
            return {(k + BITE if k in NAMES else k): walk(x, k) for k, x in v.items()}
        return v
    return walk(obj)


NAMES = set()


@pytest.fixture(scope="module", autouse=True)
def names(browser, site_url):
    page, _ = open_site(browser, site_url)
    page.evaluate("() => _loadDetailData()"); page.wait_for_function("() => DETAIL_READY")
    NAMES.update(page.evaluate("""() => { const s = new Set(), d = CRICKET_DATA;
      d.batting.forEach(r => s.add(r.Batter)); d.bowling.forEach(r => s.add(r.Bowler)); d.fielding.forEach(r => s.add(r.Fielder)); d.keeping.forEach(r => s.add(r.Keeper));
      d.matches.forEach(r => s.add(r.Opponent)); d.opp_batting.forEach(r => s.add(r.Batter)); d.opp_bowling.forEach(r => s.add(r.Bowler));
      ['', 'Unsure', 'Hessle', undefined, null].forEach(x => s.delete(x)); return [...s]; }"""))
    for f in data_file("league").glob("*.json"):
        def look(v):
            if isinstance(v, dict):
                for k, x in v.items():
                    NAMES.update([x] if k in ("n", "name", "t", "team", "club", "h", "a") and isinstance(x, str) and len(x) > 6 and " " in x and "Hessle" not in x else [])
                    look(x)
            elif isinstance(v, list):
                for x in v:
                    look(x)
        look(json.loads(f.read_text(encoding="utf-8")))


def test_no_page_lets_a_name_out(browser, site_url):
    page, errors = open_site(browser, site_url, data=poison)
    assert page.evaluate("() => CRICKET_DATA.batting.some(r => r.Batter.includes('data-pwn'))")
    page.evaluate("() => _loadDetailData()"); page.wait_for_function("() => DETAIL_READY")
    found = {}

    def look(where):
        page.wait_for_timeout(250)
        for x in page.evaluate("() => { const o = [...document.querySelectorAll('[data-pwn]')].map(e => e.tagName + '.' + e.className + ' < ' + (e.parentElement.id || e.parentElement.className) + ' | ' + e.outerHTML.slice(0, 120)); document.querySelectorAll('[data-pwn]').forEach(e => e.removeAttribute('data-pwn')); return o; }"):
            found.setdefault(x.split("|")[0], (where, x))
    pages = page.evaluate("() => [...document.querySelectorAll('.page')].map(e => e.id.replace('page-', ''))")
    for p in pages:
        page.evaluate("p => showPage(p)", p)
        look(p)
        n = page.evaluate("() => [...document.querySelectorAll('.page.active [role=tab], .page.active .tab, .page.active .tabs button')].length")
        for i in range(min(n, 14)):
            page.evaluate("i => { const t = [...document.querySelectorAll('.page.active [role=tab], .page.active .tab, .page.active .tabs button')][i]; if (t) t.click(); }", i)
            look(f"{p} tab {i}")
    who = page.evaluate("() => CRICKET_DATA.batting.find(r => r.Batter.startsWith('Jordan Callis')).Batter")
    page.evaluate("n => sdOpenProfile(n)", who)
    look("profile")
    for i in range(6):
        page.evaluate("i => { const t = [...document.querySelectorAll('.page.active [role=tab]')][i]; if (t) t.click(); }", i)
        look(f"profile tab {i}")
    for k in page.evaluate("() => CRICKET_DATA.matches.slice().sort((a, b) => b.Date < a.Date ? -1 : 1).slice(0, 4).map(m => [m.Date, m.Team, m.Opponent])"):
        page.evaluate("k => openMatchCentre(...k)", k)
        assert page.evaluate("() => !!document.querySelector('.page.active .mc2-tabs')")
        look("match " + k[0])
        for i in range(6):
            page.evaluate("i => { const t = [...document.querySelectorAll('.page.active .mc2-tabs [role=tab]')][i]; if (t) t.click(); }", i)
            look(f"match tab {i}")
    page.evaluate("() => showPage('overview')")
    for q in ("most runs", "callis and connell runs by season", "callis v welton", "last time someone took five wickets against us", "callis", "who have we beaten most", "highest partnership", "callis last 5 innings"):
        page.evaluate("q => { document.getElementById('hbQ').value = q; hbAnswer(); }", q)
        look("search: " + q)
    assert not found, "\n".join(f"{w}: {x}" for w, x in found.values())

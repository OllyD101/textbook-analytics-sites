"""The What's new feed, the run and wicket races and This is me on the home page."""
import json
from conftest import open_site


def _latest(page):
    return page.evaluate("_latestMatchDate()")


def test_gameweek_rule(browser, site_url):
    page, errors = open_site(browser, site_url)
    assert page.evaluate("wnGameweek('2026-06-13')") == "2026-06-13"   # Saturday
    assert page.evaluate("wnGameweek('2026-06-14')") == "2026-06-13"   # Sunday
    assert page.evaluate("wnGameweek('2026-06-15')") == "2026-06-13"   # Monday
    assert page.evaluate("wnGwEnd('2026-06-13')") == "2026-06-15"
    assert page.evaluate("wnSinceYear()") == "2011"
    assert not errors


def test_races_match_batting_totals(browser, site_url):
    page, errors = open_site(browser, site_url)
    last = _latest(page); season = last[:4]
    r = page.evaluate(f"wnRaces('{season}', '{last}')")
    top = r["runs"][0]
    total = page.evaluate("([n, s]) => CRICKET_DATA.batting.filter(function(x) { return x.Batter === n && x.Date.slice(0, 4) === s"
                          " && typeof x.Runs === 'number'; }).reduce(function(a, x) { return a + x.Runs; }, 0)", [top["name"], season])
    assert top["value"] == total and top["pos"] == 1
    assert r["runs"] == sorted(r["runs"], key=lambda x: (-x["value"], x["name"]))
    assert not errors


def test_record_items_reflect_top_ten(browser, site_url):
    page, errors = open_site(browser, site_url)
    best = page.evaluate("""CRICKET_DATA.batting.filter(function(r) { return typeof r.Runs === 'number' && !NOT_PLAYERS.has(r.Batter); })
        .sort(function(a, b) { return b.Runs - a.Runs || (a.Date < b.Date ? -1 : 1); })[0]""")
    items = page.evaluate(f"wnRecordItems(wnGameweek('{best['Date']}'))")
    hit = [i for i in items if best["Batter"] in i["players"] and i["text"].startswith("Best since 2011: ")]
    assert hit, items
    assert all("record" not in i["text"].lower() and " ever" not in i["text"].lower() for i in items)
    assert not errors

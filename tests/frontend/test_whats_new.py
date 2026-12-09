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


def _feed(page, today, seen=None, me=None):
    return page.evaluate("([t, s, m]) => wnFeed({today: t, seen: s, me: m, fantasy: null})", [today, seen, me])


def test_feed_in_season_shape(browser, site_url):
    page, errors = open_site(browser, site_url)
    last = _latest(page)
    f = _feed(page, last)
    assert not f["offSeason"] and f["heading"] == "What's new"
    w0 = f["weeks"][0]
    assert w0["gw"] == page.evaluate(f"wnGameweek('{last}')")
    games = [i for i in w0["items"] if i["type"] == "game"]
    n_matches = page.evaluate(f"CRICKET_DATA.matches.filter(function(m) {{ return wnGameweek(m.Date) === '{w0['gw']}'; }}).length")
    assert len(games) == n_matches                                  # never cut by the cap
    assert len([i for i in w0["items"] if i["type"] != "game"]) <= 8
    assert all(len([i for i in w["items"] if i["type"] != "game"]) <= 4 for w in f["weeks"][1:])
    assert not any(i["isNew"] for w in f["weeks"] for i in w["items"])   # seen=None
    assert all(i["text"] and i["link"] for w in f["weeks"] for i in w["items"])
    assert not errors


def test_new_marks_follow_match_date(browser, site_url):
    import datetime as dt
    page, errors = open_site(browser, site_url)
    last = _latest(page)
    seen = (dt.date.fromisoformat(last) - dt.timedelta(days=1)).isoformat()
    w0 = _feed(page, last, seen=seen)["weeks"][0]["items"]
    assert any(i["isNew"] for i in w0)
    assert all(i["isNew"] == (i["src"] > seen) for i in w0)
    assert not errors


def test_me_first(browser, site_url):
    page, errors = open_site(browser, site_url)
    last = _latest(page)
    plain = _feed(page, last)
    someone = next(i["players"][0] for w in plain["weeks"] for i in w["items"] if i["players"] and i["type"] != "game")
    f = _feed(page, last, me=someone)
    assert any(i["isMe"] for w in f["weeks"] for i in w["items"])
    for w in f["weeks"]:
        flags = [i["isMe"] for i in w["items"] if i["type"] != "game"]
        assert flags == sorted(flags, reverse=True)
    assert not errors


def test_off_season(browser, site_url):
    page, errors = open_site(browser, site_url)          # frozen 2026-12-09
    f = _feed(page, "2026-12-09", seen="2000-01-01")
    assert f["offSeason"] and f["heading"] == f"How the {f['season']} season finished"
    assert len(f["weeks"]) == 1 and [i["type"] for i in f["weeks"][0]["items"]][:3] == ["season"] * 3
    assert not any(i["isNew"] for i in f["weeks"][0]["items"])
    assert not errors

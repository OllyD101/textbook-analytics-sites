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


def _in_season(browser, site_url, **kw):
    """Opens the site 2 days after the latest match, so the feed is in-season. Returns ((page, errors), latest)."""
    import datetime as dt
    p0, _ = open_site(browser, site_url); last = _latest(p0); p0.context.close()
    return open_site(browser, site_url, now=(dt.date.fromisoformat(last) + dt.timedelta(days=2)).isoformat() + "T12:00:00", **kw), last


def test_feed_renders_on_home(browser, site_url):
    (page, errors), last = _in_season(browser, site_url, width=375, height=812)
    page.wait_for_selector("#hb-wn .wn-item")
    assert page.locator("#hb-wn h2.wn-h").inner_text() == "What's new"
    assert page.locator(".wn-meprompt").count() == 1
    assert page.evaluate("localStorage.getItem('hessle.feedSeen')") == last
    assert page.locator(".wn-week").count() >= 2 and page.locator("button.wn-more").count() == 1
    page.locator("button.wn-more").click()
    assert page.locator(".wn-week[hidden]").count() == 0
    assert not errors


def test_new_chip_on_home(browser, site_url):
    import datetime as dt
    p0, _ = open_site(browser, site_url); last = _latest(p0); p0.context.close()
    seen = (dt.date.fromisoformat(last) - dt.timedelta(days=1)).isoformat()
    (page, errors), _ = _in_season(browser, site_url, storage={"hessle.feedSeen": seen})
    page.wait_for_selector("#hb-wn .wn-item")
    assert page.locator(".wn-item .wn-new").count() >= 1
    assert page.locator(".wn-item .wn-new").first.inner_text() == "New"
    assert not errors


def test_feed_without_fantasy_file(browser, site_url):
    (page, errors), _ = _in_season(browser, site_url)            # fantasy_gw=None -> 404
    page.wait_for_selector("#hb-wn .wn-item")
    assert page.locator(".wn-item[data-type=fantasy]").count() == 0
    assert not errors


def test_fantasy_items_from_file(browser, site_url):
    p0, _ = open_site(browser, site_url); last = _latest(p0); gw = p0.evaluate(f"wnGameweek('{last}')"); p0.context.close()
    (page, errors), _ = _in_season(browser, site_url, fantasy_gw={"season": int(last[:4]), "gameweeks": {gw: {"Test Player": 99}}})
    page.wait_for_selector(".wn-item[data-type=fantasy]")
    assert "Top fantasy scorer this week: Test Player, 99 points" in page.locator(".wn-item[data-type=fantasy]").first.inner_text()
    assert not errors


def test_partnership_items_arrive_after_detail(browser, site_url):
    (page, errors), _ = _in_season(browser, site_url)
    page.wait_for_selector("#hb-wn .wn-item")
    assert page.evaluate("DETAIL_READY") is False
    page.fill("#hbQ", "runs")
    page.clock.run_for(7000)                                     # detail loads at 6s
    page.wait_for_function("DETAIL_READY === true")
    page.wait_for_function("document.getElementById('hb-wn').dataset.detail === '1'")
    assert page.input_value("#hbQ") == "runs"                    # hub not re-rendered
    assert not errors


def test_no_storage(browser, site_url):
    (page, errors), _ = _in_season(browser, site_url, storage="blocked")
    page.wait_for_selector("#hb-wn .wn-item")
    assert page.locator(".wn-new").count() == 0
    assert not errors


def test_races_and_arrows(browser, site_url):
    p0, _ = open_site(browser, site_url); last = _latest(p0)
    r = p0.evaluate(f"wnRaces('{last[:4]}', '{last}')"); p0.context.close()
    names = [x["name"] for x in r["runs"][:5]]
    seen = {"runs": [names[1], names[0]] + names[2:], "wkts": []}
    (page, errors), _ = _in_season(browser, site_url, width=375, height=812, storage={"hessle.raceSeen": json.dumps(seen)})
    page.wait_for_selector(".wn-race[data-k=runs] li.wn-rr")
    assert page.locator(".wn-race[data-k=runs] li.wn-rr").count() == min(5, len(r["runs"]))
    assert page.locator(".wn-race[data-k=runs] li.wn-rr[data-name=\"%s\"] .wn-mv" % names[0]).inner_text() == "▲1"
    assert page.locator(".wn-race[data-k=runs] li.wn-rr[data-name=\"%s\"] .wn-mv" % names[2]).inner_text() == ""
    assert not errors


def test_reduced_motion_no_transform(browser, site_url):
    p0, _ = open_site(browser, site_url); last = _latest(p0)
    names = [x["name"] for x in p0.evaluate(f"wnRaces('{last[:4]}', '{last}')")["runs"][:5]]; p0.context.close()
    seen = {"runs": list(reversed(names)), "wkts": []}
    (page, errors), _ = _in_season(browser, site_url, reduced_motion=True, storage={"hessle.raceSeen": json.dumps(seen)})
    page.wait_for_selector(".wn-race[data-k=runs] li.wn-rr")
    page.locator(".wn-race[data-k=runs]").scroll_into_view_if_needed()
    page.wait_for_function("(JSON.parse(localStorage.getItem('hessle.raceSeen')) || {}).runs[0] === %s" % json.dumps(names[0]))
    tf = page.eval_on_selector_all(".wn-race[data-k=runs] li.wn-rr", "els => els.map(e => e.style.transform)")
    assert all(t in ("", "none") for t in tf)
    assert json.loads(page.evaluate("localStorage.getItem('hessle.raceSeen')"))["runs"] == names
    assert not errors


def test_slide_plays_when_order_changed(browser, site_url):
    p0, _ = open_site(browser, site_url); last = _latest(p0)
    names = [x["name"] for x in p0.evaluate(f"wnRaces('{last[:4]}', '{last}')")["runs"][:5]]; p0.context.close()
    seen = {"runs": list(reversed(names)), "wkts": []}
    (page, errors), _ = _in_season(browser, site_url, storage={"hessle.raceSeen": json.dumps(seen)})
    page.wait_for_selector(".wn-race[data-k=runs] li.wn-rr")
    page.evaluate("window.__moved = []; document.querySelectorAll('.wn-race[data-k=runs] li.wn-rr').forEach(function(li) {"
                  " new MutationObserver(function(recs) { recs.forEach(function(r) { if (/translateY/.test(r.oldValue || '')) window.__moved.push(li.dataset.name); }); })"
                  ".observe(li, { attributes: true, attributeFilter: ['style'], attributeOldValue: true }); });")
    page.locator(".wn-race[data-k=runs]").scroll_into_view_if_needed()
    page.wait_for_function("JSON.parse(localStorage.getItem('hessle.raceSeen')).runs[0] === %s" % json.dumps(names[0]))
    page.wait_for_function("window.__moved.length > 0")
    assert not errors


def test_this_is_me(browser, site_url):
    (page, errors), _ = _in_season(browser, site_url, width=375, height=812)
    page.wait_for_selector(".wn-race[data-k=runs] li.wn-rr")
    who = page.locator(".wn-race[data-k=runs] li.wn-rr").first.get_attribute("data-name")
    page.evaluate("(n) => goToPlayer(n)", who)
    page.wait_for_selector("button.pf2-me")
    assert page.locator("button.pf2-me").inner_text() == "This is me"
    page.locator("button.pf2-me").click()
    assert page.evaluate("localStorage.getItem('hessle.me')") == who
    assert page.locator("button.pf2-me").get_attribute("aria-pressed") == "true"
    assert page.locator("button.pf2-me").inner_text() == "Not me"
    page.evaluate("showPage('overview')"); page.wait_for_selector(".wn-race li.wn-rr.wn-me")
    assert page.locator(".wn-meprompt").count() == 0
    assert not errors


def test_me_unknown_player(browser, site_url):
    (page, errors), _ = _in_season(browser, site_url, storage={"hessle.me": "Nobody At All"})
    page.wait_for_selector("#hb-wn .wn-item")
    assert page.locator(".wn-you, .wn-rr.wn-me").count() == 0
    assert not errors


def test_off_season_no_race_repeats(browser, site_url):
    page, errors = open_site(browser, site_url)
    f = _feed(page, "2026-12-09")
    assert not [i for i in f["weeks"][0]["items"] if i["type"] == "race"]   # the season items already say who won
    assert not errors


def test_feed_tap_targets(browser, site_url):
    (page, errors), _ = _in_season(browser, site_url, width=375, height=812)
    page.wait_for_selector(".wn-race li.wn-rr")
    small = page.evaluate("Array.from(document.querySelectorAll('#hb-wn button, #hb-wn a')).filter(function(e) {"
                          " var r = e.getBoundingClientRect(); return r.height && r.height < 44; }).map(function(e) { return e.className || e.textContent; })")
    assert small == []
    assert not errors


def _gw_of_latest(browser, site_url):
    p0, _ = open_site(browser, site_url); last = _latest(p0); gw = p0.evaluate(f"wnGameweek('{last}')")
    names = [x["name"] for x in p0.evaluate(f"wnRaces('{last[:4]}', '{last}')")["runs"][:5]]; p0.context.close()
    return last, gw, names


def test_new_marks_survive_rerenders(browser, site_url):
    import datetime as dt
    last, gw, _ = _gw_of_latest(browser, site_url)
    seen = (dt.date.fromisoformat(last) - dt.timedelta(days=1)).isoformat()
    (page, errors), _ = _in_season(browser, site_url, storage={"hessle.feedSeen": seen},
                                   fantasy_gw={"season": int(last[:4]), "gameweeks": {gw: {"Test Player": 99}}})
    page.wait_for_selector(".wn-item[data-type=fantasy]")       # re-rendered once the fantasy file arrived
    page.clock.run_for(7000)
    page.wait_for_function("document.getElementById('hb-wn').dataset.detail === '1'")   # and again after the detail data
    assert page.locator(".wn-item .wn-new").count() >= 1
    assert not errors


def test_race_arrows_survive_rerender(browser, site_url):
    last, gw, names = _gw_of_latest(browser, site_url)
    seen = {"runs": [names[1], names[0]] + names[2:], "wkts": []}
    (page, errors), _ = _in_season(browser, site_url, storage={"hessle.raceSeen": json.dumps(seen)},
                                   fantasy_gw={"season": int(last[:4]), "gameweeks": {gw: {"Test Player": 99}}})
    page.wait_for_selector(".wn-item[data-type=fantasy]")
    page.locator(".wn-race[data-k=runs]").scroll_into_view_if_needed()
    page.wait_for_function("JSON.parse(localStorage.getItem('hessle.raceSeen')).runs[0] === %s" % json.dumps(names[0]))
    page.evaluate("renderWhatsNew()")
    assert page.locator(".wn-race[data-k=runs] li.wn-rr[data-name=\"%s\"] .wn-mv" % names[0]).inner_text() == "▲1"
    assert not errors


def test_feed_is_cached_between_renders(browser, site_url):
    page, errors = open_site(browser, site_url)
    last = _latest(page)
    ms = page.evaluate("(l) => { wnFeed({today: l}); var t = performance.now(); wnFeed({today: l, me: 'Someone'}); return performance.now() - t; }", last)
    assert ms < 25, ms
    assert not errors


def test_no_leftover_observers(browser, site_url):
    (page, errors), _ = _in_season(browser, site_url)
    page.wait_for_selector(".wn-race li.wn-rr")
    live = page.evaluate("""() => { var n = 0, IO = window.IntersectionObserver;
        window.IntersectionObserver = function(cb, o) { var io = new IO(cb, o), obs = io.observe.bind(io), dis = io.disconnect.bind(io);
          io.observe = function(t) { n++; obs(t); }; io.disconnect = function() { n = 0 > n - 1 ? 0 : n - 1; dis(); }; return io; };
        for (var i = 0; i < 4; i++) renderWhatsNew();
        window.IntersectionObserver = IO; return n; }""")
    assert live <= 2, live
    assert not errors


def test_ties_are_not_claimed_as_wins(browser, site_url):
    page, errors = open_site(browser, site_url)
    last = _latest(page); gw = page.evaluate(f"wnGameweek('{last}')")
    out = page.evaluate("""([last, gw]) => {
        var r = wnRaces(last.slice(0, 4), last).runs, a = r[0], b = r[1];
        CRICKET_DATA.batting.push({Date: last, Team: '1st', Opponent: 'Test CC', Batter: b.name, Runs: a.value - b.value, Dismissal: 'bowled'});
        var best = CRICKET_DATA.batting.filter(function(x) { return typeof x.Runs === 'number' && !NOT_PLAYERS.has(x.Batter); })
          .sort(function(x, y) { return y.Runs - x.Runs; })[0];
        CRICKET_DATA.batting.push({Date: last, Team: '1st', Opponent: 'Test CC', Batter: 'Tie Tester', Runs: best.Runs, Dismissal: 'bowled'});
        var race = _wnRaceItems(gw).map(function(i) { return i.text; }), rec = wnRecordItems(gw).map(function(i) { return i.text; });
        var fan = _wnFantasyItems(gw, {gameweeks: {}}), f2 = {gameweeks: {}}; f2.gameweeks[gw] = {'A Player': 50, 'B Player': 50};
        return {race: race, rec: rec, top: wnRaces(last.slice(0, 4), wnGwEnd(gw)).runs.slice(0, 2), fan: _wnFantasyItems(gw, f2).map(function(i) { return i.text; })}; }""", [last, gw])
    assert out["top"][0]["pos"] == out["top"][1]["pos"] == 1
    assert not [t for t in out["race"] if "moves top" in t]
    assert any(t.startswith("Equal best since 2011: ") and "Tie Tester" in t for t in out["rec"])
    assert out["fan"][0] == "Joint top fantasy scorers this week: A Player and B Player, 50 points"
    assert not errors


def test_rating_wording_holds_for_older_weeks(browser, site_url):
    page, errors = open_site(browser, site_url)
    f = _feed(page, _latest(page))
    texts = [i["text"] for w in f["weeks"] for i in w["items"] if i["type"] == "rating"]
    assert texts and all(t.endswith("their best this season so far") for t in texts)
    assert not errors

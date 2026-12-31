"""Trends, Chase & Defend and Weather in the newer look: a headline worked out from the games on show, then the detail."""
import json

from conftest import open_site

M = "getFiltered(CRICKET_DATA.matches)"


def _show(page, name, tab=None):
    page.evaluate("([p, t]) => { showPage(p); if (t) navViewGo(p, t); }", [name, tab])
    page.wait_for_function("() => _pageDeferredPending === 0 && DETAIL_READY", timeout=20000)
    page.wait_for_timeout(300)


def _wx(page):
    _show(page, "weather")
    page.wait_for_selector("#wx-front .wx-day", timeout=15000)


def test_the_toss_headline_matches_the_games(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    _show(page, "trends")
    f, b = page.evaluate("() => ['Field', 'Bat'].map(k => { const a = %s.filter(m => m['Bat/Field First'] === k); return [Math.round(100 * a.filter(m => m.Result === 'W').length / a.length), a.length]; })" % M)
    t = page.inner_text("#tr-bf .tr-hero")
    assert "No clear edge at the toss" in t and f"{f[0]}%" in t and f"{b[0]}%" in t
    assert page.locator("#tr-bf .tr-yr").count() == 8
    page.locator("#tr-bf .tr-all").click()
    assert page.locator("#tr-bf .tr-yr").count() == 21
    # one XI in one season: too few games of each kind to say anything, so it doesn't
    page.evaluate("() => setFilters(['2015'], ['1st'])"); page.wait_for_timeout(400)
    assert "Not enough games" in page.inner_text("#tr-bf .tr-hero h2")
    assert not errors


def test_the_headline_never_says_more_than_the_numbers(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    got = page.evaluate("""() => { const r = (w, n) => ({ w, n, p: Math.round(100 * w / n) });
        return [_trEdge(r(240, 449), r(140, 367)), _trEdge(r(140, 367), r(240, 449)), _trEdge(r(193, 449), r(140, 367)), _trEdge(r(8, 9), r(1, 50))]; }""")
    assert got == [1, -1, 0, None]
    assert not errors


def test_other_trends_views_have_a_headline(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    for tab, box in (("homeaway", "#tr-ha"), ("nrr", "#tr-nrr"), ("close", "#tr-close")):
        _show(page, "trends", tab)
        assert page.locator(box + " .tr-hero h2").is_visible(), tab
    assert "58%" in page.inner_text("#tr-close .tr-hero")
    assert "-" not in "".join(page.locator("#tr-close .tr-game > span:last-child").all_inner_texts())   # never "by -3 runs"
    page.locator("#tr-close .tr-game").first.click(); page.wait_for_timeout(500)
    assert page.evaluate("() => document.querySelector('.page.active').id") == "page-match"
    assert not errors


def test_chasing_and_defending(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    _show(page, "chasing")
    under, over = page.evaluate("""() => { const c = %s.filter(m => m['Bat/Field First'] === 'Field' && /^[WL]$/.test(m.Result));
        return [c.filter(m => m['Runs Conceded'] + 1 < 160), c.filter(m => m['Runs Conceded'] + 1 >= 160)].map(a => [a.filter(m => m.Result === 'W').length, a.length]); }""" % M)
    t = page.inner_text("#tr-chase .tr-hero")
    assert "Chasing under 160, we usually win" in t
    assert f"won {under[0]} of {under[1]}" in t and f"won {over[0]} of {over[1]}" in t
    sizes = page.evaluate("() => [...document.querySelectorAll('#tr-chase .st-kpi b')].map(b => parseFloat(getComputedStyle(b.querySelector('span') || b).fontSize))")
    assert page.evaluate("() => getComputedStyle(document.querySelector('#tr-chase .st-kpi .tr-good')).color") == "rgb(143, 227, 174)"
    assert min(sizes) > 24                                                 # the coloured numbers are as big as the rest
    page.locator("#tr-chase .tr-bar").nth(4).click()                       # 160 to 179
    n = page.evaluate("() => _chaseBandData[4].played")
    assert f"of {n}" in page.inner_text("#tr-chase .tr-band") and page.locator("#tr-chase .tr-band .tr-game").count() == 5
    page.locator("#tr-chase .tr-band .tr-all").click()
    assert page.locator("#tr-chase .tr-band .tr-game").count() == n
    big = page.locator("#tr-chase .tr-list").first.locator(".tr-game .tr-big").all_inner_texts()
    assert [int(x) for x in big] == sorted([int(x) for x in big], reverse=True) and len(big) == 5
    page.locator("#page-chasing .tabs .tab", has_text="Defending").click(); page.wait_for_timeout(200)
    assert page.locator("#tr-def .tr-hero h2").is_visible() and not page.locator("#tr-chase").is_visible()
    assert not errors


def test_a_third_xi_game_opens_from_the_full_tables(browser, site_url):
    page, errors = open_site(browser, site_url, width=1280)
    _show(page, "chasing")
    page.locator("#chasing-bands .tr-more summary").first.click(); page.wait_for_timeout(300)
    page.evaluate("() => { const r = [...document.querySelectorAll('#tblBestChases tbody tr')].find(r => /3rd/.test(r.cells[1].textContent)) || null; if (r) r.click(); else throw new Error('no 3rd XI row'); }")
    page.wait_for_timeout(500)
    assert page.evaluate("() => document.querySelector('.page.active').id") == "page-match"
    assert not errors


def test_saturdays_forecast(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    _wx(page)
    for k, i in (("t", 2), ("r", 1), ("w", 0)):
        page.locator(f"#wx-front [data-day='{k}'][data-i='{i}']").click()
    w, l, n, avg = page.evaluate("""() => { const G = _wxGames(), S = G.filter(g => g.w.t >= 20 && g.w.r >= .1 && g.w.w < 20), c = (a, r) => a.filter(g => g.m.Result === r).length;
        return [c(S, 'W'), c(S, 'L'), S.length, Math.round(100 * c(G, 'W') / G.length)]; }""")
    t = page.inner_text("#wx-front")
    assert f"Won {w}, lost {l} of {n} games" in t and f"{round(100 * w / n)}%" in t and f"{avg}% average" in t
    assert page.evaluate("() => document.activeElement.dataset.day") == "w"           # keyboard focus stays on the choice
    assert page.locator("#wx-front [aria-pressed=true]").count() == 3
    # few games like that: no percentage claims, no toss call
    for k, i in (("t", 0), ("r", 0), ("w", 2)):
        page.locator(f"#wx-front [data-day='{k}'][data-i='{i}']").click()
    t = page.inner_text("#wx-front")
    assert "Too few games to say" in t and "Not enough games to call it" in t
    assert "9 of 34" in page.inner_text("#wx-body")                                      # the gale
    assert not errors


def test_the_other_weather_tools_are_still_there(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    _wx(page)
    assert page.locator("#wx-more .wx-tabs").count() == 0                                # not drawn until asked for
    page.locator("#wx-front [data-day='t'][data-i='0']").click()
    page.locator(".wx-players").click(); page.wait_for_timeout(400)
    assert page.evaluate("() => [document.getElementById('wx-more').open, WX.tab, WX.cond.t[1]]") == [True, "build", 14]
    page.locator("#wx-more .wx-tabs button", has_text="Every game").click(); page.wait_for_timeout(200)
    assert page.locator("#wx-more .wx-sc circle").count() > 700
    n = page.locator("#wx-more .wx-sc circle").count()
    page.locator(".filters .yx-xi button", has_text="1st").click(); page.wait_for_timeout(400)
    assert 0 < page.locator("#wx-more .wx-sc circle").count() < n
    assert page.evaluate("() => document.getElementById('wx-more').open")
    assert not errors


def test_nothing_runs_off_a_small_phone(browser, site_url):
    page, errors = open_site(browser, site_url, width=360)
    for p, tab in (("trends", "batfirst"), ("trends", "homeaway"), ("trends", "nrr"), ("trends", "close"), ("chasing", None), ("weather", None)):
        _show(page, p, tab)
        assert page.evaluate("() => document.documentElement.scrollWidth") <= 360, (p, tab)
    assert not errors

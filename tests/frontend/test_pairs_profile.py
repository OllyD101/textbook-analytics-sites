"""Player profile: how two players do together (Compare tab) and who a player bats best with (Profile tab)."""
from conftest import open_site

NOTE = "From games with full scorecards (mostly 2017 onwards)."


def _site(browser, site_url, **kw):
    page, errors = open_site(browser, site_url, **kw)
    page.evaluate("() => _loadDetailData()")
    page.wait_for_function("() => DETAIL_READY && (CRICKET_DATA.partnerships || []).length", timeout=30000)
    return page, errors


def _compare(page, p, q):
    page.evaluate("""([p, q]) => { showPage('profiles'); const s = document.getElementById('profileSelect'); s.value = p;
      PF2.player = p; PF2.tab = 'compare'; PF2.cmp = q; pf2Render(); }""", [p, q])
    page.wait_for_selector("#profile-content .pf2-together", timeout=15000)
    return page.inner_text("#profile-content .pf2-together")


def _top_pair(page):
    """the pair with the most stands"""
    return page.evaluate("""() => { const n = {}; sqPartnershipRows().forEach(r => { n[r.Pair] = (n[r.Pair] || 0) + 1; });
      return Object.keys(n).sort((a, b) => n[b] - n[a])[0].split(' & '); }""")


def test_together_win_split(browser, site_url):
    page, errors = _site(browser, site_url)
    p, q = _top_pair(page)
    t = page.evaluate("""([p, q]) => { const C = _pf2Cache(), T = pf2Together(p, q), P = C.games[p], Q = C.games[q];
      const shared = [...P].filter(k => Q.has(k));
      let w = 0, l = 0; shared.forEach(k => { const m = _pf2MatchOf(k); if (m && m.Result === 'W') w++; else if (m && m.Result === 'L') l++; });
      return { T, shared: shared.length, pn: P.size, qn: Q.size, w, l }; }""", [p, q])
    T = t["T"]
    assert T["both"]["games"] == t["shared"]
    assert T["both"]["games"] + T["pOnly"]["games"] + T["qOnly"]["games"] == t["pn"] + t["qn"] - t["shared"]
    assert (T["both"]["w"], T["both"]["l"]) == (t["w"], t["l"])
    text = _compare(page, p, q)
    assert f"{round(100 * t['w'] / (t['w'] + t['l']))}%" in text
    assert "Both play" in text and f"{p} without {q}" in text and f"{q} without {p}" in text
    assert not errors


def test_with_without_averages(browser, site_url):
    page, errors = _site(browser, site_url)
    p, q = _top_pair(page)
    r = page.evaluate("""([p, q]) => { const C = _pf2Cache(), T = pf2Together(p, q), P = C.games[p], Q = C.games[q];
      const sh = new Set([...P].filter(k => Q.has(k))), only = new Set([...P].filter(k => !Q.has(k)));
      return { w: T.pWith.avg, w2: _pf2Agg(p, sh).avg, wo: T.pWithout.avg, wo2: _pf2Agg(p, only).avg, qb: T.qWith.bavg, qb2: _pf2Agg(q, sh).bavg }; }""", [p, q])
    assert r["w"] == r["w2"] and r["wo"] == r["wo2"] and r["qb"] == r["qb2"]
    text = _compare(page, p, q)
    if r["w"] is not None:
        assert f"{r['w']:.1f}" in text
    assert not errors


def test_their_partnerships(browser, site_url):
    page, errors = _site(browser, site_url)
    p, q = _top_pair(page)
    c = page.evaluate("""([p, q]) => { const pair = [p, q].sort().join(' & '), rows = sqPartnershipRows().filter(r => r.Pair === pair);
      const runs = rows.reduce((s, r) => s + (r.Runs || 0), 0), done = rows.filter(r => !r.Unbroken).length;
      return { n: rows.length, runs, done, S: pf2Together(p, q).stands }; }""", [p, q])
    S = c["S"]
    assert S["n"] == c["n"] and S["runs"] == c["runs"] and S["completed"] == c["done"]
    assert round(S["avg"], 1) == round(c["runs"] / c["done"], 1)
    text = _compare(page, p, q)
    assert f"{c['runs'] / c['done']:.1f}" in text and NOTE in text
    stands = page.locator("#profile-content .pf2-together .pf2-stand")
    assert stands.count() == 5
    page.evaluate("() => { window.__mc = null; window.openMatchCentre = function() { window.__mc = [...arguments]; }; }")
    stands.first.click()
    assert page.evaluate("() => window.__mc") is not None
    assert not errors


def test_never_together(browser, site_url):
    page, errors = _site(browser, site_url)
    pq = page.evaluate("""() => { const C = _pf2Cache(), ps = Object.keys(C.all).filter(n => C.all[n].games >= 10);
      for (const a of ps) for (const b of ps) if (a < b && ![...C.games[a]].some(k => C.games[b].has(k))) return [a, b]; return null; }""")
    assert pq, "no two players who never played together"
    p, q = pq
    T = page.evaluate("([p, q]) => pf2Together(p, q)", [p, q])
    assert T["both"]["games"] == 0 and T["stands"]["n"] == 0 and T["stands"]["avg"] is None
    text = _compare(page, p, q)
    assert "Never batted together in a game with a full scorecard." in text
    assert "NaN" not in text and "Infinity" not in text and "–" in text
    assert not errors


def test_small_sample_dash(browser, site_url):
    page, errors = _site(browser, site_url)
    pq = page.evaluate("""() => { const C = _pf2Cache(), ps = Object.keys(C.all).filter(n => C.all[n].games >= 30);
      for (const a of ps) for (const b of ps) { if (a >= b) continue; const n = [...C.games[a]].filter(k => C.games[b].has(k)).length; if (n >= 1 && n < 5) return [a, b]; } return null; }""")
    assert pq
    text = _compare(page, *pq)
    assert "Needs 5+ games each way" in text and "–" in text
    assert "NaN" not in text
    assert not errors


def test_together_waits_for_scorecards(browser, site_url):
    page, errors = open_site(browser, site_url)
    page.evaluate("""() => { window.__keep = CRICKET_DATA.partnerships; CRICKET_DATA.partnerships = []; DETAIL_READY = false;
      window.__asked = 0; window.__real = _loadDetailData; _loadDetailData = function() { window.__asked++; }; }""")
    p, q = page.evaluate("""() => { const C = _pf2Cache(), ps = Object.keys(C.all).sort((a, b) => C.all[b].games - C.all[a].games); return [ps[0], ps[1]]; }""")
    text = _compare(page, p, q)
    assert "Loading scorecards" in text and page.evaluate("() => window.__asked") >= 1
    assert "Both play" in text                                   # the win split doesn't need the scorecards
    page.evaluate("() => { _loadDetailData = window.__real; CRICKET_DATA.partnerships = window.__keep; DETAIL_READY = true; pf2Render(); }")
    assert "Loading scorecards" not in page.inner_text("#profile-content .pf2-together")
    assert not errors

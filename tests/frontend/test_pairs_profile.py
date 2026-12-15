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


# ── Task 5: the Partners card on the Profile tab

def _profile(page, p):
    page.evaluate("""(p) => { showPage('profiles'); document.getElementById('profileSelect').value = p; PF2.player = p; PF2.tab = 'profile'; pf2Render(); }""", p)
    page.wait_for_selector("#profile-content .pf2-partners", timeout=15000)


def _most_stands(page):
    return page.evaluate("""() => { const n = {}; sqPartnershipRows().forEach(r => { n[r.Batter1] = (n[r.Batter1] || 0) + 1; n[r.Batter2] = (n[r.Batter2] || 0) + 1; });
      return Object.keys(n).sort((a, b) => n[b] - n[a])[0]; }""")


def test_partners_card(browser, site_url):
    page, errors = _site(browser, site_url)
    p = _most_stands(page)
    want = page.evaluate("""(p) => { const t = {}; sqPartnershipRows().forEach(r => { if (r.Batter1 !== p && r.Batter2 !== p) return;
        const o = r.Batter1 === p ? r.Batter2 : r.Batter1, a = t[o] = t[o] || { runs: 0, n: 0 }; a.runs += r.Runs || 0; a.n++; });
      const top = Object.keys(t).filter(o => t[o].n >= 3).sort((a, b) => t[b].runs - t[a].runs)[0];
      const C = _pf2Cache(), mine = C.games[p], bw = [];
      Object.keys(C.games).forEach(o => { if (o === p) return; let g = 0, w = 0, l = 0; C.games[o].forEach(k => { if (!mine.has(k)) return; g++; const m = _pf2MatchOf(k); if (m && m.Result === 'W') w++; else if (m && m.Result === 'L') l++; });
        if (g >= 10 && w + l) bw.push({ o, g, pct: w / (w + l) }); });
      const best = Math.max(...bw.map(x => x.pct));
      return { top, runs: t[top].runs, best, P: pf2Partners(p) }; }""", p)
    P = want["P"]
    assert P["partners"][0]["n"] == want["top"] and P["partners"][0]["runs"] == want["runs"]
    assert len(P["partners"]) <= 5 and all(x["stands"] >= 3 for x in P["partners"])
    assert P["bestWith"][0]["games"] >= 10 and abs(P["bestWith"][0]["pct"] - want["best"]) < 1e-9
    _profile(page, p)
    card = page.inner_text("#profile-content .pf2-partners")
    assert "Best partners" in card and "Best with" in card and want["top"] in card
    assert NOTE in card and "Club win % when both play, 10+ games together" in card
    assert not errors


def test_partners_open_compare(browser, site_url):
    page, errors = _site(browser, site_url)
    p = _most_stands(page)
    _profile(page, p)
    first = page.locator("#profile-content .pf2-partners [data-cmp]").first
    name = first.get_attribute("data-cmp")
    first.click()
    assert page.evaluate("() => [PF2.tab, PF2.cmp]") == ["compare", name]
    page.wait_for_selector("#profile-content .pf2-together")
    assert not errors


def test_partners_fit_a_phone(browser, site_url):
    page, errors = _site(browser, site_url, width=390, height=844)
    _profile(page, _most_stands(page))
    over = page.evaluate("""() => { const W = document.documentElement.clientWidth;
      return [...document.querySelectorAll('#profile-content .pf2-partners *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > W + 1; }).map(e => e.className).slice(0, 3); }""")
    assert over == []
    assert not errors

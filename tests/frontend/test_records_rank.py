"""Records page: a performance's all-time rank comes from one sorted list, and matches counting the whole list."""
from conftest import open_site


def test_ranker_matches_counting_every_row(browser, site_url):
    page, errors = open_site(browser, site_url)
    bad = page.evaluate("""() => {
      const brute = (list, cmp, item) => { const above = list.filter(x => cmp(x, item) < 0).length, same = list.filter(x => cmp(x, item) === 0).length; return { rank: above + 1, joint: same > 1 }; };
      const bat = _stRows('batting', '', ''), cmpBat = (p, q) => (q.Runs || 0) - (p.Runs || 0);
      const bwl = _stRows('bowling', '', ''), cmpBwl = (p, q) => (q.Wickets || 0) - (p.Wickets || 0) || (p.Runs || 0) - (q.Runs || 0);
      const out = [];
      [[bat, cmpBat], [bwl, cmpBwl]].forEach(([list, cmp]) => {
        const rank = _stRanker(list, cmp);
        list.forEach((r, i) => { if (i % 7) return; const a = rank(r), b = brute(list, cmp, r); if (a.rank !== b.rank || a.joint !== b.joint) out.push([i, a, b]); });
      });
      return out.slice(0, 5); }""")
    assert bad == []
    assert not errors


def test_records_page_still_lists_season_records(browser, site_url):
    page, errors = open_site(browser, site_url)
    page.evaluate("() => showPage('records')")
    page.wait_for_timeout(600)
    assert page.locator("#st-rec .st-rec").count() > 0
    assert not errors

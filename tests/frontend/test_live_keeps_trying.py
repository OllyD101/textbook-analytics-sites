"""Live scores keep looking after a failed request, or when the site was opened before the first score was in."""
import pytest
from conftest import open_site

COUNT = """(mode) => { window.__n = {ours: 0, league: 0}; window.__mode = mode; const real = window.fetch;
  window.fetch = (u, o) => { u = String(u); if (!u.includes('live_scores')) return real(u, o);
    __n[u.includes('not.like') ? 'ours' : 'league']++;
    if (__mode === 'down') return Promise.reject(new TypeError('no signal'));
    const row = u.includes('not.like') ? {team: '1st', opponent: 'X', status: __mode, innings: []} : {key: 'L|1', date: _lgToday(), status: __mode, teams: {a: 'A CC - 1st XI', b: 'B CC - 1st XI'}, h: 'a', a: 'b', inn: []};
    return Promise.resolve(new Response(__mode === 'empty' ? '[]' : JSON.stringify([{data: row, updated_at: new Date().toISOString()}]))); };
  LIVE_SCORES = []; LG_LIVE = []; loadLiveScores(); loadLeagueLive(); }"""


def _at(browser, site_url, when, mode):
    page, errors = open_site(browser, site_url)
    page.clock.pause_at(when); page.evaluate("() => { showPage('watch'); clearTimeout(_lsTimer); clearTimeout(_lglTimer); }")
    page.evaluate(COUNT, mode); page.wait_for_timeout(150)
    def wait(s):
        for _ in range(s // 30):
            page.clock.run_for(30000); page.wait_for_timeout(30)
        return page.evaluate("() => [__n.ours, __n.league]")
    return page, wait


SAT = "2027-05-15T13:00:00Z"


def test_a_failed_request_is_tried_again_a_minute_later(browser, site_url):
    page, wait = _at(browser, site_url, SAT, "down")
    assert wait(150) == [3, 3]
    page.evaluate("() => { __mode = 'live'; }")
    wait(90)
    assert page.evaluate("() => [LIVE_SCORES.length, LG_LIVE.length]") == [1, 1]     # the signal came back and so did the scores


def test_opened_before_the_first_score_it_keeps_looking(browser, site_url):
    page, wait = _at(browser, site_url, SAT, "empty")
    assert wait(240) == [1, 1]
    page.evaluate("() => { __mode = 'live'; }")
    wait(120)
    assert page.evaluate("() => [LIVE_SCORES.length, LG_LIVE.length]") == [1, 1]


@pytest.mark.parametrize("when,mode", [("2027-01-16T13:00:00Z", "empty"), ("2027-05-15T21:30:00Z", "empty"), (SAT, "result")])
def test_it_stops_when_there_is_nothing_to_wait_for(browser, site_url, when, mode):
    _, wait = _at(browser, site_url, when, mode)
    assert wait(900) == [1, 1]

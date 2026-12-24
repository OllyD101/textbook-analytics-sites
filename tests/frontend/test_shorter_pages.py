"""Long lists show 20 at a time and repeated sections are folded, so no page is dozens of screens on a phone."""
from conftest import open_site


def phone(browser, site_url):
    return open_site(browser, site_url, width=390, height=844, touch=True)


def test_page_lengths_on_a_phone(browser, site_url):
    page, errors = phone(browser, site_url)
    for p in ("batting", "bowling", "records", "form", "watch"):
        page.evaluate("p => showPage(p)", p)
        page.wait_for_function("() => _pageDeferredPending === 0")
        assert page.evaluate("p => document.getElementById('page-' + p).scrollHeight", p) < 5000, p
    assert errors == []


def test_profile_games_twenty_at_a_time(browser, site_url):
    page, _ = phone(browser, site_url)
    page.evaluate("() => { sdOpenProfile('Jordan Callis'); PF2.tab = 'matches'; pf2Render(); }")
    n = lambda: page.locator("#page-profiles .pf2-games tbody tr").count()
    assert n() == 20
    page.click(".pf2-more")
    assert n() == 40
    page.evaluate("() => { sdOpenProfile('Joel Connell'); PF2.tab = 'matches'; pf2Render(); }")
    assert n() == 20


def test_player_of_the_month_cards(browser, site_url):
    page, _ = phone(browser, site_url)
    page.evaluate("() => { showPage('awards'); stAwTab('potm'); }")
    seen = lambda: page.locator("#potm-cards > .table-card:visible").count()
    assert seen() == 6
    page.click(".potm-more")
    assert seen() == page.evaluate("() => CRICKET_DATA.potm.length") and not page.is_visible(".potm-more")


def test_league_results_twenty_at_a_time(browser, site_url):
    page, _ = phone(browser, site_url)
    page.evaluate("() => { showPage('league'); lgSetTab('results'); }")
    page.wait_for_selector(".lgr-more")
    cards = page.evaluate("() => document.querySelectorAll('.lgr-list [data-g], .lgr-list .lgr-card').length || document.querySelector('.lgr-list').children.length")
    page.click(".lgr-more")
    more = page.evaluate("() => document.querySelectorAll('.lgr-list [data-g], .lgr-list .lgr-card').length || document.querySelector('.lgr-list').children.length")
    assert more > cards


def test_a_link_to_a_folded_tab_opens_it(browser, site_url):
    page, _ = phone(browser, site_url)
    page.evaluate("() => showPage('batting')")
    assert not page.is_visible("#batting-stats")
    page.evaluate("() => showTab('batting', 'partners')")
    assert page.is_visible("#batting-partners")


def test_one_set_of_colours(browser, site_url):
    page, _ = phone(browser, site_url)
    assert page.evaluate("() => [MT_XIC['2nd'] === XI_COL['2nd'] && MT_XIC['3rd'] === XI_COL['3rd'], _fxCol(8) === ratingCol(8)[0]]") == [True, True]
    got = page.evaluate("""() => { const hex = c => '#' + c.match(/\\d+/g).slice(0, 3).map(n => (+n).toString(16).padStart(2, '0')).join('');
      const d = document.createElement('div'); document.body.appendChild(d); const css = (c, p) => { d.className = c; return hex(getComputedStyle(d)[p]); };
      return [[8, 'a'], [7, 'b'], [6, 'c'], [5, 'd']].map(([r, k]) => [ratingCol(r)[0], css('mc2-chip mc2-c' + k, 'backgroundColor'), css('fm-pill ' + k, 'backgroundColor')])
        .concat(['2nd', '3rd'].map(x => [XI_COL[x], css('st-xi x' + x, 'color')]), [['#f2777c', css('st-xi x1st', 'color')]]); }""")
    # the 1st XI's red is lighter for words (test_contrast.py); bars and dots use XI_COL
    assert all(len(set(row)) == 1 for row in got), got

"""Pages say what their figures leave out: games with no scorecard, abandoned games, thin seasons."""
from conftest import open_site


def test_notes_say_what_is_missing(browser, site_url):
    page, errors = open_site(browser, site_url)
    note = lambda p: page.inner_text(f"#page-{p} [data-gap]")
    for p in ("batting", "bowling", "fielding", "records"):
        page.evaluate("p => { setFilters([], []); showPage(p); }", p)
        assert "with no scorecard" in note(p) and "abandoned games" in note(p), p
    page.evaluate("() => { setFilters(['2016'], []); showPage('batting'); }")
    assert note("batting").startswith("Only 8 of 48 games in 2016 have a scorecard")
    page.evaluate("() => setFilters(['2014'], [])")
    assert "Only 9 games are on record for 2014" in note("batting")
    page.evaluate("() => setFilters(['2016'], ['1st'])")
    want = page.evaluate("() => seasonCover()['2016'].xi['1st']")
    assert note("batting").startswith(f"Only {want['cards']} of {want['n']} games in 2016")
    assert errors == []


def test_a_full_season_has_no_note(browser, site_url):
    page, _ = open_site(browser, site_url)
    y = page.evaluate("() => Object.keys(seasonCover()).filter(y => { const s = seasonCover()[y]; return s.cards === s.n && !s.ab && s.n > 9; })[0] || null")
    if y:
        assert page.evaluate("y => gapNote([y])", y) == ""


def test_the_link_opens_about_with_every_season(browser, site_url):
    page, _ = open_site(browser, site_url)
    page.evaluate("() => { setFilters([], []); showPage('batting'); }")
    page.click("#page-batting .gap-more")
    assert page.is_visible("#meth-gaps")
    rows = page.evaluate("() => [...document.querySelectorAll('.gap-t tbody tr')].map(r => [...r.cells].map(c => c.textContent))")
    assert len(rows) == page.evaluate("() => new Set(CRICKET_DATA.matches.map(m => m.Date.slice(0, 4))).size")
    assert ["2016", "48", "8"] in [r[:3] for r in rows]


def test_profile_and_awards_notes(browser, site_url):
    page, _ = open_site(browser, site_url)
    page.evaluate("() => { sdOpenProfile('Joel Connell'); PF2.tab = 'stats'; pf2Render(); }")
    assert "abandoned" in page.inner_text("#page-profiles .gap-note")
    page.evaluate("() => { showPage('awards'); stAwTab('pos'); }")
    assert "2016†" in page.inner_text("#awards-pos") and "runs and how often" in page.inner_text("#awards-pos .gap-note")


def test_the_season_table_fits_the_narrowest_phone(browser, site_url):
    page, _ = open_site(browser, site_url, width=320, height=700, touch=True)
    page.evaluate("() => showPage('methodology')")
    room = "() => { const t = document.querySelector('.gap-t'), c = t.parentElement; return [c.clientWidth - t.scrollWidth, ...[...t.querySelectorAll('th, td')].map(e => e.clientWidth + 1 - e.scrollWidth)]; }"
    assert min(page.evaluate(room)) >= 0
    # much wider letters than ours, as a phone without our font may use
    page.add_style_tag(content=".gap-t, .gap-t * {font-family: 'DejaVu Sans', Verdana, sans-serif !important; letter-spacing: .03em !important}")
    assert min(page.evaluate(room)) >= 0

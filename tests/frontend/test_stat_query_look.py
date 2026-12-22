"""Stat Query's new look: the question box in a hero card, filters as pills on phones, the leader at the top of one
list (no podium repeating it), a bar on every row, and a share button."""
from conftest import open_site


def _open(browser, site_url, **kw):
    page, errors = open_site(browser, site_url, **kw)
    page.evaluate("() => showPage('statquery')")
    page.wait_for_selector("#sqx .sqx-main", timeout=30000)
    page.evaluate("() => sqxReset()")
    return page, errors


def test_the_question_box_sits_in_the_hero(browser, site_url):
    page, errors = _open(browser, site_url, width=390)
    assert page.locator("#sqx .sqx-hero #sqxQ").count() == 1
    assert page.locator("#sqx .sqx-hero button[type=submit]").inner_text() == "Ask"
    assert page.locator("#sqx .sqx-side #sqxQ").count() == 0
    assert page.evaluate("() => { const h = document.querySelector('#sqx .sqx-hero'), s = document.querySelector('#sqx .sqx-side'); return !!(h.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_FOLLOWING); }")
    page.locator("#sqx .sqx-hero .sqx-try").first.click()                       # a suggestion asks it
    page.wait_for_function("() => SQX.asked !== ''")
    assert not errors


def test_filters_show_as_pills_on_a_phone(browser, site_url):
    page, errors = _open(browser, site_url, width=390)
    pills = page.locator("#sqx .sqx-filt > summary .sqx-pill").all_inner_texts()
    assert pills[:4] == ["Batting", "Runs", "All XIs", "All seasons"]
    page.locator("#sqx .sqx-filt > summary").click()
    assert page.locator("#sqx .sqx-filt").get_attribute("open") is not None
    assert not errors


def test_the_leader_heads_one_list(browser, site_url):
    page, errors = _open(browser, site_url, width=390)
    assert page.locator("#sqx .sqx-podium").count() == 0
    lead = page.locator("#sqx .sqx-tbl .sqx-tr.lead")
    assert lead.count() == 1 and "top of the list" in lead.inner_text().lower()
    name = page.evaluate("() => _SQ_LB[0].name")
    assert page.locator("#sqx .sqx-tr[data-drill]", has_text=name).count() == 1          # shown once, not twice
    widths = page.evaluate("() => [...document.querySelectorAll('#sqx .sqx-tr:not(.sqx-th) .sqx-bl')].map(i => i.style.width)")
    assert widths and widths[0] == "100%" and len(widths) == page.locator("#sqx .sqx-tr:not(.sqx-th)").count()
    page.locator("#sqx .sqx-th button", has_text="Innings").click()                       # sorted by something else: no leader card
    assert page.locator("#sqx .sqx-tr.lead").count() == 0
    assert not errors


def test_share_is_a_labelled_button(browser, site_url):
    page, errors = _open(browser, site_url, width=390)
    b = page.locator("#sqx .sqx-copy")
    assert b.get_attribute("aria-label") == "Copy a link to this answer"
    assert not errors


def test_nothing_runs_off_even_a_narrow_phone(browser, site_url):
    """CI's fonts run wider than ours: "Every innings" pushed the tabs off a 390px screen there. Check at 320px."""
    page, errors = _open(browser, site_url, width=320)
    for mode in ["player", "season", "opponent", "list"]:
        page.evaluate("(m) => sqxMode(m)", mode)
        over = page.evaluate("() => [...document.querySelectorAll('#sqx *')].filter(e => e.getBoundingClientRect().right > innerWidth + 0.5).map(e => e.tagName + '.' + e.className)")
        assert over == [], (mode, over)
    assert not errors

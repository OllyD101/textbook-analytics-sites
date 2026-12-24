"""The home search says what it didn't understand, and gives no answer rather than a confident wrong one."""
from conftest import open_site

ANS = "() => { const a = document.getElementById('hbAns'); return a ? a.innerText : ''; }"


def _ask(page, q):
    page.evaluate("q => { const b = document.getElementById('hbQ'); b.value = q; hbAnswer(); }", q)
    return page.evaluate(ANS)


def _home(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    page.evaluate("() => showPage('overview')")
    page.wait_for_selector("#hbQ")
    return page, errors


def test_questions_it_cant_answer_get_no_answer(browser, site_url):
    page, errors = _home(browser, site_url)
    for q, word in [("most runs in a thunderstorm", "thunderstorm"), ("most runs for the 4th xi", "4th"), ("most runs 1990", "1990"),
                    ("most wickets v Atlantis", "atlantis")]:
        text = _ask(page, q)
        assert "ANSWER" not in text, (q, text[:200])
        assert word in text.lower(), (q, text[:200])
        assert "Jordan Callis" not in text, (q, text[:200])   # the all-time leader, which it used to show
    assert not errors


def test_an_ambiguous_name_asks_which(browser, site_url):
    page, errors = _home(browser, site_url)
    text = _ask(page, "Hudson v Driffield")                     # five of them, and none stands out
    assert "Which Hudson?" in text and "Joe Hudson" in text and "Jacob Hudson" in text, text[:300]
    page.locator("#hbAns button", has_text="Joe Hudson").first.click()
    page.wait_for_timeout(200)
    assert page.evaluate("() => document.getElementById('hbQ').value") == "Joe Hudson v Driffield"
    assert "Which Hudson?" not in page.evaluate(ANS)
    assert not errors


def test_a_name_that_is_clearly_one_person_is_answered_and_the_other_offered(browser, site_url):
    page, errors = _home(browser, site_url)
    text = _ask(page, "Callis v Driffield")
    assert "Jordan Callis" in text and "Not who you meant?" in text, text[:300]
    page.locator("#hbAns .hb-alts button", has_text="Ryan Callis").click()
    page.wait_for_timeout(200)
    assert page.evaluate("() => document.getElementById('hbQ').value") == "Ryan Callis v Driffield"
    assert "Ryan Callis" in page.evaluate(ANS)
    assert not errors


def test_the_suggested_questions_still_get_answers(browser, site_url):
    page, errors = _home(browser, site_url)
    for q in ["most sixes since 2020", "most wickets last season", "highest partnership for the 1st wicket",
              "most runs this season", "most runs", "best bowling average 2025", "most catches"]:
        text = _ask(page, q)
        assert "ANSWER" in text and "understand" not in text, (q, text[:200])
    assert not errors

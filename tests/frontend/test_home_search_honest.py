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
    for q, word in [("most runs in May", "may"), ("most runs for the 4th xi", "4th"), ("most runs 1990", "1990"),
                    ("most wickets v Atlantis", "atlantis"), ("most catches by a keeper", "kept wicket")]:
        text = _ask(page, q)
        assert "ANSWER" not in text, (q, text[:200])
        assert word in text.lower(), (q, text[:200])
        assert "Jordan Callis" not in text, (q, text[:200])   # the all-time leader, which it used to show
    assert not errors


def test_an_ambiguous_name_asks_which(browser, site_url):
    page, errors = _home(browser, site_url)
    text = _ask(page, "Callis v Driffield")
    assert "Which Callis?" in text and "Jordan Callis" in text and "Ryan Callis" in text, text[:300]
    page.locator("#hbAns button", has_text="Jordan Callis").first.click()
    page.wait_for_timeout(200)
    assert page.evaluate("() => document.getElementById('hbQ').value") == "Jordan Callis v Driffield"
    assert "Which Callis?" not in page.evaluate(ANS)
    assert not errors


def test_the_suggested_questions_still_get_answers(browser, site_url):
    page, errors = _home(browser, site_url)
    for q in ["most sixes since 2020", "most wickets last season", "highest partnership for the 1st wicket",
              "most runs this season", "most runs", "best bowling average 2025", "most catches"]:
        text = _ask(page, q)
        assert "ANSWER" in text and "understand" not in text, (q, text[:200])
    assert not errors

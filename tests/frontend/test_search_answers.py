"""The December 2026 review's search questions: right answers worked out here from the raw rows, and plain words where there isn't one."""
import collections
import pytest
from conftest import open_site

ASK = """q => { const b = document.getElementById('hbQ'); b.value = q; hbAnswer(); return document.getElementById('hbAns').innerText.replace(/\\s+/g, ' '); }"""


@pytest.fixture(scope="module")
def home(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    page.evaluate("() => showPage('overview')"); page.wait_for_selector("#hbQ")
    D = page.evaluate("() => ({ bowl: CRICKET_DATA.bowling, keep: CRICKET_DATA.keeping, m: CRICKET_DATA.matches, motm: CRICKET_DATA.motm })")
    yield lambda q: page.evaluate(ASK, q), D, page
    assert not errors


@pytest.fixture(autouse=True)
def _close_contexts():      # these tests share one page
    yield


def _balls(o):
    w, _, p = str(o or 0).partition("."); return int(w or 0) * 6 + int(p or 0)


def test_a_minimum_of_overs_means_overs(home):
    ask, D, _ = home
    r, b = collections.Counter(), collections.Counter()
    for x in D["bowl"]:
        r[x["Bowler"]] += x.get("Runs") or 0; b[x["Bowler"]] += _balls(x.get("Overs"))
    best = min((n for n in b if b[n] >= 600), key=lambda n: r[n] / b[n])
    text = ask("best economy min 100 overs")
    assert "Minimum 100 overs" in text and f"{r[best] / b[best] * 6:.2f} {best}" in text, text
    assert "100 overs" not in ask("best economy min 20 spells")


def test_a_keepers_dismissals_are_the_ones_made_keeping(home):
    ask, D, _ = home
    k = collections.Counter(x["Keeper"] for x in D["keep"]); name, n = k.most_common(1)[0]
    assert f"{n} {name}" in ask("most dismissals by a keeper")
    c = collections.Counter(x["Keeper"] for x in D["keep"] if x["Dismissal"] == "Caught"); name, n = c.most_common(1)[0]
    assert f"{n} {name}" in ask("most catches by a wicketkeeper")


def test_team_questions_get_team_answers(home):
    ask, D, _ = home
    M = [m for m in D["m"] if isinstance(m["Runs Scored"], int)]
    won = lambda f: [m for m in M if m["Result"] == "W" and m["Bat/Field First"] == f and m["Runs Scored"] > m["Runs Conceded"]]
    low = min(won("Bat"), key=lambda m: m["Runs Scored"]); high = max(won("Field"), key=lambda m: m["Runs Scored"])
    assert f"{low['Runs Scored']}/{low['Wickets Lost']}" in ask("lowest total defended")
    assert f"{high['Runs Scored']}/" in ask("highest successful chase")
    two = max((m for m in won("Field") if m["Team"] == "2nd"), key=lambda m: m["Runs Scored"])
    assert f"{two['Runs Scored']}/" in ask("highest total chased by the 2nd XI")
    first = [m["Runs Scored"] for m in M if m["Bat/Field First"] == "Bat"]
    text = ask("average score batting first")
    assert f"{round(sum(first) / len(first))} Batting first {len(first)} games" in text and "all seasons" in text and "1st XI" not in text, text


def test_last_week_means_the_last_games_not_all_time(home):
    ask, D, _ = home
    last = max(m["Date"] for m in D["m"])
    text = ask("who was man of the match last week")
    for r in D["motm"]:
        if r["Date"] == last:
            assert r["MOTM"] in text, text
    assert "awards ·" not in text
    june = [m for m in D["m"] if m["Date"][5:7] == "06"]
    assert f"Won {sum(m['Result'] == 'W' for m in june)}, lost {sum(m['Result'] == 'L' for m in june)}" in ask("results in June")


@pytest.mark.parametrize("q,says", [("most expensive over", "each over"), ("most runs off one over", "each over"), ("most hat-tricks", "hat-tricks aren’t recorded"), ("most dropped catches", "dropped catches")])
def test_what_the_scorecards_do_not_hold_is_said(home, q, says):
    text = home[0](q)
    assert "NOT RECORDED" in text and says in text and "ANSWER" not in text, text


@pytest.mark.parametrize("q,word", [("what is WAR", "wins above replacement"), ("what's a golden duck?", "first ball"), ("what does NRR mean", "net run rate"), ("explain strike rate", "per 100 balls")])
def test_a_word_is_explained_when_asked(home, q, word):
    text = home[0](q)
    assert "WHAT IT MEANS" in text and word.lower() in text.lower(), text


@pytest.mark.parametrize("q,goes", [("league table", "Open the tables"), ("where are the 2nd XI in the league", "2nd XI:"), ("alerts", "Notifications"), ("notifications", "Notifications"), ("privacy", "Privacy"),
                                    ("most wides", "Wides"), ("highest team score", "Highest Hessle totals"), ("who won on saturday", "the last weekend")])
def test_ordinary_things_are_found(home, q, goes):
    text = home[0](q)
    assert goes in text and "Nothing found" not in text, text


def test_ordinary_verbs_and_slips_of_the_finger(home):
    ask, _, _ = home
    assert "33 Joel Connell" in ask("how many wickets did Joel Connell take in 2023")
    assert "understand" not in ask("who has played the most games")
    assert "Jordan Callis" in ask("jorden calis avrage") and "Batting Average" in ask("jorden calis avrage")
    assert ask("most wikets in 2025") == ask("most wickets in 2025")
    for q in ("Paul Leeman", "Welton", "most runs", "Jordan Callis average chasing"):
        assert "WHAT IT MEANS" not in ask(q) and "NOT" not in ask(q)


def test_enter_does_not_swap_a_team_answer_for_a_players(home):
    _, _, page = home
    page.evaluate("() => { document.getElementById('hbQ').value = 'average score batting first'; hbGo(); }"); page.wait_for_timeout(300)
    assert page.evaluate("() => document.querySelector('.page.active').id") == "page-overview"
    assert "Average team score" in page.inner_text("#hbAns")


def test_stands_say_loading_then_answer_and_a_failure_is_said(browser, site_url):
    page, _ = open_site(browser, site_url, width=390)
    held = []
    page.route("**/data-detail.json", lambda r: held.append(r))
    page.evaluate("() => showPage('overview')")
    assert "Loading the scorecards" in page.evaluate(ASK, "highest partnership")
    page.wait_for_timeout(200); held.pop().continue_()
    page.wait_for_function("() => /Highest Stand/.test(document.getElementById('hbAns').innerText) && !/Loading/.test(document.getElementById('hbAns').innerText)", timeout=20000)
    page, _ = open_site(browser, site_url, width=390)
    page.route("**/data-detail.json", lambda r: r.abort())
    page.evaluate(ASK, "highest partnership")
    page.wait_for_function("() => /Couldn’t load the scorecards/.test(document.getElementById('hbAns').innerText)", timeout=20000)
    page.unroute("**/data-detail.json")
    page.click("#hbAns button:has-text('try again')")
    page.wait_for_function("() => /230/.test(document.getElementById('hbAns').innerText)", timeout=20000)

"""Names with quote marks (O'Neill, or a name typed to break out of a link) are passed whole and never run as code."""
from conftest import open_site

TRICKY = ["O'Neill", 'Sam "Ace" Smith', "a'),alert(1),('", 'x" onfocus="alert(1)', "back\\slash"]


def test_helpers_carry_any_name_into_a_click_intact(browser, site_url):
    page, errors = open_site(browser, site_url)
    got = page.evaluate("""names => names.map(n => {
        const box = document.createElement('div'); document.body.appendChild(box);
        box.innerHTML = '<button id="a" onclick="window.__a = ' + _jsArg(n) + '">a</button>'
                      + '<button id="b" onclick="window.__b = \\'' + _stQ(n) + '\\'">b</button>';
        window.__a = window.__b = null; box.querySelector('#a').click(); box.querySelector('#b').click();
        const extra = [...box.querySelectorAll('button')].some(b => b.getAttributeNames().length !== 2);
        box.remove(); return [window.__a, window.__b, extra]; })""", TRICKY)
    assert got == [[n, n, False] for n in TRICKY]
    assert page.evaluate("() => _esc(\"'\")") == "&#39;"
    assert not errors


def test_ask_a_question_lists_open_the_right_player(browser, site_url):
    page, errors = open_site(browser, site_url)
    names = page.evaluate("""() => {
        const out = []; window.goToPlayer = n => out.push(n);
        const d = CRICKET_DATA, m = d.matches.reduce((a, b) => b.Date > a.Date ? b : a), q = "O'Neill";
        const at = { Date: m.Date, Team: m.Team, Opponent: m.Opponent };
        d.batting.unshift(Object.assign({}, d.batting[0], at, { Batter: q, Runs: 999 }));
        d.bowling.unshift(Object.assign({}, d.bowling[0], at, { Bowler: q, Wickets: 11 }));
        const f = d.fielding.find(r => r.Date === m.Date) || { Date: m.Date, Team: m.Team, Opponent: m.Opponent, Dismissal: 'Caught' };
        d.fielding.unshift(Object.assign({}, f, { Fielder: q, Dismissal: 'Caught' }));
        for (const cat of ['batting', 'bowling', 'fielding']) {
          const sel = document.getElementById('sq-measure'); if (sel) sel.value = '';
          try { runStatQueryList(cat); } catch (e) { out.push('error ' + cat + ': ' + e.message); continue; }
          const cell = [...document.querySelectorAll('#tblStatQueryList tbody td')].find(td => td.textContent.trim() === q);
          if (cell) cell.click(); else out.push('no cell ' + cat);
        }
        return out; }""")
    assert names == ["O'Neill"] * 3, names
    assert not errors


def test_live_score_rows_are_cleaned_as_they_arrive(browser, site_url):
    page, errors = open_site(browser, site_url)
    clean = page.evaluate("""() => _liveClean({ team: '1st<img src=x onerror=alert(1)>', innings: [{ side: "O'Neill's XI", runs: 12, wkts: '3"><b>' }], n: null })""")
    assert clean == {"team": "1stimg src=x onerror=alert(1)", "innings": [{"side": "O\u2019Neill\u2019s XI", "runs": 12, "wkts": "3\u201db"}], "n": None}
    assert not errors

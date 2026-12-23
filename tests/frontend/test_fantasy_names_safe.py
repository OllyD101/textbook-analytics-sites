"""Names people type (team and manager names) and player names reach buttons' click handlers as data, never as code:
a team name built to break out of the handler must not run, and a name with an apostrophe must still work."""
import pytest
from conftest import open_site

ATTACK = "x');window.__pwned=1;//"          # 23 characters: within the 40 a team name may have


@pytest.mark.parametrize("pagefile", ["fantasy-demo.html"])
def test_team_name_cannot_run_code_from_the_league_table(browser, site_url, pagefile):
    page, errors = open_site(browser, site_url)
    page.goto(f"{site_url}/{pagefile}")
    page.wait_for_function("() => typeof DemoAPI !== 'undefined' && DemoAPI.st && DemoAPI.st.manager", timeout=30000)
    page.evaluate("(n) => { DemoAPI.st.manager.team_name = n; DemoAPI.save(); S.manager = DemoAPI.st.manager; go('league'); }", ATTACK)
    row = page.locator("#view .lrow.me")
    row.wait_for(timeout=10000)
    row.click()
    page.wait_for_timeout(500)
    assert page.evaluate("() => window.__pwned") is None
    assert ATTACK in page.inner_text("body")                       # shown as the plain name it is
    assert not [e for e in errors if "pwned" in e]


def test_escaping_covers_every_special_character(browser, site_url):
    page, errors = open_site(browser, site_url)
    page.goto(f"{site_url}/fantasy-demo.html")
    page.wait_for_function("() => typeof esc === 'function' && typeof jsArg === 'function'", timeout=30000)
    assert page.evaluate("() => esc(`<a href='x'>&\"</a>`)") == "&lt;a href=&#39;x&#39;&gt;&amp;&quot;&lt;/a&gt;"
    # a handler argument comes back as exactly the string that went in, whatever it holds
    back = page.evaluate("""() => { const d = document.createElement('div'); let got = null; window.__take = v => { got = v; };
      const s = "O'Neill \\"Big\\" </script> \\\\"; d.innerHTML = `<button onclick="__take(${jsArg(s)})">b</button>`; d.firstChild.click(); return [s, got]; }""")
    assert back[0] == back[1]

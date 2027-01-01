"""axe-core scan of every page: fails on serious or critical problems (moderate ones are reported only)."""
import pathlib
import pytest
from conftest import open_site, ROOT

AXE = ROOT / "node_modules" / "axe-core" / "axe.min.js"
PAGES = ("overview match watch trends batting bowling fielding compare season opponents profiles form matches chasing "
         "bestxi squad methodology weather network numbers claims coaching streaks awards records statquery league").split()


@pytest.mark.parametrize("width", [1280, 390])
def test_no_serious_accessibility_violations(browser, site_url, width):
    page, _ = open_site(browser, site_url, width=width)
    page.evaluate(AXE.read_text())
    bad = []
    for name in PAGES:
        page.evaluate(f"showPage('{name}')")
        page.wait_for_timeout(700)
        res = page.evaluate("axe.run(document.querySelector('.page.active')||document,{runOnly:['wcag2a','wcag2aa','best-practice']}).then(r=>r.violations.map(v=>[v.id,v.impact,v.nodes.length]))")
        bad += [f"{name}: {i} ({imp}, {n})" for i, imp, n in res if imp in ("serious", "critical")]
    assert not bad, "\n".join(bad)

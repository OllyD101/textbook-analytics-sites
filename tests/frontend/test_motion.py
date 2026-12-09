"""The KPI count-up must always end on exactly the text the page rendered."""
from conftest import ROOT, open_site


def test_kpi_count_up_ends_on_real_numbers(browser, site_url):
    page, errors = open_site(browser, site_url)
    page.add_script_tag(path=str(ROOT / "node_modules/gsap/dist/gsap.min.js"))
    page.evaluate("showPage('fielding')")
    page.wait_for_timeout(500)
    before = page.eval_on_selector_all("#fielding-kpis .kpi-val", "els=>els.map(e=>e.textContent)")
    assert before, "fielding has no KPI numbers"
    page.evaluate("_motionKpis(document.getElementById('fielding-kpis'), true)")
    page.wait_for_timeout(1800)
    after = page.eval_on_selector_all("#fielding-kpis .kpi-val", "els=>els.map(e=>e.textContent)")
    assert after == before
    assert not errors

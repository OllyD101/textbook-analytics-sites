"""Pre-launch checks: icons and share previews resolve, nothing runs off a phone screen, empty states lead somewhere."""
import json
import re
import pytest
from conftest import open_site, ROOT

DOCS = ROOT / "docs"
PAGES = ("overview match watch trends batting bowling fielding compare season opponents profiles form matches chasing "
         "bestxi methodology fingerprints weather network streaks dataquality awards records statquery league").split()


def _local_refs(html):
    return [u for u in re.findall(r'(?:href|src|content)="([^"#?]+\.(?:png|jpg|webp|webmanifest))"', html) if not u.startswith("http")]


@pytest.mark.parametrize("page", ["index.html", "fantasy.html", "fantasy-demo.html", "cards.html"])
def test_icons_and_images_in_the_head_exist(page):
    head = (DOCS / page).read_text().split("</head>")[0]
    missing = [u for u in _local_refs(head) if not (DOCS / u).exists()]
    assert not missing, f"{page} points at files that don't exist: {missing}"


@pytest.mark.parametrize("manifest", ["dashboard.webmanifest", "manifest.webmanifest"])
def test_app_icons_exist(manifest):
    icons = [i["src"] for i in json.loads((DOCS / manifest).read_text())["icons"]]
    assert all((DOCS / s).exists() for s in icons), icons


def test_service_worker_files_exist():
    sw = (DOCS / "sw.js").read_text()
    core = json.loads(re.search(r"const CORE = (\[[^\]]*\])", sw).group(1).replace("'", '"'))
    icons = re.findall(r"(?:icon|badge): '([^']+)'", sw)
    assert all((DOCS / f).exists() for f in core + icons), [f for f in core + icons if not (DOCS / f).exists()]


@pytest.mark.parametrize("page", ["index.html", "fantasy.html", "cards.html"])
def test_link_preview_tags(page):
    """WhatsApp, iMessage and Facebook build the link card from these."""
    head = (DOCS / page).read_text().split("</head>")[0]
    for tag in ['name="description"', 'property="og:title"', 'property="og:description"', 'property="og:image"', 'name="twitter:card"']:
        assert tag in head, f"{page} has no {tag}"
    img = re.search(r'property="og:image" content="([^"]+)"', head).group(1)
    assert img.startswith("https://textbookanalytics.co.uk/"), img   # link previews need a full address
    assert (DOCS / img.split(".co.uk/")[1]).exists(), img


def test_nothing_runs_off_a_phone_screen(browser, site_url):
    page, errors = open_site(browser, site_url, width=375, height=812)
    bad = []
    for name in PAGES:
        page.evaluate(f"showPage('{name}')")
        page.wait_for_timeout(300)
        page.evaluate("document.querySelectorAll('.page.active details').forEach(function(d) { d.open = true; })")
        page.wait_for_timeout(300)
        wide = page.evaluate("""() => { var W = innerWidth, out = [];
          document.querySelectorAll('.page.active *').forEach(function(e) {
            var r = e.getBoundingClientRect(); if (!r.width || r.right <= W + 2) return;
            for (var p = e.parentElement; p && p.tagName !== 'MAIN'; p = p.parentElement) {
              var o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden') return; }
            out.push((e.className || e.tagName) + ' ' + Math.round(r.right)); });
          return out.slice(0, 3); }""")
        if wide:
            bad.append(f"{name}: {wide}")
    assert not bad, "\n".join(bad)
    assert not errors


def test_empty_match_page_leads_to_matches(browser, site_url):
    page, errors = open_site(browser, site_url, width=375, height=812)
    page.evaluate("showPage('match')")
    page.wait_for_timeout(300)
    btn = page.locator("#page-match button, #page-match a").filter(has_text="matches")
    assert btn.count() >= 1
    btn.first.click()
    page.wait_for_timeout(300)
    assert page.evaluate("document.querySelector('.page.active').id") == "page-matches"
    assert not errors

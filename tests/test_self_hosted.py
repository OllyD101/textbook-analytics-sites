"""Fonts and code come from the site itself (review fix 11; the privacy page says so)."""
import re
from pathlib import Path

DOCS = Path(__file__).resolve().parent.parent / "docs"
PAGES = ["index.html", "fantasy.html", "fantasy-demo.html", "cards.html", "privacy.html"]
OUTSIDE = re.compile(r"fonts\.googleapis|fonts\.gstatic|cdnjs\.cloudflare|cdn\.jsdelivr|unpkg\.com")


def test_pages_load_nothing_from_font_or_code_hosts():
    bad = {p: OUTSIDE.findall((DOCS / p).read_text(encoding="utf-8")) for p in PAGES}
    assert not any(bad.values()), bad


def test_every_font_file_named_in_fonts_css_exists():
    css = (DOCS / "fonts" / "fonts.css").read_text(encoding="utf-8")
    files = re.findall(r"url\(([^)]+)\)", css)
    assert len(files) >= 10
    missing = [f for f in files if not (DOCS / "fonts" / f).is_file()]
    assert not missing, missing


def test_vendored_code_files_exist():
    for p in ["index.html", "fantasy.html", "cards.html"]:
        for src in re.findall(r"vendor/[\w.-]+\.js", (DOCS / p).read_text(encoding="utf-8")):
            assert (DOCS / src).is_file(), (p, src)

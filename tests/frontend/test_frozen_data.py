"""The page tests see the frozen data snapshot, not whatever the latest results update wrote to docs/."""
import urllib.request

from conftest import DOCS, FROZEN, data_file


def test_data_files_come_from_the_snapshot(site_url):
    for rel in ("data.json", "data-meta.json", "league.json", "league/index.json"):
        assert data_file(rel).parent.as_posix().startswith(FROZEN.as_posix()), rel
        assert urllib.request.urlopen(f"{site_url}/{rel}").read() == data_file(rel).read_bytes(), rel


def test_everything_else_is_the_real_site(site_url):
    assert urllib.request.urlopen(f"{site_url}/index.html").read() == (DOCS / "index.html").read_bytes()

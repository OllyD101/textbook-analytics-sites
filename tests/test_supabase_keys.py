"""The keys the site and its jobs show Supabase: the new kind, sent the way the new kind needs."""
import os
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "pipeline"))
import health  # noqa: E402
from supabase_key import key_headers  # noqa: E402


def test_every_page_uses_the_same_publishable_key():
    keys = health.site_keys()
    assert all(len(k) == 1 for k in keys.values()) and len({k[0] for k in keys.values()}) == 1


def test_no_old_or_secret_key_is_in_the_project():
    for d in ("frontend/src", "docs", "pipeline", "tests", ".github", "fantasy", "alerts"):
        for p in (ROOT / d).rglob("*"):
            if p.is_file() and p.suffix in (".js", ".html", ".py", ".yml", ".md", ".sql", ".json"):
                t = p.read_text(encoding="utf-8", errors="ignore")
                assert not re.search(r"eyJhbGci[\w-]{10,}\.eyJ|sb_secret_\w{12,}", t), p


def test_a_secret_key_is_sent_once_and_an_old_one_twice():
    assert key_headers("sb_secret_x\n") == {"apikey": "sb_secret_x"}
    assert key_headers("eyJold") == {"apikey": "eyJold", "Authorization": "Bearer eyJold"}


def test_only_one_place_builds_the_key_headers():
    for p in (ROOT / "pipeline").glob("*.py"):
        assert p.name in ("supabase_key.py", "netlify_retry.py") or "Bearer " not in p.read_text(encoding="utf-8"), p
    for p in [*(ROOT / "frontend/src").glob("*.js"), *(ROOT / "docs").glob("fantasy*.html"), ROOT / "docs/cards.html"]:
        code = p.read_text(encoding="utf-8")
        if p.name == "341-live-scoreboard.js":      # the signed-in person's own token (never the site's key), to read their Fantasy team
            code = code.replace("Authorization: 'Bearer ' + u.token", "", 1)
        if p.name in ("fantasy.html", "fantasy-demo.html"):   # the same, so the database knows whose reminders these are
            code = code.replace("if (t) headers.Authorization = 'Bearer ' + t", "", 1)
        assert "'Bearer '" not in code, p


def test_the_health_check_says_when_the_sites_key_stops_working(monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "http://127.0.0.1:9")
    got = health.check_site_key()
    assert len(got) == 1 and "live scores" in got[0]
    monkeypatch.delenv("SUPABASE_URL")
    assert health.check_site_key() == []

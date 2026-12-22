"""Netlify sometimes starts a pull request's preview before GitHub has made the pull request's code available
("git ref pull/53/head does not exist"). The retry workflow asks Netlify to build it again, for that error only."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "pipeline"))
import netlify_retry as nr

RACE = {"id": "6b2a", "site_id": "c50d", "state": "error", "review_id": 53, "branch": "division-names", "commit_ref": "6c01cdd",
        "error_message": "Failed during stage 'preparing repo': git ref pull/53/head does not exist"}


def test_deploy_id_from_the_status_link():
    assert nr.deploy_id("https://app.netlify.com/projects/textbook-analytics-sites/deploys/6b2a72c75e663dd8adedec33") == "6b2a72c75e663dd8adedec33"
    assert nr.deploy_id("https://example.com/nothing") is None


def test_retries_the_race_once_or_twice():
    assert nr.should_retry(RACE, earlier_failures=1) is True
    assert nr.should_retry(RACE, earlier_failures=2) is True
    assert nr.should_retry(RACE, earlier_failures=3) is False        # still failing: leave it for a person


def test_leaves_every_other_failure_alone():
    broken = dict(RACE, error_message="Build script returned non-zero exit code: 2")
    assert nr.should_retry(broken, earlier_failures=1) is False
    assert nr.should_retry(dict(RACE, review_id=None), earlier_failures=1) is False   # not a pull request preview
    assert nr.should_retry(dict(RACE, state="ready"), earlier_failures=1) is False


def test_the_rebuild_asks_for_the_same_pull_request_and_commit():
    url = nr.build_url(RACE)
    assert url.startswith("https://api.netlify.com/api/v1/sites/c50d/builds?")
    assert "review_id=53" in url and "commit_sha=6c01cdd" in url and "branch=division-names" in url


def test_no_token_does_nothing_and_says_so(capsys, monkeypatch):
    monkeypatch.delenv("NETLIFY_AUTH_TOKEN", raising=False)
    assert nr.main({"TARGET_URL": "https://app.netlify.com/projects/x/deploys/6b2a", "FAILURES": "1"}) == 0
    assert "NETLIFY_AUTH_TOKEN" in capsys.readouterr().out


def test_the_token_never_appears_in_output(capsys, monkeypatch):
    calls = []
    monkeypatch.setattr(nr, "_get", lambda url, token: dict(RACE))
    monkeypatch.setattr(nr, "_post", lambda url, token: calls.append(url) or {"id": "b1"})
    monkeypatch.setattr(nr.time, "sleep", lambda s: None)
    rc = nr.main({"NETLIFY_AUTH_TOKEN": "secret-token-123", "TARGET_URL": "https://app.netlify.com/projects/x/deploys/6b2a", "FAILURES": "1"})
    out = capsys.readouterr().out
    assert rc == 0 and len(calls) == 1 and "secret-token-123" not in out and "#53" in out

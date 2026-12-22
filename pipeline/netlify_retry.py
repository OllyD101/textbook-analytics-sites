"""Rebuild a pull request's Netlify preview when it failed only because Netlify started too early.

Netlify starts a preview the moment a pull request opens, and sometimes asks GitHub for the pull request's code
a few seconds before GitHub has made it available ("git ref pull/53/head does not exist"). Run by
.github/workflows/netlify-retry.yml when Netlify reports a failed preview: it looks the deploy up, and for that
error only it waits a little and asks Netlify to build the same pull request and commit again. Any other failure
is left alone, and after a few tries on one commit it stops, so a real problem still shows.

Needs NETLIFY_AUTH_TOKEN (a Netlify personal access token, stored as a GitHub secret). Without it, does nothing.
The token is only ever sent to api.netlify.com and never printed.
"""
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

API = "https://api.netlify.com/api/v1"
RACE = re.compile(r"git ref pull/\d+/head does not exist", re.I)
MAX_TRIES = 2          # rebuilds per commit; the first failure plus two retries, then leave it


def deploy_id(target_url):
    m = re.search(r"/deploys/([0-9a-f]+)", target_url or "")
    return m.group(1) if m else None


def should_retry(deploy, earlier_failures):
    """earlier_failures: how many failed previews this commit has had, this one included."""
    return (deploy.get("state") == "error" and bool(deploy.get("review_id"))
            and bool(RACE.search(deploy.get("error_message") or "")) and earlier_failures <= MAX_TRIES)


def build_url(deploy):
    q = {"review_id": deploy["review_id"], "commit_sha": deploy.get("commit_ref") or "", "branch": deploy.get("branch") or ""}
    return f"{API}/sites/{deploy['site_id']}/builds?" + urllib.parse.urlencode({k: v for k, v in q.items() if v != ""})


def _get(url, token):
    req = urllib.request.Request(url, headers={"Authorization": f"Bearer {token}"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def _post(url, token):
    req = urllib.request.Request(url, data=b"", method="POST", headers={"Authorization": f"Bearer {token}"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def main(env):
    token = env.get("NETLIFY_AUTH_TOKEN") or ""
    if not token:
        print("No NETLIFY_AUTH_TOKEN secret, so the preview isn't retried. Add one to turn this on (see the workflow).")
        return 0
    did = deploy_id(env.get("TARGET_URL"))
    if not did:
        print("The status has no Netlify deploy link: nothing to do.")
        return 0
    try:
        deploy = _get(f"{API}/deploys/{did}", token)
    except Exception as e:   # never echo the request: it carries the token
        print(f"Couldn't look the deploy up ({type(e).__name__}).")
        return 0
    tries = int(env.get("FAILURES") or "1")
    if not should_retry(deploy, tries):
        print(f"Not retrying: {deploy.get('error_message') or deploy.get('state')} (failed {tries} time(s) on this commit).")
        return 0
    time.sleep(20)           # give GitHub a moment to make the pull request's code available
    try:
        b = _post(build_url(deploy), token)
    except Exception as e:
        print(f"Couldn't start the rebuild ({type(e).__name__}).")
        return 1
    print(f"Started a new preview for pull request #{deploy['review_id']} (build {b.get('id', '?')}).")
    return 0


if __name__ == "__main__":
    sys.exit(main(dict(os.environ)))

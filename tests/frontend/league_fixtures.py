"""Serves the saved league files in tests/frontend/fixtures/league in place of docs/league/."""
import pathlib

FIX = pathlib.Path(__file__).resolve().parent / "fixtures" / "league"


def serve_league(page, which="full", delay=None):
    """which: "full" (the saved files), "none" (no league data yet: every file 404s), "broken" (index fine, files fail).
    delay: {"2026-1st.json": ms} holds a file back, to test quick switching."""
    def handle(r):
        name = r.request.url.split("/league/")[-1].split("?")[0]
        if which == "none" or (which == "broken" and name != "index.json"):
            return r.fulfill(status=404 if which == "none" else 500, body="")
        p = FIX / name
        if not p.exists():
            return r.fulfill(status=404, body="")
        return r.fulfill(path=str(p), content_type="application/json")
    page.route("**/league/*.json*", handle)
    if delay:   # held back in the page, so the test can keep clicking meanwhile
        page.evaluate("""(d) => { const f = window.fetch; window.fetch = function(u, o) { const n = String(u).split('/league/').pop().split('?')[0];
            const p = f.call(this, u, o); return d[n] ? p.then(r => new Promise(ok => setTimeout(() => ok(r), d[n]))) : p; }; }""", delay)

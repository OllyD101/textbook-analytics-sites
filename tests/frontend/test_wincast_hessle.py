"""WinCast on Hessle's own live card."""
import json
from conftest import open_site


def test_hessle_live_card_shows_wincast(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    today = page.evaluate("() => new Date().toISOString()")
    row = {"key": "x|1st", "team": "1st", "opponent": "Welton", "home": True, "status": "live", "result": "", "max_overs": 45,
           "innings": [{"side": "Welton", "us": False, "runs": 231, "wkts": 10, "overs": "44.5", "card": [], "bowling": [], "batters": []},
                       {"side": "Hessle", "us": True, "runs": 187, "wkts": 6, "overs": "38.2", "card": [], "bowling": [], "batters": []}],
           "chase": {"need": 45, "balls_left": 46, "batting": "Hessle"}, "updated": today, "wc": {"us": 38, "them": 62}, "wch": [[300, 40]], "wcn": 578}

    def handle(r):
        u = r.request.url.replace("%7C", "|")
        body = [] if ("like.L" in u and "not.like" not in u) else [{"data": row, "updated_at": today}]
        r.fulfill(status=200, body=json.dumps(body), content_type="application/json",
                  headers={"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "GET, OPTIONS"})
    page.route("**/rest/v1/live_scores**", handle)
    page.evaluate("() => loadLiveScores()")
    page.wait_for_selector(".ls-card .wcb")
    assert page.get_attribute(".ls-card .wcb", "aria-label") == "WinCast: Hessle 38%, Welton 62%"
    assert errors == []

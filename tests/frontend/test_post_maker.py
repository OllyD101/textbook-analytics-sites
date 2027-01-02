"""The post maker (docs/posts.html): only the right person gets in, and a post says what the scorecard says.
Supabase is played by the test. The photos are drawn here too: no real player's photo belongs in this project.

    python3 -m pytest tests/frontend/test_post_maker.py -q
"""
import base64
import functools
import datetime
import json
import pathlib
import re
import struct
import time
import zlib

import pytest

from conftest import data_file

ROOT = pathlib.Path(__file__).resolve().parents[2]
SUPA = "https://jsnjgqhkicsyjvwvazah.supabase.co"
ME = {"id": "11111111-1111-1111-1111-111111111111", "aud": "authenticated", "role": "authenticated", "email": "me@example.com", "app_metadata": {}, "user_metadata": {}, "created_at": "2026-01-01T00:00:00Z"}
META = {"w": 700, "h": 1200, "top": 4, "head": 230, "cx": 350, "solid": 1200}
CORS = {"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "access-control-expose-headers": "*"}


@functools.lru_cache
def figure(background=(0, 0, 0, 0)):
    """A head and shoulders, 700 x 1200, as a PNG."""
    w, back, rows = 700, bytes(background), []
    for y in range(1200):
        half, col = (230 * max(0, 1 - ((y - 158) / 154) ** 2) ** .5 / 2, (200, 160, 135, 255)) if y < 300 else (55, (190, 150, 125, 255)) if y < 380 else (min(290, 170 + (y - 380)), (214, 214, 210, 255))
        half = int(half); rows.append(b"\0" + back * (w // 2 - half) + bytes(col) * (2 * half) + back * (w // 2 - half))
    chunk = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, 1200, 8, 6, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(b"".join(rows))) + chunk(b"IEND", b"")


def png_size(path): return struct.unpack(">II", pathlib.Path(path).read_bytes()[16:24])


def jwt():
    part = lambda o: base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip("=")
    return ".".join([part({"alg": "HS256", "typ": "JWT"}), part({"sub": ME["id"], "exp": int(time.time()) + 10 ** 8, "role": "authenticated"}), "x"])


def open_maker(browser, site_url, allowed=True, names=(), width=390, height=844, signed_in=True):
    c = browser.new_context(viewport={"width": width, "height": height}, accept_downloads=True); calls, rows = [], [{"name": n, "file": re.sub("[^a-z]+", "-", n.lower()) + ".png", "meta": dict(META), "updated_at": "2026-12-01T00:00:00Z"} for n in names]

    def supabase(r):
        u, m = r.request.url, r.request.method; calls.append((m, u.replace(SUPA, "").split("?")[0]))
        send = lambda body, status=200: r.fulfill(status=status, headers={**CORS, "content-type": "application/json"}, body=json.dumps(body))
        if m == "OPTIONS": return r.fulfill(status=200, headers=CORS)
        if "/auth/v1/token" in u:
            if r.request.post_data_json.get("password") != "right": return send({"error": "invalid_grant", "error_description": "Invalid login credentials"}, 400)
            return send({"access_token": jwt(), "refresh_token": "r", "token_type": "bearer", "expires_in": 10 ** 8, "expires_at": int(time.time()) + 10 ** 8, "user": ME})
        if "/auth/v1/" in u: return send(ME)
        if "/rpc/post_maker_ok" in u: return send(allowed)
        if "/rest/v1/post_photos" in u:
            if m == "GET": return send(rows if allowed else [])
            if m == "DELETE": rows[:] = [x for x in rows if x["name"] not in re.sub(r"%20|\+", " ", u)]; return send([], 200)
            new = r.request.post_data_json; rows[:] = [x for x in rows if x["name"] != new["name"]] + [new]; return send([], 201)
        if "/storage/v1/object/" in u:
            if m == "GET": return r.fulfill(status=200, headers={**CORS, "content-type": "image/png"}, body=figure())
            return send({"Key": "x", "path": "x", "Id": "x"})
        return send({}, 404)
    c.route("**/*", lambda r: supabase(r) if r.request.url.startswith(SUPA) else r.continue_() if r.request.url.startswith((site_url, "blob:", "data:")) else r.abort())
    p = c.new_page(); errs = []; p.on("pageerror", lambda e: errs.append(str(e))); p.on("console", lambda m: errs.append(m.text) if "Content Security" in m.text else None)
    p.goto(site_url + "/posts.html"); p.wait_for_selector("input[type=email]")
    if signed_in:
        p.fill("input[type=email]", ME["email"]); p.fill("input[type=password]", "right"); p.click("form .big")
    return p, calls, errs, rows


def everyone(p): return p.evaluate("[...new Set(S.data.batting.filter(b => b.k8 >= '2026').map(b => b.k5))]")


NAMES = ["Jonny Leighton", "Adnan Khan", "James Adams", "Tariq Mehmood", "Ethan Chappell"]


def to_week(p, title):
    p.wait_for_selector(".games"); p.evaluate("t => { S.week = S.weeks.findIndex(w => weekendTitle(w) === t); step(0); }", title); p.wait_for_selector(f".week b:text-is('{title}')")


def test_nothing_but_a_sign_in_without_an_account(browser, site_url):
    p, calls, errs, _ = open_maker(browser, site_url, signed_in=False)
    assert p.locator(".games, .game, #photosBtn:visible").count() == 0 and not [c for c in calls if "post_photos" in c[1] or "storage" in c[1]]
    p.fill("input[type=email]", "me@example.com"); p.fill("input[type=password]", "wrong"); p.click("form .big")
    p.wait_for_selector("[role=alert]:text('match an account')"); assert p.locator(".games").count() == 0 and errs == []


def test_another_account_is_turned_away_before_any_photo_is_asked_for(browser, site_url):
    p, calls, errs, _ = open_maker(browser, site_url, allowed=False, names=NAMES)
    p.wait_for_selector("h1:text('This page is private')")
    assert not [c for c in calls if "post_photos" in c[1] or "storage" in c[1]] and p.locator("#photosBtn:visible, .game").count() == 0 and errs == []


def test_the_page_is_unlisted():
    page = (ROOT / "docs/posts.html").read_text()
    assert 'name="robots" content="noindex, nofollow"' in page and "'unsafe-inline'" not in re.search(r"script-src[^;]*", page)[0]
    for f in [*(ROOT / "frontend/src").glob("*"), ROOT / "docs/cards.html", ROOT / "docs/privacy.html"]:
        assert "posts.html" not in f.read_text(encoding="utf-8"), f


@pytest.mark.parametrize("allowed", [True, False])
def test_fantasy_shows_the_button_to_one_person(browser, site_url, allowed):
    c = browser.new_context(viewport={"width": 390, "height": 844}, service_workers="block"); errs, asked = [], []

    def supabase(r):
        u = r.request.url; send = lambda body, status=200: r.fulfill(status=status, headers={**CORS, "content-type": "application/json"}, body=json.dumps(body))
        if r.request.method == "OPTIONS": return r.fulfill(status=200, headers=CORS)
        if "/auth/v1/token" in u: return send({"access_token": jwt(), "refresh_token": "r", "token_type": "bearer", "expires_in": 10 ** 8, "expires_at": int(time.time()) + 10 ** 8, "user": ME})
        if "post_maker_ok" in u: asked.append(1); return send(allowed)
        if "fantasy_managers" in u: row = {"user_id": ME["id"], "team_name": "Test Team", "manager_name": "Me"}; return send(row if "pgrst.object" in (r.request.headers.get("accept") or "") else [row])
        return send([])
    c.route("**/*", lambda r: supabase(r) if r.request.url.startswith(SUPA) else r.continue_() if r.request.url.startswith((site_url, "blob:", "data:")) else r.abort())
    p = c.new_page(); p.on("pageerror", lambda e: errs.append(str(e))); p.goto(site_url + "/fantasy.html"); p.wait_for_selector(".login")
    p.evaluate("async () => { S.session = { id: '%s', email: 'me@example.com' }; S.manager = { user_id: S.session.id, team_name: 'Test Team', manager_name: 'Me' }; render(); }" % ME["id"])
    assert p.locator("[href='posts.html']").count() == 0 and asked == []
    p.click("#more-btn"); p.wait_for_selector(".moreitem[href='privacy.html']"); link = p.locator(".moreitem[href='posts.html']")
    if allowed: link.wait_for(); link.click(); p.wait_for_url("**/posts.html")
    else: p.wait_for_timeout(600); assert asked and link.count() == 0
    assert errs == []


def test_no_player_photos_in_the_project():
    for f in (ROOT / "docs/posts/img").iterdir(): assert re.match(r"(dusk-[rbgl]-(one|two|three)|white|table|bridge)-(post|story)\.webp$|table-letters\.webp$|wall-[rbg]\.webp$|home-[rbg]-(post|story)\.webp$|(home|road)-words\.webp$|hamers-(dark|white)\.webp$|crest\.webp$", f.name), f


def test_the_weekend_and_a_result(browser, site_url):
    p, _, errs, _ = open_maker(browser, site_url, names=NAMES); to_week(p, "22 and 23 August 2026")
    first, second = p.locator(".game").nth(0), p.locator(".game").nth(1)
    assert "1st XI v Brandesburton" in first.inner_text() and "Won by 5 wickets" in first.inner_text() and "Won by 44 runs" in second.inner_text()
    assert "Add a photo of Aamir" in second.inner_text()           # the Man of the Match has none yet
    p.locator('.thumb canvas').nth(2).wait_for()
    first.locator(".thumb").first.click(); p.wait_for_selector(".paper:not(.busy) canvas"); p.wait_for_selector(".acts .big:visible:enabled")
    assert p.locator(".row b").all_inner_texts() == ["Jonny Leighton", "Adnan Khan"]
    assert p.locator(".field input").evaluate_all("a => a.map(i => i.value)") == ["5 for 44", "85 not out", "by 5 wickets", "v Brandesburton, 22 August"]
    with p.expect_download() as got: p.locator('.acts .big:visible').click()
    assert got.value.suggested_filename == "hessle-1st-brandesburton-2026-08-22-result.png" and png_size(got.value.path()) == (1080, 1350)
    p.click("button:text-is('Story')"); p.wait_for_selector(".paper.story:not(.busy) canvas"); p.wait_for_selector(".acts .big:visible:enabled")
    with p.expect_download() as got: p.locator('.acts .big:visible').click()
    assert png_size(got.value.path()) == (1080, 1920)
    p.go_back(); p.wait_for_selector(".games"); assert errs == []


def test_wording_can_be_changed_and_put_back(browser, site_url):
    p, _, errs, _ = open_maker(browser, site_url, names=NAMES); to_week(p, "22 and 23 August 2026"); p.locator(".thumb").first.click(); p.wait_for_selector(".paper:not(.busy) canvas")
    before = p.evaluate("document.querySelector('.paper canvas').toDataURL()"); p.locator(".field input").nth(2).fill("<b>by 5</b> wickets, DLS"); p.wait_for_selector(".paper.busy"); p.wait_for_selector(".paper:not(.busy) canvas")
    assert p.evaluate("document.querySelector('.paper canvas').toDataURL()") != before and p.evaluate("spec(draft(S.post)).by") == "<b>by 5</b> wickets, DLS"
    p.click("button:text-is('One')"); assert p.locator(".row b").count() == 1; p.click("button:has-text('Put the wording back')")
    assert p.evaluate("spec(draft(S.post)).by") == "by 5 wickets" and errs == []


def test_man_of_the_match_fits_what_he_did(browser, site_url):
    p, _, errs, _ = open_maker(browser, site_url, names=NAMES); to_week(p, "22 and 23 August 2026"); p.locator(".game").first.locator(".thumb").nth(1).click(); p.wait_for_selector(".paper:not(.busy) canvas")
    d = p.locator(".designs button"); assert [d.nth(i).is_enabled() for i in range(4)] == [True, True, False, False] and d.first.get_attribute("aria-pressed") == "true"
    assert p.locator(".field input").evaluate_all("a => a.map(i => i.value)") == ["5 for 44", "Hessle won by 5 wickets", "The red lines are his wickets"]
    p.click(".row .pill"); p.locator("dialog .pick", has_text="Adnan Khan").click(); p.wait_for_selector(".row b:text('Adnan Khan')")
    assert p.locator(".designs [aria-pressed=true]").inner_text().startswith(("Sixes", "Ring")) and p.evaluate("spec(draft(S.post)).notOut") is True and errs == []


def test_adding_a_photo(browser, site_url, tmp_path):
    p, calls, errs, rows = open_maker(browser, site_url, names=NAMES); to_week(p, "22 and 23 August 2026"); p.click("button:has-text('Add a photo of Aamir')")
    assert "never one of anyone under 18" in p.locator("dialog .note").inner_text()
    solid, cut = tmp_path / "a.png", tmp_path / "b.png"; solid.write_bytes(figure((90, 140, 90, 255))); cut.write_bytes(figure())
    p.set_input_files("dialog input[type=file]", str(solid)); p.wait_for_selector("dialog .note:text('still has its background')"); assert not [c for c in calls if c[0] == "POST" and "storage" in c[1]]
    p.set_input_files("dialog input[type=file]", str(cut)); p.click("dialog button:text-is('Save photo')"); p.wait_for_selector("#said :text('photo is saved')")
    new = next(r for r in rows if r["name"] == "Aamir Farooq"); assert new["file"].startswith("aamir-farooq.") and abs(new["meta"]["head"] - 230) < 25 and abs(new["meta"]["cx"] - 290) < 12
    p.locator('.thumb canvas').nth(3).wait_for(); assert errs == []


def open_post(p, id):
    p.wait_for_selector(".games, .edit"); p.evaluate("id => go({ screen: 'edit', post: id })", id); p.wait_for_selector(".acts .big:visible:enabled")


def test_a_caption_to_copy(browser, site_url):
    p, _, errs, _ = open_maker(browser, site_url, names=NAMES); p.context.grant_permissions(["clipboard-read", "clipboard-write"]); open_post(p, "result|2026-08-22|1st|Brandesburton CC"); cap = p.locator("textarea")
    assert cap.input_value() == "Hessle 1st XI won by 5 wickets v Brandesburton.\nHessle 178/5, Brandesburton 176/9.\n\nJonny Leighton 5 for 44\nAdnan Khan 85 not out"
    p.locator("label:has-text('Won or lost by') input").fill("by 5 wickets on DLS"); assert "won by 5 wickets on DLS v" in cap.input_value()      # follows the wording
    cap.fill(cap.input_value() + "\n\nWhat a day."); p.click("[aria-label='Swap Adnan Khan']"); p.locator("#sheet .pick", has_text="James Adams").click()
    assert cap.input_value().endswith("What a day.") and "James Adams" in cap.input_value() and "Adnan Khan" not in cap.input_value()                # his own words stay, the player changes
    p.click("button:text-is('Copy caption')"); p.wait_for_selector("#said :text('Caption copied')"); assert p.evaluate("navigator.clipboard.readText()") == cap.input_value()
    p.reload(); p.wait_for_selector(".acts .big:visible:enabled"); assert cap.input_value().endswith("What a day."); p.click("button:has-text('Put the wording back')"); assert "What a day" not in cap.input_value() and errs == []


def test_every_post_has_a_caption(browser, site_url):
    p, _, errs, _ = open_maker(browser, site_url, names=NAMES); p.wait_for_selector(".games"); p.evaluate("getStands()")
    bad = p.evaluate("""() => { const bad = [], look = id => { const d = draft(id); if (missing(d)) return; const t = captionFor(d, spec(d), d.kind === 'result' && rained(d.m)); if (!t || /undefined|null|NaN|\\.\\.|  |\u2013|\u2014/.test(t)) bad.push([id, t]); };
      for (const w of S.weeks.slice(-60)) { look('week|' + w.key); for (const m of w.games) { const id = gameId(m); if (m.off) { look('off|' + id); continue; } if (!outcome(m).word) continue; look('result|' + id); look('motm|' + id); for (const q of hauls(performers(S.data, m))) look('five|' + id + '|' + q.name); } }
      for (const e of S.miles.hit.slice(-40)) look('mile|' + mileId(e)); for (const xi of ['1st', '2nd', '3rd']) look('table|2026|' + xi); for (const k of ['runs', 'wickets']) look('season|' + seasons(S.data, '2026', k)[0].name + '|' + k + '|2026'); look('off|own'); return bad.slice(0, 5); }""")
    assert bad == [] and errs == []


def test_a_rain_reduced_game(browser, site_url):
    """A side that won with fewer runs must have had its target cut, so the post says so. He can turn it on or off."""
    p, _, errs, _ = open_maker(browser, site_url, names=NAMES); open_post(p, "result|2023-09-09|1st|Sutton"); box = p.locator(".check input"); game = p.locator("label:has-text('Game') input[type=text]")
    assert box.is_checked() and game.input_value().endswith(", rain-reduced") and "Rain-reduced." in p.locator("textarea").input_value()
    box.uncheck(); assert "rain" not in game.input_value().lower() and "Rain" not in p.locator("textarea").input_value()
    assert p.evaluate("S.data.matches.filter(m => m.k8 > '2019' && shortened(m)).length") == 3
    open_post(p, "result|2026-08-22|1st|Brandesburton CC"); assert not box.is_checked(); box.check(); assert game.input_value() == "v Brandesburton, 22 August, rain-reduced"
    assert p.evaluate("spec(draft('week|' + S.weeks.find(w => w.games.some(m => m.k8 === '2026-08-22')).key)).games[0].where") == "v Brandesburton, rain-reduced" and errs == []


def test_post_and_story_together_and_the_posted_tick(browser, site_url):
    p, _, errs, _ = open_maker(browser, site_url, names=NAMES); to_week(p, "22 and 23 August 2026"); p.locator(".thumb").first.click(); p.wait_for_selector(".acts .big:visible:enabled"); got = []; p.on("download", lambda d: got.append(d))
    p.click("button:text-is('Save Post and Story')"); p.wait_for_selector("#said :text('are in your downloads')"); assert [g.suggested_filename[-16:] for g in got] == ["08-22-result.png", "result-story.png"] and [png_size(g.path()) for g in got] == [(1080, 1350), (1080, 1920)]
    p.click("button:has-text('Mark as posted')"); p.go_back(); p.wait_for_selector(".games"); assert p.locator(".thumb .done").count() == 1 and "Posted" in p.locator(".thumb").first.inner_text()
    p.reload(); p.wait_for_selector(".thumb .done"); p.locator(".thumb").first.click(); p.click(".acts [aria-pressed=true]"); p.go_back(); p.wait_for_selector(".games"); assert p.locator(".thumb .done").count() == 0 and errs == []


def test_a_phone_shares_both_in_one_go(browser, site_url):
    p, _, errs, _ = open_maker(browser, site_url, names=NAMES); p.wait_for_selector(".games")
    p.evaluate("() => { window.sent = []; let first = true; navigator.canShare = () => true; navigator.share = async d => { if (d.files.length > 1 && first) { first = false; throw new DOMException('too slow', 'NotAllowedError'); } sent.push(d.files.map(f => f.name)); }; }")
    open_post(p, "result|2026-08-22|1st|Brandesburton CC"); p.click("button:text-is('Share Post and Story')"); p.click("button:text-is('Ready. Tap to share both')"); p.wait_for_selector(".acts [aria-pressed=true]:has-text('Posted')")
    assert p.evaluate("sent") == [["hessle-1st-brandesburton-2026-08-22-result.png", "hessle-1st-brandesburton-2026-08-22-result-story.png"]] and errs == []


def test_milestones(browser, site_url):
    p, _, errs, _ = open_maker(browser, site_url, names=["Jason Kemp", "Adnan Khan"]); to_week(p, "15 and 16 August 2026"); box = p.locator(".game", has_text="Milestones")
    assert "Adnan Khan, 50 games" in box.inner_text() and "Jason Kemp, 1,000 runs" in box.inner_text() and "Add a photo of Harvey" in box.inner_text()
    box.locator(".thumb", has_text="Jason Kemp").click(); p.wait_for_selector(".paper:not(.busy) canvas")
    assert p.locator(".field input").evaluate_all("a => a.map(i => i.value)") == ["1,000", "RUNS", "Reached with 103 not out v Kirkella, 16 August"]
    p.click("button:text-is('Story')"); p.wait_for_selector(".paper.story:not(.busy) canvas"); p.wait_for_selector(".acts .big:visible:enabled")
    with p.expect_download() as got: p.locator('.acts .big:visible').click()
    assert got.value.suggested_filename == "hessle-jason-kemp-1000-runs-story.png" and png_size(got.value.path()) == (1080, 1920) and errs == []


def test_milestones_count_like_the_site(browser, site_url):
    """Games, runs, wickets and catches are the ones on the players' own pages."""
    from conftest import open_site
    p, _, errs, _ = open_maker(browser, site_url); p.wait_for_selector(".games"); ours = p.evaluate("S.miles.now")
    q, _ = open_site(browser, site_url)
    games = q.evaluate("() => { const g = gamesByPlayer(), o = {}; for (const n in g) o[n] = Object.keys(g[n]).length; return o; }")
    sums = q.evaluate("""() => { const o = {}, add = (n, k, v) => { if (!n || typeof v !== 'number') return; (o[n] = o[n] || { runs: 0, wickets: 0, catches: 0 })[k] += v; };
      CRICKET_DATA.batting.forEach(r => add(r.Batter, 'runs', r.Runs)); CRICKET_DATA.bowling.forEach(r => add(r.Bowler, 'wickets', r.Wickets)); getSqFieldingRows().forEach(r => { if (/^caught$/i.test(r.Dismissal)) add(r.Fielder, 'catches', 1); }); return o; }""")
    assert len(games) > 200 and {n: t["games"] for n, t in ours.items()} == games
    for n, t in sums.items():
        if n in ours: assert {k: ours[n][k] for k in t} == t, n
    assert errs == []


def test_league_tables(browser, site_url):
    p, _, errs, _ = open_maker(browser, site_url, names=NAMES); to_week(p, "12 and 13 September 2026"); box = p.locator(".game", has_text="League tables")
    assert "How 2026 finished." in box.inner_text() and box.locator(".thumb").count() == 3; box.locator(".thumb").first.click(); p.wait_for_selector(".paper:not(.busy) canvas")
    table = json.loads(data_file("league.json").read_text())["history"]["2026"]["1st"]["rows"]; us = next(r for r in table if r["isHessle"])
    assert p.evaluate("spec(draft(S.post)).rows.map(r => [r.pos, r.P, r.W, r.L, r.pts])") == [[r["pos"], r["P"], r["W"], r["L"], r["pts"]] for r in table]
    assert p.locator(".field input").input_value() == "Division 1 Holderness, final table"; p.click("button:text-is('Bridge')"); p.wait_for_selector(".paper:not(.busy) canvas")
    assert p.locator(".field input").evaluate_all("a => a.map(i => i.value)") == ["FINISHED", "FOURTH", f"{us['pts']} points.", "Four behind Driffield Town, eight behind Beverley Town."]
    p.go_back(); to_week(p, "22 and 23 August 2026"); assert p.locator(".game", has_text="League tables").count() == 0 and errs == []   # that weekend's table isn't kept


def test_a_table_in_the_middle_of_a_season(browser, site_url):
    p, _, errs, _ = open_maker(browser, site_url); p.wait_for_selector(".games")
    got = p.evaluate("""() => { const row = (pos, short, P, pts, rem, isHessle) => ({ pos, short, P, W: 1, L: 1, pts, rem, isHessle }), lg = us => ({ history: { 2027: { '1st': { division_name: 'Division 1', rows: us } } } });
      const go = rows => tableSpec(leagueTable(lg(rows), '2027', '1st'));
      const mid = go([row(1, 'A CC', 1, 20, 5), row(2, 'Hessle', 1, 12, 5, true), row(3, 'B CC', 1, 12, 5)]), top = go([row(1, 'Hessle', 6, 60, 5, true), row(2, 'Sutton', 6, 60, 5)]), tied = go([row(1, 'A CC', 6, 60, 0), row(2, 'B CC', 6, 60, 0), row(3, 'Hessle', 6, 54, 0, true)]);
      return [mid.head, mid.caption, mid.gap, top.gap, top.word, tied.gap, leagueTable(lg([row(1, 'Hessle', 0, 0, 22, true)]), '2027', '1st')]; }""")
    assert got == ["AFTER 1 GAME", "Division 1, after 1 game", "Eight behind A.", "Level with Sutton-on-Hull.", "FIRST", "Six behind B and A.", None] and errs == []


def fields(p): return p.locator(".field input").evaluate_all("a => a.map(i => i.value)")


def test_the_weekend_round_up(browser, site_url):
    p, _, errs, _ = open_maker(browser, site_url, names=["Joel Connell", "Sam Asquith"]); to_week(p, "12 and 13 September 2026")
    p.locator(".thumb", has_text="Round-up").click(); p.wait_for_selector(".paper:not(.busy) canvas"); p.wait_for_selector(".acts .big:visible:enabled")
    s = p.evaluate("spec(draft(S.post))"); assert [(g["xi"], g["word"], g["us"], g["them"], g["name"], g["short"]) for g in s["games"]] == [("1st", "Won", "134/5", "133", "Joel Connell", "3 for 34"), ("2nd", "Won", "113/8", "112/9", "Sam Asquith", "5 for 17"), ("3rd", "Lost", "111", "112/5", "", "")]
    assert "Nobody in this game has a photo" in p.locator(".tools").inner_text()     # his band is the ground on its own
    assert fields(p) == ["THE WEEKEND", "12 and 13 September", "by 5 wickets", "by 2 wickets", "by 5 wickets", "2 won, 1 lost"]
    with p.expect_download() as got: p.locator('.acts .big:visible').click()
    assert got.value.suggested_filename == "hessle-weekend-2026-09-12.png" and png_size(got.value.path()) == (1080, 1350)
    p.click("button:text-is('Story')"); p.wait_for_selector(".paper.story:not(.busy) canvas"); p.click("[aria-label='Add someone from the 3rd XI']"); assert p.locator("#sheet .pick").count() > 3 and errs == []


def test_five_wickets(browser, site_url):
    p, _, errs, _ = open_maker(browser, site_url, names=["Sam Asquith", "Jonny Leighton"]); to_week(p, "12 and 13 September 2026"); assert p.locator(".thumb", has_text="5 for").count() == 1
    p.locator(".thumb", has_text="Asquith, 5 for 17").click(); p.wait_for_selector(".paper:not(.busy) canvas"); assert fields(p) == ["Five", "5 for 17 from 5.4 overs", "His first five-wicket haul for Hessle"]
    # the records before 2017 have gaps, so nobody from then is given a count
    p.go_back(); to_week(p, "22 and 23 August 2026"); p.locator(".thumb", has_text="Leighton, 5 for 44").click(); p.wait_for_selector(".paper:not(.busy) canvas"); assert fields(p)[2] == "Hessle won by 5 wickets" and errs == []


def test_a_match_off(browser, site_url):
    p, _, errs, _ = open_maker(browser, site_url); to_week(p, "29 August 2026"); box = p.locator(".game", has_text="Hull Strikers")
    assert "Match off" in box.inner_text() and box.locator(".thumb").count() == 1 and "1 off" in p.locator(".week").inner_text(); box.locator(".thumb").click(); p.wait_for_selector(".paper:not(.busy) canvas")
    s = p.evaluate("spec(draft(S.post))"); assert (s["sub"], s["day"], s["opp"]) == ("at Hull Strikers, 29 August", "Saturday 29 August", "Hull Strikers"); p.go_back()
    p.wait_for_selector(".games"); p.evaluate("() => { S.week = S.weeks.length - 1; step(0); }"); p.click("text=Make a match off post"); p.wait_for_selector(".paper:not(.busy) canvas")
    p.click("button:text-is('2nd XI')"); p.click("button:text-is('Away')"); p.fill("label:has-text('Opponent') input", "Swanland"); p.fill("input[type=date]", "2027-05-08"); p.wait_for_timeout(500); p.wait_for_selector(".acts .big:visible:enabled")
    s = p.evaluate("spec(draft(S.post))"); assert (s["xi"], s["sub"], s["day"], s["line"]) == ("2nd", "at Swanland, 8 May", "Saturday 8 May", "Called off")
    with p.expect_download() as got: p.locator('.acts .big:visible').click()
    assert got.value.suggested_filename == "hessle-2nd-swanland-2027-05-08-match-off.png" and errs == []


def test_a_tie(browser, site_url):
    p, _, errs, _ = open_maker(browser, site_url, names=["Salman Malik"]); to_week(p, "30 and 31 May 2026"); p.locator(".game", has_text="v Walkington").locator(".thumb").first.click(); p.wait_for_selector(".paper:not(.busy) canvas")
    s = p.evaluate("spec(draft(S.post))"); assert (s["word"], s["by"], s["us"], s["them"]) == ("Tied", "218 each", "218/7", "218/7") and errs == []


def test_a_season(browser, site_url):
    p, _, errs, _ = open_maker(browser, site_url, names=["Jonny Leighton", "Adnan Khan"]); to_week(p, "12 and 13 September 2026"); box = p.locator(".game", has_text="The 2026 season")
    bat = [b for b in json.loads(data_file("data.json").read_text())["batting"] if b["k8"] >= "2026" and b["k5"] == "Adnan Khan" and isinstance(b["k28"], (int, float))]; runs = sum(b["k28"] for b in bat)
    assert f"Adnan Khan, {runs} runs" in box.inner_text() and "Jonny Leighton, 43 wickets" in box.inner_text() and box.locator(".thumb").count() == 4
    box.locator(".thumb", has_text="Jonny Leighton").click(); p.wait_for_selector(".paper:not(.busy) canvas"); p.wait_for_selector(".acts .big:visible:enabled")
    assert fields(p) == ["43", "wickets", "18 games, 2026", "17.8 average", "best 6 for 42", "One dot a wicket, one line a game", "Red: five or more. Hollow: none"] and p.evaluate("spec(draft(S.post)).marks.reduce((t, m) => t + m.n, 0)") == 43
    with p.expect_download() as got: p.locator('.acts .big:visible').click()
    assert got.value.suggested_filename == "hessle-jonny-leighton-2026-wickets.png" and png_size(got.value.path()) == (1080, 1350)
    p.click("button:text-is('Story')"); p.wait_for_selector(".paper.story:not(.busy) canvas"); p.go_back(); p.wait_for_selector(".games")
    p.click("text=Choose someone else"); p.locator("#sheet .pick", has_text="Adnan Khan").click(); p.wait_for_selector(".paper:not(.busy) canvas")
    s = p.evaluate("spec(draft(S.post))"); assert s["figure"] == str(runs) and len(s["marks"]) == len(bat) and s["l2"] == "Red is 50 or more"
    p.go_back(); to_week(p, "22 and 23 August 2026"); assert p.locator(".game", has_text="The 2026 season").count() == 0 and errs == []
    assert p.evaluate("""() => ['2017','2018','2019','2020','2021','2022','2023','2024','2025','2026'].flatMap(y => ['runs', 'wickets'].flatMap(k => seasons(S.data, y, k))).filter(p => /undefined|NaN|null|Infinity/.test(JSON.stringify(seasonSpec(p)))).length""") == 0


def add_game(p, xi, opp, away, date, time=""):
    p.click("text=Add a game"); p.click(f"#sheet button:text-is('{xi} XI')"); p.fill("#sheet label:has-text('Opponent') input", opp); p.click(f"#sheet button:text-is('{'Away' if away else 'Home'}')"); p.fill("#sheet input[type=date]", date)
    if time: p.fill("#sheet input[type=time]", time)
    p.click("#sheet button:has-text('Save the game')")


@pytest.mark.parametrize("batters", [True, False])
def test_before_the_game(browser, site_url, batters):
    sat = datetime.date.today() + datetime.timedelta((5 - datetime.date.today().weekday()) % 7 + 7); sun = sat + datetime.timedelta(1); long = lambda d: f"{d:%A} {d.day} {d:%B}"
    p, calls, errs, _ = open_maker(browser, site_url); p.wait_for_selector(".games"); box = p.locator(".game", has_text="Before the game")
    if not batters: p.route(SUPA + "/storage/v1/object/**", lambda r: r.fulfill(status=400, headers={**CORS, "content-type": "application/json"}, body='{"error":"not_found"}'))
    assert "Add the next games" in box.inner_text(); add_game(p, "1st", "", False, sat.isoformat()); assert "Who are they playing?" in p.locator("#sheet").inner_text(); p.click("#sheet button:text-is('Close')")
    add_game(p, "1st", "Beverley Town", False, sat.isoformat(), "13:00"); add_game(p, "3rd", "Hensall", True, sun.isoformat(), "12:30"); box.locator(".thumb canvas").nth(2).wait_for(); assert box.locator(".thumb").count() == 3 and p.evaluate("Object.keys(S.thumbs).filter(k => /^ahead/.test(k)).length") == 1
    add_game(p, "2nd", "Swanland", True, (sat + datetime.timedelta(14)).isoformat()); assert "a different weekend" in p.locator("#sheet").inner_text(); p.click("#sheet button:text-is('Close')")
    def see(name): box.locator(".thumb", has_text=name).click(); p.wait_for_selector(".paper:not(.busy) canvas"); p.wait_for_selector(".acts .big:visible:enabled"); return p.evaluate("spec(draft(S.post))")
    s = see("This weekend"); assert s["games"] == [{"xi": "1st", "opp": "Beverley Town", "when": f"Sat {sat.day}, home, 1pm"}, {"xi": "3rd", "opp": "Hensall", "when": f"Sun {sun.day}, away, 12.30pm"}]; p.go_back()
    s = see("1st XI v Beverley"); assert (s["away"], s["line"], s["ground"]) == (False, long(sat) + ", 1pm", None); p.go_back()
    s = see("3rd XI at Hensall"); assert (s["away"], s["line"], s["ground"]) == (True, f"3rd XI, {long(sun)}, 12.30pm", [53.7, -1.11])
    with p.expect_download() as got: p.locator('.acts .big:visible').click()
    assert got.value.suggested_filename == f"hessle-3rd-hensall-{sun}-matchday.png" and png_size(got.value.path()) == (1080, 1350)
    p.click("button:text-is('Story')"); p.wait_for_selector(".paper.story:not(.busy) canvas"); p.reload(); p.wait_for_selector(".paper.story:not(.busy) canvas, .paper:not(.busy) canvas"); p.go_back(); p.wait_for_selector(".games"); assert "3rd XI at Hensall" in box.inner_text()      # still there next time
    add_game(p, "1st", "Beverley Town", False, sat.isoformat()); assert "already there" in p.locator("#sheet").inner_text(); p.click("#sheet button:text-is('Close')")
    p.click("[aria-label='Change the 3rd XI game']"); p.click("text=Remove it"); assert "Hensall" not in box.inner_text() and errs == []


def test_fixtures_come_from_the_file(browser, site_url):
    p, _, errs, _ = open_maker(browser, site_url); p.wait_for_selector(".games")
    got = p.evaluate(r"""() => comingUp(parseFixtures('\uFEFFDate,XI,Opponent,Home/Away,Time\r\n08/05/2027,2nd XI,Swanland,A,12:30\r\n2027-05-09,3rd,"Hensall CC",Home,\r\n01/05/2027,1st,Old Game,H,13:00\r\n15/05/2027,1st,Later,H,\r\nrubbish\r\n'), '2027-05-02').map(g => [g.k33, g.k8, g.k22, g.k13, g.time, matchSpec(g).line])""")
    assert got == [["2nd", "2027-05-08", "Swanland", "Away", "12:30", "2nd XI, Saturday 8 May, 12.30pm"], ["3rd", "2027-05-09", "Hensall CC", "Home", "", "Sunday 9 May"]]
    # every club's ground is the one on the site's weather
    want = json.loads(re.search(r"WX_GROUNDS = (\{.*?\});", (ROOT / "frontend/src/292-weather.js").read_text())[1]); assert p.evaluate("GROUNDS") == want and errs == []


def test_the_big_moments(browser, site_url):
    p, _, errs, _ = open_maker(browser, site_url, names=["Adnan Khan", "James Adams", "Alex Waterson"]); to_week(p, "15 and 16 August 2026"); box = p.locator(".game", has_text="1st XI at Driffield Town"); box.locator(".thumb", has_text="Stand of 117").wait_for()
    assert all(t in box.inner_text() for t in ["Khan, 116", "Adams, 101", "How we made 400"]) and "in a row" not in box.inner_text()
    def see(name): box.locator(".thumb", has_text=name).click(); p.wait_for_selector(".paper:not(.busy) canvas"); p.wait_for_selector(".acts .big:visible:enabled"); return p.evaluate("spec(draft(S.post))")
    s = see("Khan, 116"); assert (s["word"], s["under"], s["stats"], s["line"]) == ("116", "runs", [[69, "balls"], [13, "fours"], [5, "sixes"]], "Hessle won by 172 runs"); p.go_back()
    s = see("Stand of 117"); assert [x["name"] for x in s["people"]] == ["Adnan Khan", "Alex Waterson"] and (s["stand"], s["line"]) == ("fifth-wicket stand", "in a total of 400 for 8"); p.click("button:text-is('Story')"); p.wait_for_selector(".paper.story:not(.busy) canvas"); p.click("button:text-is('Post')"); p.go_back()
    s = see("How we made 400"); assert sum(x["runs"] for x in s["stands"]) == 400 and [x["who"] for x in s["stands"] if x["hi"]] == ["Adams, Khan", "Khan, A Waterson"] and s["total"] == "400 FOR 8"
    with p.expect_download() as got: p.locator('.acts .big:visible').click()
    assert got.value.suggested_filename == "hessle-1st-2026-08-15-how-we-made-it.png" and png_size(got.value.path()) == (1080, 1350); p.go_back()
    to_week(p, "12 and 13 September 2026"); box = p.locator(".game", has_text="1st XI v Beverley Town"); s = see("Five in a row"); assert [w["opp"] for w in s["wins"]] == ["Cherry Burton", "Driffield Town", "Brandesburton", "Sutton-on-Hull", "Beverley Town"] and sum(g["hi"] for g in s["games"]) == 5 and errs == []
    bad = p.evaluate("""() => { const bad = []; let n = 0; for (const m of S.data.matches.filter(m => m.k8 > '2017')) { const st = S.stands[gameId(m)] || [], b = bigStand(st), r = winningRun(S.data, m), all = [b && standSpec(m, b), madeIt(m, st) && madeSpec(m, st), r.n > 2 && runSpec(m, r), ...performers(S.data, m).filter(p => p.runs >= 100).map(p => hundredSpec(S.data, m, p))].filter(Boolean); n += all.length; if (all.some(s => /undefined|NaN|null/.test(JSON.stringify(s)))) bad.push(gameId(m)); } return [n > 50, bad]; }""")
    assert bad == [True, []]


SIZES = """async () => { const real = text, small = []; let now = ''; window.text = function (c, t, o) { const r = real(c, t, o), k = c.getTransform(), up = Math.hypot(k.c, k.d) / .1; if (!o.script && o.face !== 'Anton' && o.color !== 'transparent' && String(t).trim() && r.size * up < 27.4) small.push([now, String(t), Math.round(r.size * up * 10) / 10]); return r; };
  for (const w of S.weeks.filter(w => w.key > '2026')) { S.week = S.weeks.indexOf(w); home(); thumbRun++; } const made = Object.keys(S.drafts).filter(id => !missing(draft(id)) && draft(id).people.every(n => !n || Store.has(n)));
  for (const id of made) for (const story of [false, true]) { now = id + (story ? ' Story' : ''); await render(draft(id), story, .1); } window.text = real; return [made.length, small]; }"""


def test_nothing_on_a_post_is_too_small_to_read(browser, site_url):
    p, _, errs, rows = open_maker(browser, site_url); p.wait_for_selector(".games"); rows += [{"name": n, "file": "x.png", "meta": dict(META), "updated_at": "2026-12-01T00:00:00Z"} for n in everyone(p)]; p.reload(); p.wait_for_selector(".games")
    while not p.evaluate("!!S.stands"): p.wait_for_timeout(100)
    made, small = p.evaluate(SIZES); assert made > 120 and small == [] and errs == []


def test_a_sponsor_behind_a_teammate_is_hidden(browser, site_url):
    p, _, errs, _ = open_maker(browser, site_url, signed_in=False)
    got = p.evaluate("""() => { const c = canvas(400, 900), x = c.getContext('2d'); x.fillRect(0, 0, 400, 900); const ph = { img: c, m: { w: 400, h: 900, top: 0, head: 200, cx: 200, solid: 900 } }, at = { head: 180, top: 200, cx: 200 }, front = cx => [[ph, placed(ph, { head: 190, top: 180, cx })]]; return [inTheWay(front(420), at, [600, 680]), inTheWay(front(760), at, [600, 680])]; }""")
    assert got == [True, False] and errs == []


def test_changes_are_kept(browser, site_url):
    p, _, errs, _ = open_maker(browser, site_url, names=NAMES); to_week(p, "22 and 23 August 2026"); p.locator(".game").nth(0).locator(".thumb").first.click(); p.wait_for_selector(".acts .big:visible:enabled"); by = p.locator("label:has-text('Won or lost by') input")
    by.fill("by 5 wickets on DLS"); p.click("[aria-label='Swap Adnan Khan']"); p.go_back(); assert p.locator("#sheet").evaluate("e => e.open") is False and by.input_value() == "by 5 wickets on DLS"      # Back only closes the list
    p.click("[aria-label='Swap Adnan Khan']"); p.locator("#sheet .pick", has_text="James Adams").click(); assert by.input_value() == "by 5 wickets on DLS"
    p.click("button:text-is('Story')"); assert p.evaluate("document.activeElement.textContent") == "Story"
    p.reload(); by.wait_for(); assert by.input_value() == "by 5 wickets on DLS" and p.locator(".row b").all_inner_texts() == ["Jonny Leighton", "James Adams"]; p.go_back(); p.wait_for_selector(".week b:text-is('22 and 23 August 2026')"); assert errs == []


def test_a_photo_that_will_not_load_can_be_tried_again(browser, site_url):
    p, _, errs, _ = open_maker(browser, site_url, names=NAMES, signed_in=False); down = [True]; p.route(SUPA + "/storage/v1/object/**", lambda r: r.abort() if down[0] else r.fallback())
    p.fill("input[type=email]", ME["email"]); p.fill("input[type=password]", "right"); p.click("form .big"); to_week(p, "22 and 23 August 2026"); t = p.locator(".game").nth(0).locator(".thumb").first; p.wait_for_selector(".thumb:has-text('Tap to try again')")
    t.click(); p.wait_for_selector("button:text-is('Try again')"); down[0] = False; p.click("button:text-is('Try again')"); p.wait_for_selector(".acts .big:visible:enabled"); assert errs == []


def test_every_new_post_has_its_words(browser, site_url):
    p, _, errs, _ = open_maker(browser, site_url); p.wait_for_selector(".games")
    bad = p.evaluate("""() => { const bad = [], check = (id, s) => { if (/undefined|NaN|null/.test(JSON.stringify(s))) bad.push(id); };
      for (const w of S.weeks) { const gs = w.games.filter(g => outcome(g).word); check(w.key, weekSpec(w, gs, gs.map(m => m.off ? null : performers(S.data, m).find(p => figures(p)) || null))); for (const m of gs) { if (m.off) check(gameId(m), offSpec(m)); else if (m.k8 > '2017') for (const q of hauls(performers(S.data, m))) check(gameId(m) + q.name, haulSpec(S.data, m, q)); } } return bad; }""")
    assert bad == [] and errs == []


def test_every_game_makes_a_sensible_post(browser, site_url):
    """Every game since 2019: nothing breaks, no gaps or code words in the writing, and the figures are the scorecard's."""
    p, _, errs, _ = open_maker(browser, site_url, names=NAMES); p.wait_for_selector(".games")
    bad = p.evaluate("""() => { const bad = []; for (const m of S.data.matches) { const all = performers(S.data, m), o = outcome(m), t = JSON.stringify(resultSpec(m, all.slice(0, 3))) + o.line;
      if (/undefined|null|NaN|by 0 |-\\d/.test(t)) bad.push([gameId(m), t]);
      for (const p of all) for (const d of motmDesigns(p, m)) { const s = JSON.stringify(motmSpec(p, m, d)); if (/undefined|null|NaN/.test(s)) bad.push([gameId(m), p.name, s]); if (d !== 'ring' && d !== 'rays' && p.wickets > m.k39) bad.push('more wickets than fell'); } } return bad.slice(0, 5); }""")
    assert bad == [] and errs == []


@pytest.mark.parametrize("width", [320, 390, 1280])
def test_fits_and_reads(browser, site_url, width):
    p, _, errs, _ = open_maker(browser, site_url, names=NAMES, width=width); to_week(p, "22 and 23 August 2026")
    look = """() => { const w = document.documentElement, out = []; if (w.scrollWidth > innerWidth) out.push('wide ' + w.scrollWidth); for (const e of document.querySelectorAll('main *, dialog[open] *')) { const r = e.getBoundingClientRect(); if (!r.width) continue; if ([...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12) out.push('small ' + e.textContent); if (/BUTTON|INPUT/.test(e.tagName) && Math.min(r.width, r.height) < 22) out.push('tiny ' + e.outerHTML.slice(0, 80)); } return out; }"""
    assert p.evaluate(look) == []; p.locator(".thumb").first.click(); p.wait_for_selector(".paper:not(.busy) canvas"); assert p.evaluate(look) == []
    p.click("#photosBtn"); p.wait_for_selector("h1:text-is('Photos')"); assert p.evaluate(look) == []; p.locator("button:text-is('Change')").first.click(); p.wait_for_selector("dialog button:text-is('Save photo')"); assert p.evaluate(look) == [] and errs == []

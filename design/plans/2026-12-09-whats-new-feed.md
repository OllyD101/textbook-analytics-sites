# "What's new" feed and "This is me": Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Home gets three things:
- a "What's new" feed of what changed each gameweek, with **New** marks since this phone's last visit
- season run and wicket races, which reshuffle once when the order changes
- a "This is me" choice on profiles that puts your own items first

**Architecture:**
- Everything is worked out in the browser from `CRICKET_DATA` by a new file, `frontend/src/152-whats-new.js`, built into `docs/index.html`.
- Each item comes from comparing the state before a gameweek with the state after it, so no state is stored apart from three `localStorage` keys.
- The pipeline adds one small file, `docs/fantasy-gw.json` (player fantasy points per gameweek), which the feed uses when it's there.

**Tech Stack:**
- Classic global JS (ES5 style like the neighbouring files) and CSS in `frontend/src/010-styles.css`
- Python 3 pipeline
- pytest + Playwright (Chromium) tests

**Spec:** `design/specs/2026-12-09-whats-new-feed-design.md` (approved by Olly). The executor reads it alongside this plan.

## Global Constraints

- Repo rules (CLAUDE.md):
  - Work on branch `whats-new-feed`. Never push to main. Finish with a PR.
  - Edit `frontend/src/*`, then run `npm run build`. `npm run check-build` must pass.
  - Never hand-edit `docs/*.json`. Only the pipeline writes `docs/fantasy-gw.json`.
  - No new libraries. Keep additions small.
  - Refresh `tests/frontend/baseline_pages.json` with `UPDATE_BASELINE=1` only in Task 6, and say so in the PR.
- Copy:
  - sentence case, no emoji, real names and numbers
  - record items never say "club record" or "ever". Use "Best since {Y}" or "{ordinal}-best since {Y}", where `Y` = year of the earliest match in `CRICKET_DATA.matches`
- Motion:
  - only the race reshuffle
  - `transform` only, 300ms, `cubic-bezier(0.645, 0.045, 0.355, 1)`
  - none under `prefers-reduced-motion: reduce`
  - no count-ups, and no animation on the New chip
- Phone first: correct at 375px wide, tap targets at least 44px, and the axe test still passes.
- Feed work must not delay the hub's first paint. Build it in `setTimeout(..., 0)` after `renderHub()` has put its HTML in place.
- Whole-club figures throughout: ignore the page filters (`getFiltered`) and exclude `NOT_PLAYERS`.
- Strike rates, if shown, use `realBalls()`. Ratings come only from `allRatings()`.
- localStorage keys (wrap every read and write in try/catch):
  - `hessle.feedSeen`: newest match date seen, ISO
  - `hessle.raceSeen`: JSON `{runs: [names], wkts: [names]}`
  - `hessle.me`: player name

## Review Focus

1. **A gameweek with matches on Saturday and Sunday, or a bank holiday Monday.** These must all fall in one gameweek. Sunday items must count as New for someone who last saw Saturday. *Pinned by `test_new_marks_follow_match_date` (Task 3).*
2. **`fantasy-gw.json` missing, empty or returning 404 (the case until the pipeline's first publish run).** The feed should render without fantasy items and with no console error. *Pinned by `test_feed_without_fantasy_file` (Task 4).*
3. **Partnership data not loaded yet.** Home doesn't load `data-detail.json` for about 6 seconds. The feed should render without partnership items, then add them once the data arrives, without a full Home re-render that would lose search input. *Pinned by `test_partnership_items_arrive_after_detail` (Task 4).*
4. **`hessle.me` set to a name that isn't in this season's data, for example a player who left.** The feed should still render, with no crash and no "you" row in the races. *Pinned by `test_me_unknown_player` (Task 5).*
5. **localStorage unavailable**, for example Safari private mode or blocked storage. The feed and races should render, with no New marks and no motion. *Pinned by `test_no_storage` (Task 4).*

---

## File structure

| File | Responsibility |
|---|---|
| `pipeline/fantasy.py` (modify) | add `fantasy_gw_points()` |
| `pipeline/run.py` (modify, near line 731) | write `docs/fantasy-gw.json` in publish mode, never blocking |
| `tests/test_pipeline.py` (modify) | `test_fantasy_gw_written` |
| `frontend/src/152-whats-new.js` (create) | constants, gameweek and race maths, item builders, feed assembly, rendering, FLIP, This is me |
| `frontend/src/145-home.js` (modify) | placeholder `<div id="hb-wn">` between hero and groups, and the call to `renderWhatsNew()` |
| `frontend/src/143-player-profile.js` (modify) | This is me / Not me button in the hero |
| `frontend/src/010-styles.css` (modify) | `wn-*` styles |
| `tests/frontend/conftest.py` (modify) | `open_site(..., now=None, storage=None, reduced_motion=False, fantasy_gw=None)` |
| `tests/frontend/test_whats_new.py` (create) | all front-end tests for this feature |

Test command used throughout: `python3 -m pytest tests/frontend/test_whats_new.py -q` (front end, after `npm run build`) and `python3 -m pytest tests/test_pipeline.py -q -k fantasy_gw`.

---

### Task 1: Pipeline writes `docs/fantasy-gw.json`

**Files:**
- Modify: `pipeline/fantasy.py` (after `season_points`, around line 160)
- Modify: `pipeline/run.py:731-735`, next to the `fantasy-form.json` block
- Test: `tests/test_pipeline.py`

**Interfaces:**
- Produces: `fantasy_gw_points(data: dict, seasons: list[int]) -> dict`. It returns `{"season": max(seasons), "gameweeks": {"YYYY-MM-DD": {player: int_total}}}`, merged across the given seasons, with keys in ascending order. It's built from `season_points(data, s)[gw][p]["total"]`.
- File shape read by Task 4: `{"season": 2026, "gameweeks": {"2026-06-13": {"Aamir Farooq": 74, ...}}}`

- [ ] **Step 1: Write the failing test** in `tests/test_pipeline.py`:

```python
def test_fantasy_gw_written():
    tmp = sandbox(); run(tmp)
    out = json.load(open(os.path.join(tmp, "docs", "fantasy-gw.json")))
    import fantasy
    d = data(tmp)
    latest = max(int(m["Date"][:4]) for m in d["matches"])
    assert out["season"] == latest
    gws = out["gameweeks"]
    assert gws and list(gws) == sorted(gws)
    assert all(datetime.date.fromisoformat(g).weekday() == 5 for g in gws)   # Saturdays
    sp = fantasy.season_points(d, latest)
    g = sorted(sp)[-1]
    assert gws[g] == {p: v["total"] for p, v in sp[g].items()}
    return f"fantasy-gw.json: {len(gws)} gameweeks"
```

(Add `import datetime` and make `pipeline/` importable the way the other tests in this file already do, if it isn't. Reuse `data(tmp)`.)

- [ ] **Step 2: Run it.** `python3 -m pytest tests/test_pipeline.py -q -k fantasy_gw` should FAIL with FileNotFoundError for `fantasy-gw.json`.
- [ ] **Step 3: Implement `fantasy_gw_points`** in `fantasy.py`. Then in `run.py`, inside the publish branch right after the `fantasy-form.json` try-block, add a matching try-block. It writes `fantasy_gw_points(data, [latest - 1, latest])`, with `latest` = the max match year in `data`, to `docs/fantasy-gw.json` using `write_json` (compact). On exception it appends `"fantasy-gw.json not written ({e})"` to `report["warnings"]`.
- [ ] **Step 4: Run the test** (it should PASS), then run the whole of `python3 -m pytest tests -q --ignore=tests/frontend`. Expected: all pass.
- [ ] **Step 5: Commit** with `git commit -m "Pipeline: publish fantasy points per gameweek (fantasy-gw.json) for the What's new feed"`.

---

### Task 2: Feed maths (gameweeks, races, records)

**Files:**
- Create: `frontend/src/152-whats-new.js`
- Modify: `tests/frontend/conftest.py` (`open_site` gains keyword args; existing callers are unchanged)
- Test: `tests/frontend/test_whats_new.py`

**Interfaces:**
- Produces (global, in `152-whats-new.js`):
  - `var WN = { maxLatest: 8, maxOlder: 4, perPlayer: 2, raceGapRuns: 20, raceGapWkts: 3, ratingMin: 8.5, fantasyBig: 60, top: 10, raceShow: 5, offSeasonDays: 21 }`
  - `wnGameweek(iso: string) -> string`: the Saturday on or before `iso`. This is the same rule as `pipeline/fantasy.gameweek_of` and `_skWeekend`, so reuse `_skWeekend`.
  - `wnGwEnd(gw: string) -> string`: `gw` + 2 days (Monday), the last date that belongs to the gameweek.
  - `wnSinceYear() -> string`: the year of the earliest match.
  - `wnRaces(season: string, upto: string) -> {runs: Row[], wkts: Row[]}`, where `Row = {name, value, pos}`. It covers every player with value > 0 in `season` with `Date <= upto`, sorted by value desc then name asc. `pos` is 1-based, and equal values share a position.
  - `wnRecordItems(gw: string) -> Item[]`, where `Item = {gw, src, type, players: string[], text, link}` and `type` is one of `'record'|'race'|'streak'|'rating'|'fantasy'|'game'|'season'`.
- `conftest.open_site(browser, url, width=1280, height=900, now=None, storage=None, reduced_motion=False, fantasy_gw=None)`:
  - `now` replaces `FROZEN_NOW`
  - `storage` is a dict written into localStorage by `ctx.add_init_script` before load. Use `storage="blocked"` to make every localStorage call throw.
  - `reduced_motion` sets `reduced_motion="reduce"` on the context
  - `fantasy_gw` is a dict served for `fantasy-gw.json`. With `None`, that URL returns 404.

**Record rules (`wnRecordItems`):** a performance dated inside gameweek `gw` gets an item when, among every row up to `wnGwEnd(gw)`, it ranks within `WN.top` of one of these lists:

| List | Source | Ranking |
|---|---|---|
| Highest score | `batting`, numeric `Runs` | `Runs` desc |
| Best bowling | `bowling`, numeric `Wickets` > 0 | `Wickets` desc, then `Runs` asc |
| Highest team total | `matches`, numeric `Runs Scored` | desc |
| Highest partnership | `partnerships`, only when `DETAIL_READY` | `Runs` desc |

Ties go to the earlier date, so a new equal score ranks below the old one. A partnership that becomes the new number 1 for its `Wicket` also gets an item, whatever its overall rank.

Text:
- rank 1: `Best since {Y}: {value} by {who} v {Opponent} ({Team} XI)`
- otherwise: `{ordinal}-best since {Y}: …`
- partnership per-wicket: `Best {ordinal} wicket stand since {Y}: {Runs} by {A} and {B} v {Opponent}`

`link` is `openMatchCentre(Date, Team, Opponent)` as a string of JS for `onclick`.

**Race items (built in Task 3, maths here):** compare `wnRaces(season, day before gw)` with `wnRaces(season, wnGwEnd(gw))`.

- [ ] **Step 1: Write the failing tests** in `tests/frontend/test_whats_new.py`:

```python
import json
from conftest import open_site

def _latest(page):
    return page.evaluate("_latestMatchDate()")

def test_gameweek_rule(browser, site_url):
    page, errors = open_site(browser, site_url)
    assert page.evaluate("wnGameweek('2026-06-13')") == "2026-06-13"   # Saturday
    assert page.evaluate("wnGameweek('2026-06-14')") == "2026-06-13"   # Sunday
    assert page.evaluate("wnGameweek('2026-06-15')") == "2026-06-13"   # Monday
    assert page.evaluate("wnGwEnd('2026-06-13')") == "2026-06-15"
    assert page.evaluate("wnSinceYear()") == "2011"
    assert not errors

def test_races_match_batting_totals(browser, site_url):
    page, errors = open_site(browser, site_url)
    last = _latest(page); season = last[:4]
    r = page.evaluate(f"wnRaces('{season}', '{last}')")
    top = r["runs"][0]
    total = page.evaluate(f"""CRICKET_DATA.batting.filter(function(x){{return x.Batter==={top['name']!r}
        && x.Date.slice(0,4)==='{season}' && typeof x.Runs==='number'}}).reduce(function(a,x){{return a+x.Runs}},0)""")
    assert top["value"] == total and top["pos"] == 1
    assert r["runs"] == sorted(r["runs"], key=lambda x: (-x["value"], x["name"]))
    assert not errors

def test_record_items_reflect_top_ten(browser, site_url):
    page, errors = open_site(browser, site_url)
    best = page.evaluate("""CRICKET_DATA.batting.filter(function(r){return typeof r.Runs==='number' && !NOT_PLAYERS.has(r.Batter)})
        .sort(function(a,b){return b.Runs-a.Runs || (a.Date<b.Date?-1:1)})[0]""")
    items = page.evaluate(f"wnRecordItems(wnGameweek('{best['Date']}'))")
    hit = [i for i in items if best["Batter"] in i["players"] and i["text"].startswith("Best since 2011: ")]
    assert hit, items
    assert all("record" not in i["text"].lower() and " ever" not in i["text"].lower() for i in items)
    assert not errors
```

- [ ] **Step 2: Run** `npm run build && python3 -m pytest tests/frontend/test_whats_new.py -q`. It should FAIL with `wnGameweek is not defined`.
- [ ] **Step 3: Implement** the `WN` constants, `wnGameweek`, `wnGwEnd`, `wnSinceYear`, `wnRaces` and `wnRecordItems` in `152-whats-new.js`, and the new `open_site` keyword args in `conftest.py`.
- [ ] **Step 4: Run** `npm run build && python3 -m pytest tests/frontend -q`. Expected: PASS, with existing tests unchanged.
- [ ] **Step 5: Commit** with `git commit -m "What's new: gameweek, race and record maths"`.

---

### Task 3: Feed assembly (all item types, caps, New, me, off-season)

**Files:**
- Modify: `frontend/src/152-whats-new.js`
- Test: `tests/frontend/test_whats_new.py`

**Interfaces:**
- Consumes: Task 2's functions, `allRatings()` (135-form.js), `_skRuns` (140-streaks-ever-presents.js), `_mcMargin(m)` and `openMatchCentre` (134-match-centre.js), `XI_ORDER`, `NOT_PLAYERS`.
- Produces: `wnFeed(opts) -> Feed`
  - `opts = {today: 'YYYY-MM-DD', seen: string|null, me: string|null, fantasy: object|null}`
  - `Feed = {offSeason: bool, season: string, heading: string, weeks: [{gw, items: Item[]}]}`
  - Each `Item` gains `isNew: bool` (`seen && item.src > seen`) and `isMe: bool`.

**Item builders and their rules (all for one `gw`):**

- `race`, for runs and wickets separately:
  - New leader (the before-leader existed and differs): `{name} moves top of the run race ({value})`, or `… the wicket race …`
  - Moved into the top 3: `{name} moves up to {ordinal} in the run race ({value})`
  - Leader's gap under `WN.raceGapRuns` or `WN.raceGapWkts` (and above 0): `{leader} leads {second} by {gap} in the run race`
  - `src` is the latest match date in `gw` involving that player. `link` is `showPage('batting')` or `showPage('bowling')`.
- `streak`: player streaks only, using `_skRuns` over this season's rows in date order. Two kinds:
  - innings of 10 or more (batting rows with numeric Runs, not DNB)
  - games with a wicket (bowling rows with numeric Wickets)
  - An item appears when the player's current run, ending in `gw`, becomes the season's longest of that kind and is at least 3. Text: `{name} has {n} innings in a row in double figures` or `{name} has taken a wicket in {n} games in a row`.
  - An item also appears when the season's longest run of that kind ended in `gw`: `{name}'s run of {n} … ended`.
  - `link` is `showPage('streaks')`.
- `rating`: a row from `allRatings()` in `gw` with `r >= WN.ratingMin` that is also the player's highest this season: `{name} rated {r} v {Opponent}, their best this season`. `link` is `openMatchCentre(...)`.
- `fantasy`: only when `opts.fantasy?.gameweeks[gw]` exists.
  - The top scorer: `Top fantasy scorer this week: {name}, {pts} points`
  - Anyone else with `>= WN.fantasyBig`: `{name} scored {pts} fantasy points`
  - `src` is the latest match date in `gw`. `link` is `location.href='fantasy.html'`.
- `game`: one per match in `gw`, in `XI_ORDER`:
  - `{Team} XI beat {Opponent} {margin}` (or `lost to`, or `drew with`), followed by `. Best rating: {name} {r}` when `allRatings()` has a row for that match.
  - `src` is `m.Date`, and `link` is `openMatchCentre(...)`.
- `season`: off-season only, built for the final `gw` of the season. It has three items:
  - the run race winner: `{name} finished top of the run race with {value}`
  - the wicket race winner, worded the same way
  - the season's best single rating

**Ordering and caps (per `gw`):**
- items with `isMe` come first
- then by type in this order: `record, race, streak, rating, fantasy`
- then `src` desc
- at most `WN.perPlayer` items naming the same player, except `opts.me`
- at most `WN.maxLatest` items for the newest `gw` and `WN.maxOlder` for older ones
- `game` items are added after the cap and always kept (they sit last)
- `isNew` is false for every item when `opts.seen` is null

**Weeks:**
- In-season (latest result within `WN.offSeasonDays` of `today`, the same test as `_offSeason()` but using `opts.today`): weeks are every `gw` of the latest season, newest first. `heading` is `What's new`.
- Off-season: `weeks` has just the final `gw` (the season's three `season` items followed by its usual items). `heading` is `How the {season} season finished`, and every `isNew` is false.

- [ ] **Step 1: Write the failing tests:**

```python
def _feed(page, today, seen=None, me=None):
    return page.evaluate("([t,s,m]) => wnFeed({today:t, seen:s, me:m, fantasy:null})", [today, seen, me])

def test_feed_in_season_shape(browser, site_url):
    page, errors = open_site(browser, site_url)
    last = _latest(page)
    f = _feed(page, last)
    assert not f["offSeason"] and f["heading"] == "What's new"
    w0 = f["weeks"][0]
    assert w0["gw"] == page.evaluate(f"wnGameweek('{last}')")
    games = [i for i in w0["items"] if i["type"] == "game"]
    n_matches = page.evaluate(f"CRICKET_DATA.matches.filter(function(m){{return wnGameweek(m.Date)==='{w0['gw']}'}}).length")
    assert len(games) == n_matches                                  # never cut by the cap
    assert len([i for i in w0["items"] if i["type"] != "game"]) <= 8
    assert all(len([i for i in w["items"] if i["type"] != "game"]) <= 4 for w in f["weeks"][1:])
    assert not any(i["isNew"] for w in f["weeks"] for i in w["items"])   # seen=None
    assert not errors

def test_new_marks_follow_match_date(browser, site_url):
    page, errors = open_site(browser, site_url)
    last = _latest(page)
    import datetime as dt
    seen = (dt.date.fromisoformat(last) - dt.timedelta(days=1)).isoformat()
    w0 = _feed(page, last, seen=seen)["weeks"][0]["items"]
    assert any(i["isNew"] for i in w0)
    assert all(i["isNew"] == (i["src"] > seen) for i in w0)
    assert not errors

def test_me_first(browser, site_url):
    page, errors = open_site(browser, site_url)
    last = _latest(page)
    plain = _feed(page, last)
    someone = next(i["players"][0] for w in plain["weeks"] for i in w["items"] if i["players"] and i["type"] != "game")
    f = _feed(page, last, me=someone)
    for w in f["weeks"]:
        flags = [i["isMe"] for i in w["items"] if i["type"] != "game"]
        assert flags == sorted(flags, reverse=True)
    assert not errors

def test_off_season(browser, site_url):
    page, errors = open_site(browser, site_url)          # frozen 2026-12-09
    f = _feed(page, "2026-12-09", seen="2000-01-01")
    assert f["offSeason"] and f["heading"] == f"How the {f['season']} season finished"
    assert len(f["weeks"]) == 1 and [i["type"] for i in f["weeks"][0]["items"]][:3] == ["season"] * 3
    assert not any(i["isNew"] for i in f["weeks"][0]["items"])
    assert not errors
```

- [ ] **Step 2: Run** the tests. They should FAIL with `wnFeed is not defined`.
- [ ] **Step 3: Implement** the item builders and `wnFeed(opts)` as above.
- [ ] **Step 4: Run** `npm run build && python3 -m pytest tests/frontend/test_whats_new.py -q`. Expected: PASS.
- [ ] **Step 5: Commit** with `git commit -m "What's new: feed items, caps, New since last visit, me-first and off-season"`.

---

### Task 4: Feed on Home

**Files:**
- Modify: `frontend/src/145-home.js` (`renderHub`, the `el.innerHTML = …` string, between the closing `</section>` of `hb-hero` and `<div class="hb-groups">`)
- Modify: `frontend/src/152-whats-new.js`, `frontend/src/010-styles.css`
- Test: `tests/frontend/test_whats_new.py`

**Interfaces:**
- Consumes: `wnFeed`.
- Produces:
  - `renderWhatsNew()` fills `#hb-wn` and is safe to call repeatedly. It reads `hessle.feedSeen` and `hessle.me`, uses today as the local date `YYYY-MM-DD`, and uses `WN_FANTASY`, which is loaded once from `fantasy-gw.json` (`null` on any failure). It writes `hessle.feedSeen` = the newest `src` it rendered, but only in-season.
  - `var WN_FANTASY`
- DOM (stable for later tasks and tests):
  - `#hb-wn > h2.wn-h` (the heading)
  - `.wn-week[data-gw]`; the first is open, the others sit behind `button.wn-more` ("Show earlier weeks")
  - each item is `button.wn-item[data-type]`, with `.wn-new` (text "New") when `isNew`, and class `wn-me` when `isMe`
  - `.wn-meprompt`, shown only when no `hessle.me` is set, with the exact copy from the spec: "Find yourself in Profiles and tap This is me to see your own numbers first." It links to `showPage('profiles')`.

**Hooks:**
- `renderHub()` outputs `<div id="hb-wn" class="wn"></div>`, then calls `setTimeout(renderWhatsNew, 0)`.
- Wrap `_loadDetailData` (the same pattern as the `renderLatestResults` wrap in 130-site-settings.js) so that once it resolves, `renderWhatsNew()` runs if `#page-overview` is active. Only `#hb-wn` is replaced, so the search box keeps its value and focus.

**Styles:** `wn-*` uses existing tokens and the `hb-` look:
- items as full-width rows, at least 44px tall, with the text left-aligned and a › at the end
- `.wn-new` as a small chip using an existing accent token, with no animation
- `.wn-me` with a 3px left border in the Hessle accent

- [ ] **Step 1: Write the failing tests** (some use `now=` set to 2 days after the latest match, so the site is in-season):

```python
def _in_season(browser, site_url, **kw):
    """Opens the site 2 days after the latest match, so the feed is in-season. Returns ((page, errors), latest)."""
    import datetime as dt
    p0, _ = open_site(browser, site_url); last = _latest(p0); p0.context.close()
    return open_site(browser, site_url, now=(dt.date.fromisoformat(last) + dt.timedelta(days=2)).isoformat() + "T12:00:00", **kw), last

def test_feed_renders_on_home(browser, site_url):
    (page, errors), last = _in_season(browser, site_url, width=375, height=812)
    page.wait_for_selector("#hb-wn .wn-item")
    assert page.locator("#hb-wn h2.wn-h").inner_text() == "What's new"
    assert page.locator(".wn-meprompt").count() == 1
    assert page.evaluate("localStorage.getItem('hessle.feedSeen')") == last
    assert not errors

def test_feed_without_fantasy_file(browser, site_url):
    (page, errors), _ = _in_season(browser, site_url)            # fantasy_gw=None -> 404
    page.wait_for_selector("#hb-wn .wn-item")
    assert page.locator(".wn-item[data-type=fantasy]").count() == 0
    assert not errors

def test_fantasy_items_from_file(browser, site_url):
    p0, _ = open_site(browser, site_url); last = _latest(p0); gw = p0.evaluate(f"wnGameweek('{last}')"); p0.context.close()
    (page, errors), _ = _in_season(browser, site_url, fantasy_gw={"season": int(last[:4]), "gameweeks": {gw: {"Test Player": 99}}})
    page.wait_for_selector(".wn-item[data-type=fantasy]")
    assert "Top fantasy scorer this week: Test Player, 99 points" in page.locator(".wn-item[data-type=fantasy]").first.inner_text()
    assert not errors

def test_partnership_items_arrive_after_detail(browser, site_url):
    (page, errors), _ = _in_season(browser, site_url)
    page.wait_for_selector("#hb-wn .wn-item")
    page.fill("#hbQ", "runs")
    page.clock.run_for(7000)                                     # detail loads at 6s
    page.wait_for_function("DETAIL_READY === true")
    assert page.input_value("#hbQ") == "runs"                    # hub not re-rendered
    assert not errors

def test_no_storage(browser, site_url):
    (page, errors), _ = _in_season(browser, site_url, storage="blocked")
    page.wait_for_selector("#hb-wn .wn-item")
    assert page.locator(".wn-new").count() == 0
    assert not errors
```

- [ ] **Step 2: Run** the tests. They should FAIL because `#hb-wn` isn't found.
- [ ] **Step 3: Implement** `renderWhatsNew`, the fantasy fetch (`fetch('fantasy-gw.json', {cache:'no-cache'})`, where a non-OK response or an error sets `WN_FANTASY = null` with no console error), the Home hooks and the styles.
- [ ] **Step 4: Run** `npm run build && python3 -m pytest tests/frontend -q`. The new tests should PASS. Expect `test_site_baseline` to fail on the Home fingerprint; that's an intended change, refreshed in Task 6. Every other existing test passes.
- [ ] **Step 5: Commit** with `git commit -m "What's new: feed on Home with New marks, fantasy items and late partnership items"`.

---

### Task 5: Races on Home with the one-time reshuffle, and This is me

**Files:**
- Modify: `frontend/src/152-whats-new.js`, `frontend/src/143-player-profile.js` (hero, around line 144), `frontend/src/010-styles.css`
- Test: `tests/frontend/test_whats_new.py`

**Interfaces:**
- Consumes: `wnRaces`, `renderWhatsNew`, `_hbFace(name, cls)`.
- Produces:
  - `wnGetMe() -> string|null`
  - `wnSetMe(name|null)`, which writes or clears `hessle.me`, re-renders the profile button and shows the existing toast: "Saved: you're {name} on this phone" or "Cleared". Find the existing toast helper by searching `frontend/src` for `toast`, and reuse it.
  - `renderWnRaces()`, called at the end of `renderWhatsNew`, which fills `#hb-wn .wn-races`
  - `_wnFlip(listEl: Element, prevNames: string[])`
- DOM:
  - `.wn-races > .wn-race[data-k=runs|wkts]`, each with an `h3` ("Run race" or "Wicket race"), an `ol` of `li.wn-rr[data-name]` (the top `WN.raceShow`), and a link to Batting or Bowling
  - each row: position, face, name, value, and `.wn-mv` ▲n or ▼n when the position changed against `hessle.raceSeen` (empty when unchanged or with nothing seen)
  - if `me` is outside the top 5 but in the race, an extra `li.wn-rr.wn-you` follows the list, showing their position
  - the row for `me` gets `.wn-me`
  - profile hero: `button.pf2-me` reading "This is me" or "Not me" (`aria-pressed` reflects the state)

**Motion (`_wnFlip`):**
- Runs only when `hessle.raceSeen` exists and its order differs from the current one, and the user isn't set to reduce motion (check `matchMedia('(prefers-reduced-motion: reduce)')`).
- Use an `IntersectionObserver` on the race box and start once it's at least 50% in view.
- Measure each row's offset in the stored order against the new order, set `transform: translateY(delta)` with no transition, force a reflow, then transition to `transform: none` over 300ms `cubic-bezier(0.645, 0.045, 0.355, 1)`.
- After the observer fires, write `hessle.raceSeen` with the current order, so the slide plays once per change.
- With nothing seen yet, there's no motion, and `hessle.raceSeen` is just written.

- [ ] **Step 1: Write the failing tests:**

```python
def test_races_and_arrows(browser, site_url):
    p0, _ = open_site(browser, site_url); last = _latest(p0)
    r = p0.evaluate(f"wnRaces('{last[:4]}', '{last}')"); p0.context.close()
    names = [x["name"] for x in r["runs"][:5]]
    seen = {"runs": [names[1], names[0]] + names[2:], "wkts": []}
    (page, errors), _ = _in_season(browser, site_url, width=375, height=812, storage={"hessle.raceSeen": json.dumps(seen)})
    page.wait_for_selector(".wn-race[data-k=runs] li.wn-rr")
    assert page.locator(".wn-race[data-k=runs] li.wn-rr").count() == min(5, len(r["runs"]))
    assert page.locator(f".wn-race[data-k=runs] li.wn-rr[data-name='{names[0]}'] .wn-mv").inner_text() == "▲1"
    assert not errors

def test_reduced_motion_no_transform(browser, site_url):
    p0, _ = open_site(browser, site_url); last = _latest(p0)
    names = [x["name"] for x in p0.evaluate(f"wnRaces('{last[:4]}', '{last}')")["runs"][:5]]; p0.context.close()
    seen = {"runs": list(reversed(names)), "wkts": []}
    (page, errors), _ = _in_season(browser, site_url, reduced_motion=True, storage={"hessle.raceSeen": json.dumps(seen)})
    page.locator(".wn-race[data-k=runs]").scroll_into_view_if_needed()
    page.clock.run_for(50)
    tf = page.eval_on_selector_all(".wn-race[data-k=runs] li.wn-rr", "els => els.map(e => e.style.transform)")
    assert all(t in ("", "none") for t in tf)
    assert not errors

def test_this_is_me(browser, site_url):
    (page, errors), _ = _in_season(browser, site_url, width=375, height=812)
    page.wait_for_selector(".wn-race[data-k=runs] li.wn-rr")
    who = page.locator(".wn-race[data-k=runs] li.wn-rr").first.get_attribute("data-name")
    page.evaluate(f"openProfile ? openProfile({who!r}) : showPage('profiles')")
    page.locator("button.pf2-me").click()
    assert page.evaluate("localStorage.getItem('hessle.me')") == who
    assert page.locator("button.pf2-me").get_attribute("aria-pressed") == "true"
    page.evaluate("showPage('overview')"); page.wait_for_selector(".wn-race li.wn-rr.wn-me")
    assert page.locator(".wn-meprompt").count() == 0
    assert not errors

def test_me_unknown_player(browser, site_url):
    (page, errors), _ = _in_season(browser, site_url, storage={"hessle.me": "Nobody At All"})
    page.wait_for_selector("#hb-wn .wn-item")
    assert page.locator(".wn-you, .wn-rr.wn-me").count() == 0
    assert not errors
```

(Use the real function that opens a profile by name. Search `143-player-profile.js` and `124-deep-links.js` for it and replace the `openProfile ? … : …` expression with that call.)

- [ ] **Step 2: Run** the tests. They should FAIL because `.wn-race` isn't found.
- [ ] **Step 3: Implement** `renderWnRaces`, `_wnFlip`, `wnGetMe`, `wnSetMe` and the profile button, plus styles (the two races side by side at 768px and wider, stacked below that).
- [ ] **Step 4: Run** `npm run build && python3 -m pytest tests/frontend -q`. Expected: all new tests PASS, and only `test_site_baseline` differs (Home and profile), which is intended.
- [ ] **Step 5: Commit** with `git commit -m "What's new: run and wicket races with one-time reshuffle; This is me on profiles"`.

---

### Task 6: Check, baseline, PR

**Files:**
- Modify: `tests/frontend/baseline_pages.json` (regenerated)

- [ ] **Step 1: Run the accessibility test.** `python3 -m pytest tests/frontend/test_accessibility.py -q` should PASS. Fix any violation it reports in `wn-*` or `pf2-me`.
- [ ] **Step 2: Look at it.** Take Playwright screenshots of Home at 375×812 and 1440×900:
  - in-season (`now` = latest match + 2 days)
  - off-season (default clock)
  - with `hessle.me` set
  Save them to `tests/frontend/_shots/`, then read them. Check:
  - the feed sits under the search
  - no overflow sideways
  - rows are at least 44px
  - the New chip and the ▲/▼ arrows are readable
  - the off-season heading reads "How the 2026 season finished"
  Fix anything wrong before continuing.
- [ ] **Step 3: Refresh the baseline.** `UPDATE_BASELINE=1 python3 -m pytest tests/frontend/test_site_baseline.py -q`, then `python3 -m pytest tests -q`. Expected: all pass. `npm run check-build` should be clean.
- [ ] **Step 4: Commit and open the PR.**
  - `git add -A && git commit -m "What's new: refresh front-end baseline (intended change to Home and profiles)"`
  - `git push -u origin whats-new-feed`
  - `gh pr create`. The body covers:
    - what changed
    - what to look at on the Netlify preview, both off-season (today) and with the feed in-season
    - that the baseline was refreshed on purpose
    - that `fantasy-gw.json` appears after the next pipeline publish run, with no fantasy items until then
    - the PR attribution footer

# Hessle Live Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the Watch page into a matchday companion: the stream plus a live panel (Live, Scorecard, Head-to-head, Fantasy) for each of today's Hessle games, on a richer live feed, with a faster feed measured and then built last.

**Architecture:** `pipeline/livescore.py` keeps more of each live card (with site names); the pipeline publishes `docs/pc-players.json`. A new front-end file `frontend/src/149-hessle-live.js` renders the panel from `LIVE_SCORES` (Supabase `live_scores`) plus the site's stats, inside the existing `#page-watch`. Alerts get their own snapshot column so a faster writer can't silence them. The faster feed (Supabase Edge Function) is gated on a real-matchday measurement.

**Tech Stack:** Python 3 pipeline, vanilla JS built into `docs/index.html` (`npm run build`), Supabase (Postgres + REST, Edge Functions in TypeScript/Deno), Playwright/pytest tests.

**Spec:** `design/superpowers/specs/2026-12-11-hessle-live-design.md`

## Global Constraints

- Edit `frontend/src/*` and run `npm run build`; CI runs `npm run check-build`. Never push to main; branch `hessle-live`, PR.
- Don't edit data files (`docs/data*.json`, `league.json`, `live.json`); the pipeline writes them. `docs/pc-players.json` is written by the pipeline only.
- No new front-end libraries; no decorative animation; respect `prefers-reduced-motion`.
- Career totals, appearance numbers and milestones use the same rules as the player pages: games = `fxGames()`; totals = `_pf2Agg`; milestone steps: runs every 250 (every 500 from 1,000), wickets every 25 (every 50 from 100), catches every 25.
- Fantasy points = `pipeline/fantasy.py` `POINTS` exactly: run 1, six 2, fifty 10, hundred 20, duck −8, wicket 12, maiden 4, four_wkts 8, five_wkts 16, catch 5, stumping 8, run_out 10, three_catches 4, motm 10, win 3. Win and MoTM only at the result; no rating bonus live. All three XIs.
- Old `live_scores` rows without the new fields must still render.
- Tests: `python3 -m pytest tests -q`; baseline refreshed with `UPDATE_BASELINE=1` only for the Watch page, noted in the PR.

## Review Focus

1. A batter whose Play-Cricket name doesn't resolve to a site player (new player, typo): the Live tab shows today's figures with no career line, never another player's stats. → Task 4 test `test_unknown_batter_has_no_career_line`.
2. Two Hessle games today, only one streamed: the chips switch games and only the streamed game embeds video. → Task 3 test `test_two_games_one_stream`.
3. An opponent Hessle has never played (or renamed): the Head-to-head tab says it's the first meeting instead of erroring. → Task 6 test `test_first_meeting`.
4. A live row from before this change (no fours/sixes/overs/team sheet/site names): every tab renders with blanks, no errors. → Task 3 test `test_old_row_shape_renders`.
5. A milestone passed during the game: the line turns gold and says "passes", and a milestone out of reach today isn't shown. → Task 4 test `test_milestone_in_reach_and_passed`.

---

### Task 1: Richer live card in `livescore.py`

**Files:**
- Modify: `pipeline/livescore.py` (`summarise`, `main`)
- Test: `tests/test_live_detail.py` (new; reuse `_stage`, `MD`, `LIST`, `CFG` from `tests/test_livescore_calendar.py`)

**Interfaces:**
- Produces: `summarise(md, listing, cfg, now=None, names=None)`. `names` is a `transform.Names` (or None: then `site` is omitted). Each innings gains:
  - `card[]` rows: existing `n, r, b, out, how`, plus `pid` (Play-Cricket id), `site` (site name or None), `f4`, `s6` (ints or None), `bowler`, `fielder` (full names), `ho` (raw how_out code lower-case).
  - `bowling[]` rows: existing `n, w, r`, plus `pid`, `site`, `o` (overs string), `m` (maidens int).
  - the game gains `sheet`: `[{"n", "pid", "site", "wk": bool}]` Hessle team sheet in batting position order, `[]` if not entered.
- `main()` builds `Names` once from `docs/data.json` players + `pipeline/aliases.json` + `state.json` players (same as `run.py`) and passes it.

- [ ] **Step 1: Write the failing tests**

```python
def test_card_keeps_boundaries_fielders_and_site_names():
    g = ls.summarise(MD_FULL, ROW, CFG, names=_names())
    b0 = g["innings"][0]["card"][0]
    assert {"pid", "site", "f4", "s6", "bowler", "fielder", "ho"} <= set(b0)
    assert all("o" in w and "m" in w and "site" in w for w in g["innings"][1]["bowling"])
    assert g["sheet"] and g["sheet"][0]["n"] and all(isinstance(p["wk"], bool) for p in g["sheet"])

def test_unresolved_name_has_no_site():
    md = copy.deepcopy(MD_FULL); md["innings"][0]["bat"][0].update({"batsman_name": "Zz Nobody", "batsman_id": "999999999"})
    assert ls.summarise(md, ROW, CFG, names=_names())["innings"][0]["card"][0]["site"] is None

def test_without_names_still_works():
    g = ls.summarise(MD_FULL, ROW, CFG)
    assert "site" not in g["innings"][0]["card"][0] or g["innings"][0]["card"][0]["site"] is None
```
`_names()` builds `Names` from `tests/baseline_data.json` players and an empty alias map.

- [ ] **Step 2: Run** `python3 -m pytest tests/test_live_detail.py -q` → FAIL (missing keys).
- [ ] **Step 3: Implement** the fields above in `summarise`; `site` from `names.player(name, pid)` but only if the result is an existing site player (`name in names.known_players` or the id is in `names.by_id`), else None. Don't add new players to `names.new_players` from here.
- [ ] **Step 4: Run** the new tests and `python3 -m pytest tests/test_livescore_calendar.py -q` → PASS.
- [ ] **Step 5: Commit** `git commit -m "Live scores: keep boundaries, fielders, overs, team sheet and site names"`

### Task 2: Publish `docs/pc-players.json`

**Files:**
- Modify: `pipeline/run.py` (after `state` is saved in `main`)
- Test: `tests/test_live_detail.py`

**Interfaces:**
- Produces: `pc_players(state: dict, aliases: dict) -> dict` in `run.py`: `{play_cricket_id: site_name}` from `state["players"]`, each name passed through `aliases["players"]`, excluding names in `NOT_PLAYERS` (`{"Unsure"}`). Written to `docs/pc-players.json` (compact) on publish only, when changed.

- [ ] **Step 1: Failing test** `test_pc_players_follows_aliases_and_skips_placeholders`: state `{"players": {"1": "Steve Cooper", "2": "T.B.C"}}`, aliases `{"players": {"Steve Cooper": "Steven Cooper", "T.B.C": "Unsure"}}` → `{"1": "Steven Cooper"}`.
- [ ] **Step 2:** run → FAIL. **Step 3:** implement and write the file in `main()` (publish mode). **Step 4:** `python3 -m pytest tests -q --ignore=tests/frontend` → PASS.
- [ ] **Step 5: Commit** `git commit -m "Publish Play-Cricket id to site name map for the live page"`

### Task 3: Watch page shell: games, chips, stream, states

**Files:**
- Create: `frontend/src/149-hessle-live.js`
- Modify: `frontend/src/020-body.html` (`#page-watch`: add `<div id="hl"></div>` above `#watch-live`; `#watch-live`/`#watch-scores` stay for the no-game case), `frontend/src/131-youtube-streams.js` (`renderWatch` calls `hlRender()` first and skips its own live card when `hlRender()` returned true), `frontend/src/132-off-season.js` (`renderLiveScores` also calls `hlRender()` when Watch is open), `frontend/src/010-styles.css` (`.hl-*`)
- Test: `tests/frontend/test_hessle_live.py`

**Interfaces:**
- Produces (globals in 149): `HL = { team: null, tab: 'live' }`; `hlGames() -> Array` (today's `LIVE_SCORES` rows, XI order); `hlRender() -> boolean` (false when no game today; renders `#hl` otherwise); `hlTab(name)`, `hlTeam(team)`; `hlStreamFor(g) -> STREAMS.live | null` (only when `STREAMS.live.live && STREAMS.live.team === g.team`).
- Layout: phone: stream (16:9, `_ytFrame`) then panel; `@media (min-width:1000px)`: two columns. Chips only when `hlGames().length > 1`. Default team: the streamed game's team, else first game.
- States by `g.status`: `'not started'` → XI from `g.sheet` with appearance numbers (`fxGames()` count before today + 1; gold + "DEBUT"/"NTH APPEARANCE" when 1 or %50===0) then H2H; `'live'` → tabs; `'innings break'` → "X need N to win" + tabs; `'result'` → result line + "Full match centre" button when `_mcFind(date, team)` exists, else the Scorecard tab.
- Tabs: Live · Scorecard · Head-to-head · Fantasy (buttons `role="tab"`); bodies come from Tasks 4–7 (`hlLive(g)`, `hlScorecard(g)`, `hlH2H(g)`, `hlFantasy(g)`); until those exist return `''`.

- [ ] **Step 1: Failing tests** (inject `LIVE_SCORES`, `STREAMS`, then `showPage('watch')`):
  - `test_no_game_shows_old_watch_page`: empty `LIVE_SCORES` → `#hl` empty, `#watch-live` text unchanged.
  - `test_two_games_one_stream`: two games (1st live streamed, 2nd live) → chips "1st XI", "2nd XI"; 1st selected shows an iframe; after `hlTeam('2nd')` no iframe.
  - `test_states`: not started → "Hessle XI" heading with numbers; innings break → "need"; result → "Full match centre" or scorecard.
  - `test_old_row_shape_renders`: a row with only the pre-Task-1 fields → every tab renders, no console errors.
  - phone 390px and desktop 1280px screenshots saved to `tests/frontend/_shots/` (looked at, not asserted).
- [ ] **Step 2:** `python3 -m pytest tests/frontend/test_hessle_live.py -q` → FAIL. **Step 3:** implement; `npm run build`. **Step 4:** PASS.
- [ ] **Step 5: Commit** `git commit -m "Watch page: Hessle Live shell with games, stream and states"`

### Task 4: Live tab

**Files:** Modify `frontend/src/149-hessle-live.js`, `frontend/src/143-player-profile.js` (extract the step rule). Test: `tests/frontend/test_hessle_live.py`.

**Interfaces:**
- Consumes: `_pf2Cache()`, `fxGames()`, `g.innings[].card/bowling` (Task 1 shape, `site` may be missing → resolve via `pc-players.json` by `pid`, loaded once into `HL_PC`), `getMOTM`.
- Produces: `pf2NextMilestone(kind: 'runs'|'wickets'|'catches', v: number) -> number` in 143 (used by the profile's "Next milestones" too); `hlCareer(siteName) -> {runs, wk, ct, games, seasonRuns, seasonWk}` (all games before today); `hlLive(g) -> html`.
- Content: score/overs/run rate/chase line; the two batters (today R (B), season runs, career runs, milestone line); when Hessle bowl, each Hessle bowler today with career wickets and milestone line; opposition batter/bowler: their record v Hessle from `opp_batting`/`opp_bowling` by `pid` (games, runs or wickets). Milestone line: show only if `next - before <= today's potential` (runs: within 50 still to get, i.e. `next - (career+today) <= 50`; wickets: within 3); "passes N career runs" in gold once `career + today >= next`.

- [ ] **Step 1: Failing tests:**
  - `test_career_matches_profile`: for a batter in the live card, panel career runs == `_pf2Cache().all[name].runs`.
  - `test_milestone_in_reach_and_passed`: batter with career 3,980 and 0 today → "20 more for 4,000"; with 25 today → "passes 4,000 career runs" with class `hl-gold`; career 3,800 → no milestone line.
  - `test_unknown_batter_has_no_career_line`: card row with `site: null` and unknown `pid` → today's figures, no "career".
  - `test_profile_uses_shared_step`: `pf2NextMilestone('runs', 999) === 1000`, `('runs', 1000) === 1500`, `('wickets', 99) === 100`, `('wickets', 100) === 150`.
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** PASS, plus `tests/frontend/test_site_baseline.py` unchanged for profile pages.
- [ ] **Step 5: Commit** `git commit -m "Hessle Live: Live tab with career context and milestones"`

### Task 5: Scorecard tab

**Files:** `frontend/src/149-hessle-live.js`. Test: same file.

**Interfaces:** Produces `hlScorecard(g) -> html`: both innings in `g.innings` order; batting rows (name, `how`, R, B, 4s, 6s; blanks when missing), extras (= total − sum of runs), total with overs; bowling (O, M, R, W; O/M blank when missing). Uses `mc2-t` table classes.

- [ ] **Step 1: Failing test** `test_scorecard_totals_add_up`: for a fixture row, the rendered extras + sum of batter runs == innings runs; bowling table has one row per bowler.
- [ ] **Steps 2–4:** FAIL → implement → PASS. **Step 5: Commit** `git commit -m "Hessle Live: Scorecard tab"`

### Task 6: Head-to-head tab

**Files:** `frontend/src/149-hessle-live.js`. Test: same file.

**Interfaces:** Produces `hlH2H(g) -> html` and `hlH2HData(opponent, team) -> {thisXI:{W,L,D,n}, allXIs:{W,L,D,n}, last: match|null, topRuns:[{name,runs}], topWk:[{name,wk}], hiScore, bestBowl, theirBest:[{name, what}]}`. Opponent matched with `CRESTS`-style normalisation (`norm`: lower-case, strip " cc"/"cricket club"); all games since the data starts; "their best" from `opp_batting`/`opp_bowling` (top 3 by runs and wickets v Hessle).

- [ ] **Step 1: Failing tests:** `test_h2h_counts_match_matches_page` (W/L/D for a known opponent equals a count over `CRICKET_DATA.matches`); `test_first_meeting` (unknown opponent → "First meeting" text, no error).
- [ ] **Steps 2–4.** **Step 5: Commit** `git commit -m "Hessle Live: Head-to-head tab"`

### Task 7: Fantasy tab

**Files:** `frontend/src/149-hessle-live.js`. Test: same file plus `tests/test_live_detail.py` for parity.

**Interfaces:** Produces `FANTASY_POINTS` (the `POINTS` values in Global Constraints) and `hlFantasyPoints(g) -> [{name, pts, parts:{...}}]` for Hessle players: batting (runs, sixes, fifty/hundred, duck when out for 0), bowling (wickets, maidens, 4/5-for), fielding from the opposition innings card (`ho` + `fielder`/`bowler`: catch, stumping, run out, three catches), win and MoTM only when `g.status === 'result'`; `hlFantasy(g) -> html` sorted desc with "Provisional until the result" note.

- [ ] **Step 1: Failing test** `test_fantasy_matches_pipeline`: for one finished 2026 game, convert its `data.json` rows to the live-card shape in the test, run `hlFantasyPoints` in the page, and compare with `pipeline/fantasy.py` `match_points(data, date, team)` totals minus rating bonus (and minus MoTM if the test row has no `motm`) → equal per player.
- [ ] **Steps 2–4.** **Step 5: Commit** `git commit -m "Hessle Live: Fantasy tab"`

### Task 8: Alerts keep their own snapshot

**Files:** `pipeline/livescore.py` (`previous`, `main`), create `alerts/live_alert_snapshot.sql`. Test: `tests/test_live_detail.py`.

**Interfaces:** SQL: `alter table live_scores add column if not exists alerted jsonb;`. `previous(keys)` returns `{key: row["alerted"] or row["data"]}`; after `notify`, `main()` PATCHes `alerted = r` for each game (new `save_alerted(rows)`). Edge Function (Task 10) never writes `alerted`.
- [ ] **Step 1: Failing test** `test_alert_baseline_prefers_alerted`: `ls.alert_baseline({"data": A, "alerted": B}) is B`; `({"data": A, "alerted": None}) is A`.
- [ ] **Steps 2–4.** **Step 5: Commit** `git commit -m "Live alerts compare with their own snapshot"`; PR notes Olly runs the SQL once in Supabase.

### Task 9: Measure Play-Cricket freshness (tool now, run in April)

**Files:** Create `pipeline/measure_live.py`. Test: `tests/test_live_detail.py`.

**Interfaces:** `python pipeline/measure_live.py --match-id N --minutes 30 --every 15` polls `match_detail`, logs to `pipeline/manual/live_freshness.csv` each time the balls bowled change: `time, overs, runs, wickets`. `summary(rows) -> {"median_gap_s", "p90_gap_s"}`.
- [ ] **Step 1: Failing test** `test_summary_gaps`: rows at 0, 30, 90 s → median 45, p90 ≈ 60.
- [ ] **Steps 2–4.** **Step 5: Commit**. Decision rule recorded in the PR: median gap ≤ 60 s → build Task 10; else drop it and set the page's poll to 60 s.

### Task 10: Faster feed (only after Task 9 says yes)

**Files:** Create `supabase/functions/live-refresh/index.ts`, `supabase/functions/live-refresh/summarise.ts`, `supabase/functions/live-refresh/summarise_test.ts`, `alerts/live_refresh_setup.md` (Olly's steps: secrets `PLAY_CRICKET_API_TOKEN`, `PLAY_CRICKET_SITE_ID`, `SUPABASE_SERVICE_ROLE_KEY`; deploy). Modify `frontend/src/149-hessle-live.js` (poll `live_scores` every 30 s while a game is live and the tab is visible; call `live-refresh` at most every 30 s).

**Interfaces:** `summarise.ts` `summarise(md, listing, cfg, pcPlayers)` returns the same JSON as Task 1 (`site` from `docs/pc-players.json`). Function: if newest `updated_at` for today < 30 s old or a lock row (`live_lock`, 20 s TTL) is held → return 200 without fetching; else fetch today's listing + details, upsert `data`/`updated_at` only.
- [ ] **Step 1: Failing test** (`deno test`): `summarise.ts` output for `tests/fixtures/match_500001.json` equals the Python output saved to `tests/fixtures/live_summary_500001.json` by a pytest that writes it.
- [ ] **Steps 2–4.** **Step 5: Commit**; PR with setup steps.

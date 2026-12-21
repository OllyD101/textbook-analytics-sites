# League section Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the League Table page into a League section with Tables, Results and Leaders tabs built on `docs/league/*.json`, with club badges everywhere and League in the menus and phone bottom bar.

**Architecture:** The page keeps its id `league`. A new data file loads and reads the league files (cached promises); the existing `149-league-tables.js` gains the shared header (pickers + tabs) and a one-XI Tables tab; Results (with the scorecard sheet) and Leaders get a file each. Menus change in `020-body.html`. Tests serve small saved league files in place of `docs/league/`.

**Tech Stack:** Vanilla JS in `frontend/src` built with `npm run build`; Playwright tests in Python (`tests/frontend`).

**Spec:** `design/superpowers/specs/2026-12-21-league-section-design.md`

## Global Constraints
- Branch `league-section` (from `league-data`); never push to main; PR at the end.
- Edit `frontend/src/*` only, then `npm run build`; `npm run check-build` must pass. Never edit `docs/data*.json`, `docs/league.json`, `docs/league/*`.
- No libraries, no decorative animation; phone first.
- Every name goes through `_esc`. Badges via `crestHTML(club)`; Hessle uses `logo.png` like `_lgCrest`; no badge → `<span class="lg-nocr"></span>`.
- Strike rate uses only innings with balls a number above 0. Minimums: batting average 5 innings; strike rate 5 innings with balls; bowling average and economy 10 overs.
- Copy (exact): "League results haven't been fetched yet." / "Couldn't load the {season} results." + button "Try again" / "League results start in 2022." / footnote "Averages need 5 innings or 10 overs. Strike rate counts only innings with balls recorded."
- Commits end with the two attribution lines (Co-Authored-By, Claude-Session).
- Baseline refreshed only in Task 6, with `UPDATE_BASELINE=1`, and the PR says so.

## Review Focus
1. A season/XI with a table but no league file (2021 and earlier, or before the backfill): Tables look exactly as today, no Last 5 column, no errors.
2. Result text that can't be read (new wording, a team name that doesn't match): no bold, no form box, never a wrong W/L.
3. A club with two sides in one division (e.g. "Hull Strikers – 2nd XI" and "– 3rd XI"): form and Hessle detection pick the right side.
4. The scorecard sheet on a phone: scrolls inside itself, closes with Escape/X/backdrop, focus returns to the "Scorecard" link.
5. Switching season or XI quickly while files load: the tab shows the choice made last, not whichever fetch finished last.
Each has a test in the owning task (named there).

---

### Task 1: Saved league files and the data layer

**Files:**
- Create: `tests/frontend/fixtures/league/index.json`, `2026-1st.json`, `2025-1st.json`, `2026-2nd.json`
- Create: `tests/frontend/league_fixtures.py` (helper `serve_league(page, which="full"|"none"|"broken")`)
- Create: `frontend/src/152-league-data.js`
- Test: `tests/frontend/test_league_data.py`

**Interfaces — Produces:**
- `lgLoadIndex(): Promise<{files:[...]}|null>` (null when 404/failed; cached)
- `lgFile(season:string, xi:string): Promise<object|null>` (cached per key; failed loads are not cached)
- `lgClubOf(teamName:string): string` — text before the last " – " (whole name if none)
- `lgXiOf(teamName): string` — "1st"/"2nd"/… from the part after " – ", '' if none
- `lgIsHessle(teamName): boolean` — `_crestKey(lgClubOf(n)) === 'hessle'`
- `lgResult(game, teams): {win:'h'|'a'|null, kind:'W'|'D'|'A'|null, margin:string}` — `kind` is from the home side's view only when `win` is set; D for tied/drawn; A for abandoned/cancelled/no result/conceded with no named winner; all null when unreadable
- `lgTotalsOk(game): boolean` — JS twin of `check_game`
- `lgForm(file, club, xi): string[]` — last five letters W/L/D/A for that team, oldest first, games without a result skipped
- `lgSeasonsWithFiles(idx, xi): string[]` newest first

Fixtures: real club names from the 2026 1st XI table in `docs/league.json` (Hessle, Cottingham, Beverley Town, Driffield Town, Welton, Walkington, Hull Strikers ×2 sides in `2026-2nd.json`), games covering: a Hessle win "Hessle - 1st XI won by 5 wickets", a home win by runs, a tie ("Match tied"), "Match drawn", "Abandoned", "Cancelled", "Beverley Town conceded", an unreadable "Result to follow", a `nosc` game, and one game whose batting + extras ≠ total. Team strings use the pipeline format `"<club> – <team>"`.

- [ ] **Step 1: Write the failing tests** in `test_league_data.py` (open site, `serve_league(page)`, then `page.evaluate`):
  - `test_club_and_xi_from_team_name`: `lgClubOf("Hull Strikers – 2nd XI") == "Hull Strikers"`, `lgXiOf(...) == "2nd"`, `lgClubOf("A – B – 1st XI") == "A – B"`.
  - `test_result_wordings`: for each fixture game, `lgResult` gives the expected `{win, kind}` (table in the test); "Result to follow" → all null.
  - `test_two_sides_same_club_result` (Review Focus 3): "Hull Strikers - 3rd XI won by 2 runs" picks the 3rd XI side.
  - `test_totals_check_matches_pipeline`: the mismatched fixture game is false, others true.
  - `test_form_last_five`: Hessle's form in `2026-1st` equals the expected list.
  - `test_missing_index_is_null`: with `serve_league(page, "none")`, `lgLoadIndex()` resolves null, no page errors.
- [ ] **Step 2: Run** `python3 -m pytest tests/frontend/test_league_data.py -q` — Expected: FAIL (`lgClubOf is not defined`).
- [ ] **Step 3: Implement** `152-league-data.js` with the signatures above (`fetch('league/…', {cache:'no-cache'})`). Matching a named winner: compare `_crestKey` of the text before " won" with each side's club key; if both sides share the club, also compare the XI.
- [ ] **Step 4: Build and run** `npm run build && python3 -m pytest tests/frontend/test_league_data.py -q` — Expected: PASS.
- [ ] **Step 5: Commit** fixtures, helper, `152-league-data.js`, test, rebuilt `docs/index.html`.

### Task 2: Page header (pickers + tabs) and the Tables tab

**Files:**
- Modify: `frontend/src/149-league-tables.js` (`LG` state, `renderLg`, new `_lgHeader`, `_lgTables`)
- Modify: `frontend/src/020-body.html` (`#page-league` header text "League"), `frontend/src/010-styles.css`
- Test: `tests/frontend/test_league_section.py`

**Interfaces:**
- Consumes: Task 1's `lgLoadIndex`, `lgFile`, `lgForm`, `lgResult`, `lgIsHessle`, `lgClubOf`.
- Produces: `LG = {y, xi:'' (detail view), m (picked XI), t:'tables'|'results'|'leaders'}`; `lgSetTab(t)`, `lgSetY(y)`, `lgPick(xi)` (each re-renders and calls `updateURL({lgt, lgs, lgx})`); `_lgBadge(teamName)` used by Tasks 3–5; containers `#lg-body` (tab content) and `#lg-side` (laptop panel).
- Ruling the plan makes: a token `LG.req` increments on each render; async results are drawn only if their token is current (Review Focus 5).

- [ ] **Step 1: Write the failing tests:**
  - `test_tabs_and_pickers_shared`: open League, pick 2nd XI, go to Results tab: the XI chip stays "2nd XI" and the URL has `lgt=results&lgx=2nd`.
  - `test_deep_link_opens_tab`: `?page=league&lgt=leaders&lgs=2025&lgx=1st` opens Leaders, 2025, 1st XI.
  - `test_old_lgxi_link_opens_detail`: `?page=league&lgxi=1st` shows the detail view (H2H), as today.
  - `test_table_has_badges_and_last5`: every row of the 2026 1st XI table has a `.crest` or Hessle logo; Hessle's Last 5 boxes equal `lgForm` from Task 1.
  - `test_table_without_file_is_unchanged` (Review Focus 1): with `serve_league(page,"none")`, no "Last 5" header, rows and points equal `LEAGUE_TABLE`, no errors.
  - `test_hessle_card`: shows "4th", "of 12", "158" for 2026 1st XI.
  - `test_latest_results_panel_laptop`: at 1280px `#lg-side` lists 5 games and "All results" opens Results; at 390px it's absent.
  - `test_quick_switch_draws_last_choice` (Review Focus 5): delay the 2026 file 800 ms, pick 2025 then immediately 2026→2025; the table shown is 2025's.
- [ ] **Step 2: Run** `python3 -m pytest tests/frontend/test_league_section.py -q` — Expected: FAIL.
- [ ] **Step 3: Implement.** Header: title line, Season chips (5 newest + "Earlier" select, as `_lgYearCtl`), XI chips, tab bar (`role="tablist"`, buttons `role="tab"` with `aria-selected`). Tables tab: Hessle card, one table (#, Team, P, W, Last 5 when a file exists, Pts), zones only via `_lgZone`, "Where we've finished, {first}–{last}" → `lgOpen(xi)`. Laptop side panel from the same file. The old side-by-side cards view is removed; `_lgDetail` is kept unchanged.
- [ ] **Step 4: Build and run** the test file and `tests/frontend/test_league_data.py` — Expected: PASS.
- [ ] **Step 5: Commit.**

### Task 3: Results tab

**Files:**
- Create: `frontend/src/153-league-results.js`; Modify `010-styles.css`
- Test: `tests/frontend/test_league_results.py`

**Interfaces:** Consumes `lgFile`, `lgResult`, `_lgBadge`, `LG`. Produces `_lgResults(el, file)`, `LG.club` (chip choice, '' = all), and calls `lgOpenCard(gameId)` from Task 4 on "Scorecard".

- [ ] **Step 1: Failing tests:**
  - `test_results_newest_first_grouped_by_date`: headings in date order newest first, formatted "Saturday 12 September".
  - `test_result_card_badges_scores_winner`: each card has two badges; the winner's name is bold; batting-first side on top; Hessle games carry `.me`.
  - `test_club_chip_filters`: choosing "Cottingham" leaves only games with Cottingham; chips start All clubs, Hessle, then A–Z.
  - `test_no_scorecard_link_for_nosc_and_abandoned`.
  - `test_unreadable_result_not_bold` (Review Focus 2): the "Result to follow" game has no bold name.
  - `test_empty_states`: no index → "League results haven't been fetched yet."; 2021 → "League results start in 2022."; broken file → "Couldn't load the 2026 results." and "Try again" reloads.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** `_lgResults`.
- [ ] **Step 4: Build and run** — Expected: PASS.
- [ ] **Step 5: Commit.**

### Task 4: Scorecard sheet

**Files:**
- Create: `frontend/src/154-league-scorecard.js`; Modify `010-styles.css`
- Test: `tests/frontend/test_league_scorecard.py`

**Interfaces:** Consumes `lgFile` (current), `lgResult`, `lgIsHessle`, `_lgBadge`. Produces `lgOpenCard(gameId)`, `lgCloseCard()`. Built on `<dialog>` with `showModal()`.

- [ ] **Step 1: Failing tests:**
  - `test_card_header_and_innings`: header has two badges and "Hessle beat Beverley Town" style headline from `lgResult`; one button per innings; first innings shown.
  - `test_batting_and_bowling_rows`: rows equal the fixture's `bat`/`bowl`; unknown balls blank; Hessle players carry the small Hessle badge.
  - `test_match_centre_link_only_for_hessle`: present for a Hessle game and calls `openMatchCentre` with Hessle's own opponent name for that date and XI; absent otherwise.
  - `test_close_and_focus` (Review Focus 4): at 390px the sheet scrolls inside itself; Escape, X and a backdrop click each close it; focus returns to the Scorecard link.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Build and run** — Expected: PASS.
- [ ] **Step 5: Commit.**

### Task 5: Leaders tab

**Files:**
- Create: `frontend/src/155-league-leaders.js`; Modify `010-styles.css`
- Test: `tests/frontend/test_league_leaders.py`

**Interfaces:** Consumes `lgFile`, `lgSeasonsWithFiles`, `lgTotalsOk`, `lgIsHessle`, `lgClubOf`, `_lgBadge`. Produces `_lgLeaders(el)`, `LG.span` ('season'|'five'), `LG.meas` (one of `runs, wkts, bavg, bowlavg, sr, econ, hs, best`).

Counting: players keyed by id (`bat[1]`, `bowl[1]`); name and club from their newest game; innings = batting rows with how-out not "did not bat"; outs exclude "not out"/"retired not out"; overs summed as balls (`6*int + decimal digit`); best bowling = most wickets then fewest runs; highest score shows "*" when not out. Games failing `lgTotalsOk` and `nosc` games are skipped.

- [ ] **Step 1: Failing tests:**
  - `test_runs_top10_matches_hand_count`: values equal a count done in the test from the fixture files.
  - `test_minimums_apply`: a batter with 4 innings is absent from Batting average; a bowler with 9.5 overs is absent from Economy; strike rate ignores innings with null balls.
  - `test_mismatched_game_left_out`: the mismatched game's runs aren't counted.
  - `test_hessle_highlight_and_count`: Hessle rows carry `.me` and the "N Hessle in the top 10" text is right.
  - `test_last_five_combines_files_and_lists_divisions`: with 2025 and 2026 files, totals add up and the divisions line names both.
  - `test_footnote_copy`: exact footnote from Global Constraints.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Build and run** — Expected: PASS.
- [ ] **Step 5: Commit.**

### Task 6: Menus, bottom bar, search, baseline

**Files:**
- Modify: `frontend/src/020-body.html` (desktop "League" dropdown after Matches with Tables/Results/Leaders calling `showPage('league',this);lgSetTab('…')`; remove League Table from Matches dropdown and Matches mobile group; new mobile League group; tabbar: League (trophy svg, `data-page="league"`) replaces Players), `frontend/src/103-global-search.js` (entry renamed "League", plus "League results" and "League leaders"), `frontend/src/102-navigation.js` only if active-state code needs the tab.
- Modify: `tests/frontend/baseline_pages.json` (via `UPDATE_BASELINE=1`)
- Test: `tests/frontend/test_league_menus.py`

- [ ] **Step 1: Failing tests:**
  - `test_desktop_league_dropdown`: three items, each opens its tab; Matches dropdown has no League item.
  - `test_bottom_bar_has_league_not_players`: labels Home, Matches, Watch, League, Menu; League is marked active on the League page.
  - `test_players_still_reachable`: the phone menu's Players group still opens Player Profiles.
  - `test_home_tile_still_opens_league`.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Build, refresh the baseline and run everything:** `npm run build && npm run check-build && UPDATE_BASELINE=1 python3 -m pytest tests/frontend/test_site_baseline.py -q && python3 -m pytest tests -q` — Expected: all pass; the baseline diff touches only the League page and menus (check with `git diff --stat tests/frontend/baseline_pages.json` and a look at the changed keys).
- [ ] **Step 5: Commit.**

## Closing checks
- Visual check at 390px and 1280px of Tables, Results, a scorecard and Leaders against the boards, with the fixtures served (screenshots via the existing `_shots` helper).
- `npm run check-build` — Expected: no difference.
- `python3 -m pytest tests -q` — Expected: all pass.

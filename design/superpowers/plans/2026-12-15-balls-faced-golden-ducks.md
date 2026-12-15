# Balls Faced and Golden Ducks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Two new batting measures in Stat Query, Balls Faced and Golden Ducks, counted only from innings with real ball counts, and the Ask box understands them.

**Architecture:** A measure flag `realBalls: true` makes the leaderboard and the list keep only rows where `realBalls(r)` (105-stats-helpers.js) is true, before aggregating. Balls Faced then reuses the `sum` aggregation on `Balls`. Golden Ducks adds one aggregation, `goldenduck`. The page adds the coverage note for any measure with the flag.

**Tech Stack:** vanilla JS in `frontend/src/NNN-*.js` → `npm run build` → `docs/index.html`; pytest + Playwright (`tests/frontend/conftest.py` `open_site`).

**Spec:** `design/superpowers/specs/2026-12-15-balls-faced-golden-ducks-design.md`

## Global Constraints
- Edit `frontend/src/*`, run `npm run build`; `npm run check-build` must pass. Never edit `docs/data*.json`. No libraries.
- Only real balls count: `realBalls(r)` (a number > 0, not `BallsEstimated`).
- The note text, exactly: "Balls are only fully recorded from 2025 (most innings from 2021, few before 2017)."
- Baseline (`tests/frontend/baseline_pages.json`) refreshed only if a page changed, and the PR says which.

## Review Focus
1. **A player whose innings all lack real balls:** he doesn't appear in either leaderboard (no "0 balls" rows). *(Task 1 test.)*
2. **The top-of-site Years filter set to an old season (e.g. 2010):** the tables are small or empty, and the page shows the usual "No results" plus the note — not an error. *(Task 1 test.)*
3. **Switching from Balls Faced back to Total Runs:** innings without real balls count again (the flag doesn't leak). *(Task 1 test.)*
4. **"ducks" in the Ask box still means all ducks; only "golden"/"first-ball" means golden.** *(Task 2 test.)*
5. **Phone at 390 px:** "Balls per inns" header and the note fit. *(Task 1 test.)*

---

### Task 1: The two measures on the page

**Files:**
- Modify: `frontend/src/127-records-page.js` (RQ_MEASURES.batting), `frontend/src/128-ask-a-question.js` (leaderboard + list), `frontend/src/147-stat-query.js` (rate label, note)
- Test: `tests/frontend/test_balls_faced.py` (create)

**Interfaces — Produces:**
- `RQ_MEASURES.batting` gains, after `ducks`:
  - `{key:'balls', label:'Balls Faced', agg:'sum', field:'Balls', realBalls:true}`
  - `{key:'goldenducks', label:'Golden Ducks (out first ball)', agg:'goldenduck', realBalls:true}`
- `runStatQueryLeaderboard` and `runStatQueryList`: when `measure.realBalls`, rows are filtered with `realBalls` before anything else. `goldenduck` counts (and in the list keeps) rows with `Runs === 0`, `Balls === 1` and a dismissal that isn't not out / retired not out.
- `_sqxRate`: a measure with `field === 'Balls'` and the count "Innings" gives `'Balls per inns'`.
- `sqxPaint`: when `_sqxMeasure().realBalls`, append `<p class="sqx-note">` with the exact note text (also on "No results").

- [ ] **Step 1: Write the failing tests** (helpers as in `test_stat_query.py`: open, `showPage('statquery')`, `sqxReset()`, `sqxSet('sq-measure', …)`):
  - `test_balls_faced_leaderboard`: the top row's value equals the max over batters of the sum of `Balls` for rows where `realBalls(r)`, its count equals that batter's number of such innings, headers end with "Innings", "Balls per inns"; the note text is present.
  - `test_golden_ducks_leaderboard_and_list`: the top value equals the max count of rows with `realBalls(r) && Runs===0 && Balls===1` and out; in `sqxMode('list')` every `_SQ_LIST.rows` row has `Balls === 1 && Runs === 0`, newest first.
  - `test_balls_faced_list_longest_first`: list rows are all `realBalls`, sorted by `Balls` descending.
  - `test_no_zero_ball_players`: no leaderboard row in `_SQ_LB_ALL` for Balls Faced has value 0.
  - `test_old_season_filter`: `setFilters(['2010'], [])` then Balls Faced shows rows or "No results", the note, and no errors.
  - `test_flag_does_not_leak`: after Balls Faced, `sqxSet('sq-measure','innings')` gives the same top count as a fresh Innings Played run.
  - `test_fits_a_phone`: at 390 px, no element in `#sqx` passes the right edge for both measures.
- [ ] **Step 2: Run and see them fail.** `python3 -m pytest tests/frontend/test_balls_faced.py -q` — Expected: fail (no such measure).
- [ ] **Step 3: Implement** the Produces list.
- [ ] **Step 4: Run** `tests/frontend/test_balls_faced.py` and `tests/frontend/test_stat_query.py` — Expected: pass.
- [ ] **Step 5: Build and commit** "Stat Query: balls faced and golden ducks".

### Task 2: Ask box

**Files:** Modify `frontend/src/128-ask-a-question.js` (ASK_MEASURES, ASK_HELP "What to count" line). Test: `tests/frontend/test_balls_faced.py` (add).

**Interfaces — Produces:** ASK_MEASURES entries placed before `/\bducks?\b/` and before the `highscore` entry:
- `[/\b(?:golden|first[- ]ball|1st[- ]ball|king) ducks?\b/, 'batting', 'goldenducks']`
- `[/\bballs? faced\b|\blongest innings\b|\bmost balls\b/, 'batting', 'balls']`
- "longest innings" also sets the list view (every innings, longest first).

- [ ] **Step 1: Failing test** `test_ask_balls_and_golden_ducks`: `askParse` gives `goldenducks` for "most golden ducks" and "first-ball ducks since 2020" (yearfrom '2020'); `balls` for "most balls faced for the 2nd xi" (team '2nd'); `balls` with view 'list' for "longest innings"; "most ducks" still gives `ducks`.
- [ ] **Step 2: Run and see it fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `test_balls_faced.py`, `test_stat_query.py`, `test_matches_played.py`, then the whole suite `python3 -m pytest tests -q`; refresh the baseline only if a page changed.
- [ ] **Step 5: Build and commit** "Ask box: balls faced and golden ducks".

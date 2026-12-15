# Pairs and Partnerships Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a Partnerships category to Stat Query and a Together section plus a Partners card on the player profile.

**Architecture:**
- Partnership rows (`CRICKET_DATA.partnerships`, from data-detail.json) are normalised once into Stat Query rows: the match's home/away, result and innings are looked up, and a `Pair` name is added. The existing aggregators then handle every measure except "average stand".
- The profile reuses `_pf2Cache()` (games per player) and `_pf2Agg(player, keys)` (figures over a set of games) for the with/without numbers.

**Tech Stack:** vanilla JS in `frontend/src/NNN-*.js`, built into `docs/index.html` by `npm run build`; tests are pytest + Playwright (`tests/frontend/conftest.py` `open_site`).

**Spec:** `design/superpowers/specs/2026-12-15-pairs-and-partnerships-design.md`

## Global Constraints

**Repo rules (CLAUDE.md):**
- Edit `frontend/src/*` and run `npm run build`; `npm run check-build` must pass.
- Never edit `docs/data*.json`.
- No new libraries and no decorative animation.
- Refresh `tests/frontend/baseline_pages.json` with `UPDATE_BASELINE=1` only for intended changes, and say so in the PR.

**From the spec:**
- **Partnership labelling:** every partnership panel says "from games with full scorecards" (spec, Rules).
- **Small samples:** with-and-without figures need 5+ games on each side, otherwise "–" and a short note.
- **Who counts:** `NOT_PLAYERS` never appear as a partner or in a pair.
- **Average stand** = runs ÷ completed (not unbroken) stands, the site's existing definition.
- **Top-of-site filters:** the Years and Team filters (`getFiltered`) apply.
- **Speed:** a pair's numbers are worked out only when asked for; nothing new runs when a page opens unless that page shows it.
- **Win %** = wins ÷ games with a result (W or L), as on the profile's "Team win % with him".

## Review Focus

1. **Fresh visit, detail data not loaded yet:** Partnerships in Stat Query and the profile's Together/Partners show "Loading scorecards…", then fill in after `DETAIL_READY`, with no errors. *(Tests in Tasks 1 and 4.)*
2. **Only unbroken stands:** a pair whose only stands are unbroken shows "–" for average stand, not Infinity or NaN, and the highest stand shows `*`. *(Task 1.)*
3. **A pair that never batted together, or two players who never played together:** zeros and plain sentences ("Never batted together"), no NaN. *(Task 4.)*
4. **The Years or Team filter at the top of the site is set:** partnership leaderboards and the Partners card respect it. *(Task 1.)*
5. **A phone (390 px):** the new Stat Query category, the Together section and the Partners card don't overflow the screen. *(Tasks 2 and 5.)*

---

### Task 1: Partnership rows and the Stat Query calculations

**Files:**
- Modify: `frontend/src/127-records-page.js` (RQ_MEASURES)
- Modify: `frontend/src/128-ask-a-question.js` (rows, filters, leaderboard, list)
- Modify: `frontend/src/020-body.html` (a hidden builder control `sq-wicket`)
- Test: `tests/frontend/test_partnerships_query.py`

**Interfaces:**
- **Produces:**
  - `sqPartnershipRows(): Array<{Date, Team, Opponent, 'Home/Away', 'W/L', Innings, Wicket, Runs, Unbroken, Batter1, Batter2, Pair}>`
    - `Pair` = the two names sorted and joined by `' & '`.
    - `'Home/Away'` and `'W/L'` come from the match (Date and Team).
    - `Innings` = 1 when the match's `Bat/Field First` is `'Bat'`, else 2.
    - Rows where either batter is in `NOT_PLAYERS` are dropped.
    - Cached per `CRICKET_DATA.partnerships` array.
  - `RQ_MEASURES.partnerships`, in this order:
    - `{key:'runs', label:'Runs Together', agg:'sum', field:'Runs'}`
    - `{key:'stands', label:'Stands', agg:'count'}`
    - `{key:'avg', label:'Average Stand', agg:'standavg', needsMin:true}`
    - `{key:'highest', label:'Highest Stand', agg:'max', field:'Runs'}`
    - `{key:'fifty', label:'50+ Stands', agg:'threshold', field:'Runs', min:50}`
    - `{key:'hundred', label:'100+ Stands', agg:'threshold', field:'Runs', min:100}`
  - Builder control `<select id="sq-wicket">`: options '' (Any wicket) and 1st to 10th, with values '1' to '10'. It is cleared by `sqReset()`.
  - Leaderboard rows for partnerships, with the name field `Pair`:
    - The count label is `Stands`, and the min label is `Min stands`.
    - The highest stand's value is `Runs` plus `*` when that stand was unbroken.
    - `window._SQ_LB` and `_SQ_LB_ALL` are set, as for the other categories.
  - `sqApplyFilters(rows, 'partnerships')`:
    - `sq-wicket` filters on `Wicket`.
    - `sq-player` containing ' & ' matches `Pair` exactly; otherwise it matches Batter1 or Batter2.
    - The position filter is ignored.
  - List view: `runStatQueryList('partnerships')` sets `window._SQ_LIST = {cat:'partnerships', rows}`, newest first, or highest first for `highest` and the thresholds.

- [ ] **Step 1: Write the failing tests** in `tests/frontend/test_partnerships_query.py`. Each test opens the site, waits for `_loadDetailData()` and `DETAIL_READY`, then sets controls with `sqxSet` / `sqxMode`.
  - `test_rows_are_normalised`:
    - every row has a `Pair` equal to the sorted names joined by " & ";
    - every row's Innings is in {1, 2} and its 'Home/Away' is in {'Home', 'Away'};
    - no name is in `NOT_PLAYERS`;
    - `len(rows)` equals the raw partnerships that have no NOT_PLAYERS name.
  - `test_runs_together_leaderboard`: the first row's value equals the largest sum of Runs per Pair, computed in the test from `sqPartnershipRows()`; the count equals that pair's stand count; the count header is "Stands".
  - `test_average_stand_uses_completed_stands`: for the top row, value == round(runs / completed, 1); a pair whose stands are all unbroken does not appear; every row's count ≥ 10 (the default minimum).
  - `test_highest_stand_marks_unbroken`: the first value == max Runs; it ends with "*" exactly when that stand was unbroken.
  - `test_wicket_and_player_filters`:
    - with `sq-wicket`='1', every listed stand (list view) has Wicket 1;
    - with `sq-player`=a batter, every stand includes that batter;
    - with `sq-player`="A & B" (a pair), only that pair's stands appear.
  - `test_site_year_filter_applies`: after `setFilters(['2024'], [])`, every listed stand's Date starts with 2024.
  - `test_before_detail_loads`: on a fresh page with `data-detail.json` routed to a delayed response, choosing Partnerships shows "Loading scorecards" with no page errors, and rows appear once DETAIL_READY.
- [ ] **Step 2: Run it and see it fail.** Run `python3 -m pytest tests/frontend/test_partnerships_query.py -q`. Expected: FAIL, with `sqPartnershipRows is not defined`.
- [ ] **Step 3: Implement.**
  - `sqPartnershipRows()` and the `standavg` aggregator, in `runStatQueryLeaderboard`: sum Runs, count the stands that aren't Unbroken, and null when zero or under the minimum.
  - The `partnerships` entries in its `dataMap` and `nameField` (`Pair`).
  - The filter cases above, and the list view.
  - When `!DETAIL_READY`, the partnerships category calls `_loadDetailData()` and leaves `_SQ_LB` empty with `window._SQ_LOADING = true`. The page re-renders on its own when the data arrives.
- [ ] **Step 4: Run the tests and see them pass.** Same command. Expected: all pass.
- [ ] **Step 5: Run the build and commit.** Run `npm run build` and `npm run check-build`, then commit: "Stat Query: partnerships rows and measures".

### Task 2: Stat Query page: the Partnerships category on screen

**Files:**
- Modify: `frontend/src/147-stat-query.js`
- Modify: `frontend/src/020-body.html` (styles only, if needed)
- Test: `tests/frontend/test_partnerships_query.py` (add)

**Interfaces:**
- **Consumes:** Task 1's rows, measures, `sq-wicket` and `_SQ_LOADING`.
- **Produces:**
  - The sidebar segment gains `['partnerships', 'Partnerships']` after Fielding.
  - For partnerships, the SITUATION group shows a Wicket select (`data-sel="sq-wicket"`) in place of Batting position.
  - `_sqxState()` includes `'sq-wicket'`.
  - The rate column for a count of "Stands" is labelled `Per stand` (in `_sqxRate`).
  - The Every-innings tab reads "Every stand".
  - Pair rows show both players' faces, using `_sqxFace` on each name.
  - Tapping a pair drills into that pair: `sq-player` is "A & B" and groupby is season.
  - The list view renders each stand as: date and XI, the pair, Runs (`*` if unbroken), then "1st wkt" and so on. It opens the scorecard like the innings list does.
  - Every partnerships view ends with the note "From games with full scorecards (mostly 2017 onwards)."

- [ ] **Step 1: Write the failing tests.**
  - `test_partnerships_tab_on_screen`:
    - the category button exists;
    - choosing it gives the title "Most runs together";
    - the headers are Player, Runs Together, Stands, Per stand;
    - the full-scorecards note is present.
  - `test_drill_into_pair`: tapping the first row gives `_sqv('sq-player')` containing " & " and a season chart with bars.
  - `test_every_stand_list`: the "Every stand" tab lists stands, and tapping one calls `openMatchCentre` (spy it).
  - `test_wicket_select_replaces_position`: in partnerships, the sidebar has `select[data-sel="sq-wicket"]` and no `sq-position`.
  - `test_partnerships_fit_a_phone`: at 390 px, nothing in `#sqx` extends past the viewport in any mode.
- [ ] **Step 2: Run it and see it fail.** Expected: no Partnerships button.
- [ ] **Step 3: Implement** the items listed under **Produces** above.
- [ ] **Step 4: Run the tests and see them pass.** Run the whole `test_partnerships_query.py` and `test_stat_query.py`.
- [ ] **Step 5: Build and commit.**

### Task 3: Ask box understands partnerships

**Files:**
- Modify: `frontend/src/128-ask-a-question.js` (ASK_MEASURES, the wicket phrase, `askApply`, the chips)
- Test: `tests/frontend/test_partnerships_query.py` (add)

**Interfaces:**
- **Produces:**
  - New ASK_MEASURES entries, placed before the batting ones:
    - `[/\b(?:highest|biggest|best|top) (?:partnership|stand)s?\b/, 'partnerships', 'highest']`
    - `[/\baverage (?:partnership|stand)s?\b/, 'partnerships', 'avg']`
    - `[/\b(?:fifty|50) (?:partnership|stand)s?\b|\b50\+? stands?\b/, 'partnerships', 'fifty']`
    - `[/\b(?:hundred|century|100) (?:partnership|stand)s?\b/, 'partnerships', 'hundred']`
    - `[/\b(?:runs|scored) together\b|\bpartnership runs\b/, 'partnerships', 'runs']`
    - `[/\bpartnerships?\b|\bstands\b/, 'partnerships', 'stands']`
  - `q.wicket` is parsed from "for the 1st wicket", "first wicket" or "opening stand/partnership" (= 1). `askApply` sets `sq-wicket`, and the chips show "Wicket: 1st".

- [ ] **Step 1: Write the failing test** `test_ask_partnerships`:
  - "highest partnership for the 1st wicket" → category partnerships, measure highest, `sq-wicket` '1';
  - "most runs together since 2020" → measure runs, yearfrom '2020';
  - "opening stands" → wicket '1', measure stands;
  - "most fifty partnerships for the 2nd xi" → measure fifty, team '2nd'.
- [ ] **Step 2: Run it and see it fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the test and see it pass,** together with `test_stat_query.py`, `test_accessibility.py` and `test_prelaunch.py`.
- [ ] **Step 5: Build and commit.**

### Task 4: Profile Compare tab: Together

**Files:**
- Modify: `frontend/src/143-player-profile.js`
- Test: `tests/frontend/test_pairs_profile.py`

**Interfaces:**
- **Consumes:** `_pf2Cache()` (`games[p]`: a Set of 'date|team'), `_pf2Agg(p, keys)` (`.avg`, `.bavg`, `.games`), `_pf2MatchOf(k)`, `sqPartnershipRows()` (Task 1).
- **Produces:**
  - `pf2Together(p, q)` returns:
    ```
    { both:  {games, w, l},
      pOnly: {games, w, l},
      qOnly: {games, w, l},
      pWith, pWithout, qWith, qWithout,      // _pf2Agg results
      stands: { n, runs, completed, avg, best, bestUnbroken, top } }   // top: up to 5 rows, highest first
    ```
    - `avg` is null when nothing is completed.
    - Game keys respect `getFiltered`'s Years and Team filters.
  - `_pf2TogetherHtml(p, q)` is inserted in `_pf2Compare` directly under the head section.
    - **Win %:** "Both play", "{p} without {q}" and "{q} without {p}", each as win % with "W–L in N games".
    - **With and without:** each player's batting average and bowling average, with and without the other. "–" when a side has fewer than 5 games, plus the note "Needs 5+ games each way".
    - **Partnerships:** stands, runs together, average stand and best stand (`*` if unbroken), plus the top 5 stands, each `onclick` opening `openMatchCentre`. Then the note "From games with full scorecards (mostly 2017 onwards)."
    - **If they never batted together:** "Never batted together in a game with a full scorecard."
    - **Before DETAIL_READY:** the partnerships block shows "Loading scorecards…" and calls `_loadDetailData()`.

- [ ] **Step 1: Write the failing tests** in `tests/frontend/test_pairs_profile.py`, choosing the pair with the most stands from `sqPartnershipRows()`:
  - `test_together_win_split`:
    - both.games equals the number of game keys the two players share;
    - both + pOnly + qOnly games equal p's games + q's games − both;
    - the win % on screen equals round(100·w/(w+l)).
  - `test_with_without_averages`: pWith.avg equals `_pf2Agg(p, sharedKeys).avg`, and pWithout uses p's games minus the shared ones.
  - `test_their_partnerships`:
    - stands.n and runs equal those counted from the rows for that Pair;
    - avg = runs/completed to 1 decimal;
    - five stands are listed, and the first opens the match centre.
  - `test_never_together`: two players with no shared games show 0 games, "–" and the never-batted sentence, with no "NaN".
  - `test_small_sample_dash`: a pair where one side has under 5 games shows "–" and the note.
- [ ] **Step 2: Run them and see them fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run them and see them pass.**
- [ ] **Step 5: Build and commit.**

### Task 5: Profile: Partners card

**Files:**
- Modify: `frontend/src/143-player-profile.js`
- Test: `tests/frontend/test_pairs_profile.py` (add)

**Interfaces:**
- **Consumes:** Task 4's helpers and `sqPartnershipRows()`.
- **Produces:**
  - `pf2Partners(p)` returns `{ partners: [{n, stands, runs, avg}] (3+ stands, top 5 by runs), bestWith: [{n, games, w, l, pct}] (10+ games together, top 5 by pct then games) }`.
  - `_pf2Card('Partners', …)` is added to `_pf2Profile(p)` after its existing cards. It has two lists, "Best partners" and "Best with".
    - Each name opens the Compare tab with that player chosen (`PF2.cmp = name; PF2.tab = 'compare'`, then re-render).
    - It carries the full-scorecards note under Best partners, and "Club win % when both play, 10+ games together" under Best with.
  - The card is left out when the player has neither list.

- [ ] **Step 1: Write the failing tests.**
  - `test_partners_card`: for the player with most stands, the Best partners first row equals the top partner by runs computed from the rows; the Best with first row has games ≥ 10 and the highest pct.
  - `test_partners_open_compare`: clicking a name sets the Compare tab with that player.
  - `test_partners_fit_a_phone`: at 390 px, there's no overflow on the profile tab.
- [ ] **Step 2: Run them and see them fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run them and see them pass.** Then run the whole suite: `python3 -m pytest tests -q`. Refresh the page baseline only for pages this plan changed (statquery, players), and record which ones for the PR.
- [ ] **Step 5: Build and commit.**

# League polish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Smoother League pages and fuller Leaders tables, as in the spec.
**Architecture:** Same files as the League section (152–155, 149, 020-body.html); the player card lives in a new `156-league-player.js` and reuses the scorecard `<dialog>`.
**Tech Stack:** Vanilla JS, Playwright tests with saved league files.
**Spec:** `design/superpowers/specs/2026-12-21-league-polish-design.md`

## Global Constraints
- Same as the League section plan: branch `league-polish`, edit `frontend/src` then `npm run build`, names through `_esc`, no libraries, no data-file edits, attribution lines on commits.
- Fixture changes go through `tests/frontend/fixtures/make_league.py` (real wordings: "<club> - <team> - Won", "<club> - <team> - Conceded", a "Sunday XI" side).

## Review Focus
1. A real result wording the parser still can't read → no winner, never a wrong one (test over every game in `docs/league/*.json`: count of unreadable "Won"/"Conceded" results is 0).
2. Margin for a winner whose innings is missing or a reduced-overs chase → no margin rather than a wrong one when scores don't support it (winner batting first but scoring fewer runs → no margin).
3. Sorting by an average with nobody past the minimum → the "Nobody has reached the minimum yet." line, no error.
4. The player card for a player in the five-season span opens a scorecard from an older season's file.
5. Phone width 360px: the Leaders table scrolls sideways inside its card; the page itself doesn't scroll sideways.

### Task 1: Results reading (whole-name match, conceded, worked-out margin, overs)
Files: `152-league-data.js`, `149-league-tables.js` (`_lgScore`, `_lgResLine`), fixtures, `tests/frontend/test_league_data.py`, `test_league_results.py`.
Produces: `lgResult(g, teams)` also returns `con: 'h'|'a'|null` (the side that conceded) and a computed `margin` ("by 83 runs", "by 10 wickets"); `_lgScore` adds " (overs)".
Tests: `test_won_without_margin_gets_margin_from_scores`, `test_conceded_named_side_loses`, `test_sunday_xi_team_name_read`, `test_real_files_all_readable` (Review Focus 1), `test_margin_not_invented` (Review Focus 2), `test_scores_show_overs_in_brackets`.

### Task 2: Header, seasons row, tappable teams
Files: `149-league-tables.js`, `020-body.html`, `test_league_section.py`.
Tests: `test_season_row_has_every_season_and_no_earlier_box`, `test_page_has_one_description_line`, `test_tap_team_opens_its_results`, `test_tap_hessle_card_opens_hessle_results`.

### Task 3: Leaders tables
Files: `155-league-leaders.js`, `020-body.html`, `test_league_leaders.py`.
Produces: `LG.sort = {k, dir}`, `LG.all`, `LG.q`; `lgSortBy(k)`, `lgShowAll()`, `lgSearch(q)`.
Tests: `test_batting_table_columns`, `test_bowling_table_columns`, `test_header_tap_sorts_and_reverses`, `test_show_all_lists_everyone`, `test_search_filters_by_player_and_club`, `test_minimum_only_when_sorting_by_average`, `test_nobody_past_minimum_message` (Review Focus 3), `test_phone_table_scrolls_inside_card` (Review Focus 5). Existing Leaders tests updated to the new markup.

### Task 4: Player card
Files: `156-league-player.js`, `154-league-scorecard.js` (`lgOpenCard(id, btn, season)`), `020-body.html`, `tests/frontend/test_league_player.py`.
Tests: `test_player_card_lines_match_leaders`, `test_player_games_newest_first_with_scorecard_links`, `test_five_season_card_opens_older_scorecard` (Review Focus 4), `test_card_closes_and_returns_focus`.

## Closing checks
- Screenshots at 360/390 and 1280 of Results, Leaders (batting and bowling) and a player card.
- `npm run check-build`; `python3 -m pytest tests -q` all pass; refresh the baseline only if the League entry changes (it reads no league files, so it shouldn't).

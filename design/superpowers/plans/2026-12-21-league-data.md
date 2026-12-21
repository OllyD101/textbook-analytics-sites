# League Data Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every game in each Hessle division from 2022 on is saved, with its scorecard, to `docs/league/`. The files are kept up to date by their own GitHub Action, ready for the Results, Leaders, Scouting and Live pieces.

**Architecture:**
- `pipeline/league_games.py` finds each XI's league and division per season (moved from the probe, which now imports it).
- For each division it asks the league site for results (`result_summary`), then fetches only the scorecards that are new or changed (by `last_updated`). It writes one compact file per season and XI, plus an index.
- A per-run cap on scorecards makes the first runs fill in 2022–2025 gradually, or in one go from the manual button.
- `update-league.yml` runs after each regular update and on demand. It commits only `docs/league/`.

**Tech Stack:** Python 3.12 stdlib, `pc_api` (`PlayCricketClient` / `FixtureClient`), pytest, GitHub Actions.

**Spec:** `design/superpowers/specs/2026-12-21-league-wide-design.md` (piece 1). Probe result 21 Dec 2026: the key CAN read league games. 2026 has 132 + 114 + 90 results.

## Global Constraints
- At most one Play-Cricket request a second (`pause_seconds`). The key is never printed.
- League data never enters `docs/data*.json`, `league.json` or Hessle's stats. The Action commits only `docs/league/`.
- A failure in one division never stops the others. The report says what failed, and the job still succeeds unless every division failed.
- Mode: `dry_run` writes nothing. `publish` writes files. The mode comes from `--mode`, then `PIPELINE_MODE`, defaulting to `dry_run`.
- Names are as Play-Cricket gives them, passed through `run.no_markup`.
- `config.json` gains `"league": {"first_season": 2022, "max_details": 300}`.

## Data format (decided here)
**`docs/league/<season>-<xi>.json`**
```json
{"season": "2026", "xi": "1st", "league_id": "…", "division_id": "134459", "division_name": "…", "updated": "YYYY-MM-DD HH:MM UTC",
 "teams": {"<team_id>": "Club Name – 1st XI"},
 "games": [{"id": 6123456, "d": "2026-05-02", "h": "<team_id>", "a": "<team_id>", "res": "result_description text", "lu": "last_updated",
            "inn": [{"t": "<team_id>", "r": 187, "w": 9, "o": "45.0", "x": 12,
                     "bat": [[name, player_id, runs, balls_or_null, how_out, bowler_name]],
                     "bowl": [[name, player_id, overs, maidens, runs, wickets]]}]}]}
```
- Games are sorted newest first.
- Numbers are ints, and blanks are `null`.

**`docs/league/index.json`**
```json
{"updated": "…", "files": [{"season": "2026", "xi": "1st", "file": "2026-1st.json", "division_id": "…", "division_name": "…", "games": 132}]}
```

## Review Focus
1. **A game deleted or abandoned on Play-Cricket since the last run:** it drops out of the file, and the report says so. *(Task 1 test.)*
2. **The cap is hit halfway through a division:** the saved file is still valid, holds what was fetched, and the next run carries on. A game whose scorecard isn't fetched yet keeps its listing details and `inn: []`. *(Task 1 test.)*
3. **A scorecard whose batting runs plus extras don't add up to the total:** the game is still saved, and the report lists it. *(Task 1 test.)*
4. **One division refused or unreachable:** the others are still written, the job succeeds, and the report names the failure. *(Task 2 test.)*
5. **A season for which no Hessle league match is found** (for example an XI that didn't exist): no file for it, a report line, and no error. *(Task 2 test.)*

---

### Task 1: Fetch and keep a division's games

**Files:**
- Create: `pipeline/league_games.py`
- Modify: `pipeline/league_probe.py` (use the shared division finder), `pipeline/config.json`
- Test: `tests/test_league_games.py`

**Interfaces — Produces:**
- `find_divisions(client, cfg, season, site_id) -> {xi: {"league_id": str|None, "division_id": str|None, "note": str|None}}`. This is the probe's logic moved over. The probe keeps its behaviour, and its tests pass unchanged.
- `compact_game(row, md) -> dict`. This builds one game in the format above from a `result_summary` row and a `match_detail` (`md` may be `None`, giving `inn: []`).
- `check_game(g) -> str | None`. Returns a sentence when an innings' batting runs plus `x` differ from `r`. Innings without batting rows are skipped.
- `update_division(client, existing, season, xi, league_id, division_id, budget) -> (file_dict, changes)`.
  - `budget` is a mutable `{"left": int}` shared across divisions.
  - `changes = {"added": int, "updated": int, "removed": int, "waiting": int, "checks": [str]}`.
  - It refetches a game's scorecard only if the game is new or its `lu` changed, or a previous run left it with `inn: []`.

- [ ] **Step 1: Write the failing tests** with a `FixtureClient` folder built in `tmp_path` (as `test_league_probe.py` does):
  - `test_new_division_fetches_every_game`: 4 results give 4 games, each with scorecards in the format above, and the `teams` map filled.
  - `test_incremental_only_changed`: on a second run with one `last_updated` changed, only that scorecard is fetched (count `match_detail` calls).
  - `test_removed_game_dropped` (Focus 1).
  - `test_budget_stops_and_resumes` (Focus 2): with budget 2 out of 4, there are 2 with `inn` and 2 waiting. The next run with budget 5 completes them.
  - `test_totals_check_flags_mismatch` (Focus 3).
  - `test_names_have_no_markup`: a `<b>` in a name is stripped.
  - `test_hessle_games_included`.
  - `tests/test_league_probe.py` still passes.
- [ ] **Step 2: Run them and see them fail.** `python3 -m pytest tests/test_league_games.py -q` — Expected: ImportError.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `tests/test_league_games.py tests/test_league_probe.py` — Expected: pass.
- [ ] **Step 5: Commit** "League data: fetch and keep a division's games".

### Task 2: Run it, write the files, and the Action

**Files:**
- Modify: `pipeline/league_games.py` (`main`)
- Create: `.github/workflows/update-league.yml`
- Test: `tests/test_league_games.py` (add)

**Interfaces — Produces:**
- CLI `python pipeline/league_games.py [--mode dry_run|publish] [--seasons 2022-2026] [--max-details N] [--fixtures DIR] [--out docs/league]`.
- **Default seasons:** the current season, plus every season from `first_season` with no file yet. That way the scheduled runs fill in history within the cap.
- `run(client, cfg, seasons, mode, out_dir, max_details, site_id) -> report dict`.
  - Writes the changed files and `index.json` in `publish` mode only.
  - The report lines also go to `$GITHUB_STEP_SUMMARY`.
  - Exit code 1 only when every division asked failed, or there's no token.
- **Workflow `update-league.yml`:**
  - **Triggers:** `workflow_run` of "Update dashboard from Play-Cricket" (types: completed), and `workflow_dispatch` with inputs `mode`, `seasons` and `max_details` (default 2000 for a one-go backfill).
  - **Settings:** concurrency group `update-league`, `contents: write`, timeout 90 minutes.
  - **Inputs:** passed through `env:` (never pasted into `run:`).
  - **Commit:** `git add docs/league`, commit "Update league games (…)", then `git pull --rebase --autostash` and `git push`.

- [ ] **Step 1: Failing tests:**
  - `test_dry_run_writes_nothing`.
  - `test_publish_writes_files_and_index`: file names, index entries, `games` counts and `division_name`.
  - `test_default_seasons_fill_history`: with only a `2026-1st.json` present, the default seasons include 2022–2025.
  - `test_one_division_failing_doesnt_stop_others` (Focus 4): exit 0, the others written, and the failure in the report.
  - `test_no_league_match_season` (Focus 5).
  - `test_workflow_commits_only_docs_league_and_uses_env_inputs`: the yaml's only `git add` is `docs/league`, and no `${{` appears in a `run:` line.
- [ ] **Step 2: Run and see them fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `tests/test_league_games.py tests/test_league_probe.py` and then every pipeline test (`python3 -m pytest tests -q --ignore=tests/frontend`) — Expected: pass.
- [ ] **Step 5: Commit** "League data: run, files and Action".

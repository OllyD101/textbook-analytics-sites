# League Access Probe Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A manual GitHub Action that answers whether Hessle's Play-Cricket key can read the league's division games and other clubs' scorecards, and what those scorecards contain. It changes no data.

**Architecture:**
- `pc_api` gains `result_summary(site_id, season, division_id)`, plus the matching saved-file reader. Its errors also carry the HTTP status, never the URL.
- `pipeline/league_probe.py` finds, for one season, each Hessle XI's league id and division from Hessle's own league matches. It asks for the division's results and opens one non-Hessle scorecard. It prints a plain report.
- `.github/workflows/league-probe.yml` runs it on demand.

**Tech Stack:** Python 3.12 stdlib, pytest with `FixtureClient` saved responses, GitHub Actions.

**Spec:** `design/superpowers/specs/2026-12-21-league-wide-design.md` (piece 1, the probe).

## Global Constraints
- **The key:** read only from `PLAY_CRICKET_API_TOKEN`. Never print a URL or the key, including in errors.
- **Request rate:** no more than one Play-Cricket request a second (`pause_seconds` from config, default 1.0). The probe makes at most about 12 requests.
- **No writes:** the probe writes no file in `docs/` and commits nothing. Its report goes to the job log and to `$GITHUB_STEP_SUMMARY` when set.
- **Names:** the probe prints counts and field coverage, and no player names.

## Review Focus
1. **The key is refused (HTTP 401/403) or the league site returns an empty list:** the report says which, per XI, and the job still succeeds, so Olly sees the answer and not a red cross. *(Task 1 test.)*
2. **A season where an XI's first few Hessle matches aren't league games** (friendlies or cups first): the probe looks further, up to 8 matches, before saying "no league division found". *(Task 1 test.)*
3. **The listing row has no `league_id` but the scorecard does, or neither does:** the probe uses whichever is there, or reports "no league id". *(Task 1 test.)*
4. **No token set:** a one-line "PLAY_CRICKET_API_TOKEN is not set" and exit code 1. *(Task 1 test.)*
5. **The division's results are all Hessle games:** the probe reports "no other club's game to open" and doesn't call that a failure. *(Task 1 test.)*

---

### Task 1: The probe

**Files:**
- Modify: `pipeline/pc_api.py`
- Create: `pipeline/league_probe.py`, `.github/workflows/league-probe.yml`
- Test: `tests/test_league_probe.py`, with saved responses in `tests/fixtures/league_probe/`

**Interfaces — Produces:**
- `PlayCricketClient.result_summary(site_id, season, division_id) -> list[dict]`, from `result_summary.json` (key `result_summary`).
- `FixtureClient.result_summary(...)` reads `result_summary_<division_id>_<season>.json`. A file holding `{"_status": 403}` makes it raise `PlayCricketError("result_summary.json refused (HTTP 403)")`, standing in for a refusal.
- `PlayCricketError` messages from `_get` include `(HTTP <code>)` when the failure was an HTTP error. A 4xx is not retried. Never the URL.
- `league_probe.probe(client, cfg, season) -> dict`, shaped `{"season", "xis": {xi: {"league_id", "division_id", "results": int | None, "error": str | None, "sample": {"match_id", "innings", "batters", "balls_share", "bowlers"} | None, "note": str | None}}}`.
  - `balls_share` is the share of batting rows with balls > 0, rounded to 2 places.
- `league_probe.report_lines(result) -> list[str]` gives one headline per XI, for example:
  - "1st XI: division 12345 — 132 results; sample scorecard 2 innings, 21 batters (86% with balls), 11 bowlers"
  - "2nd XI: league site refused (HTTP 403)"
  - …then a last line "Answer: the key CAN read league games" or "Answer: the key CANNOT read league games".
- CLI: `python pipeline/league_probe.py --season 2026 [--fixtures DIR]`.
- Workflow: `workflow_dispatch` with a `season` input (default `2026`), the token from `secrets.PLAY_CRICKET_API_TOKEN`, the site id from `vars.PLAY_CRICKET_SITE_ID`, and `permissions: contents: read`. No checkout write and no commit.

- [ ] **Step 1: Write the failing tests** using saved fixtures (a `matches_2026.json` listing with Hessle 1st/2nd/3rd league matches and one friendly first; `match_*.json` details with `league_id` and `competition_id`; `result_summary_<div>_2026.json` with Hessle and non-Hessle games):
  - `test_probe_reads_a_division`: 1st XI gets the right `division_id`, `results == len(file)`, and a sample from a non-Hessle game with the expected counts and `balls_share`.
  - `test_refused`: a `{"_status": 403}` file gives `error` containing "HTTP 403", and `report_lines` ends with "Answer: the key CANNOT read league games".
  - `test_skips_friendlies`: the first match being a friendly still finds the division (Review Focus 2).
  - `test_league_id_from_scorecard`: the listing lacks `league_id` and the scorecard has it, so it is found. With neither, `note == "no league id"` (Focus 3).
  - `test_only_hessle_games`: the note is "no other club's game to open" and it isn't counted as an error (Focus 5).
  - `test_no_token_exits_1`: running the CLI with no token and no `--fixtures` exits 1 with that single line (Focus 4).
  - `test_http_status_in_error_never_url`: a `_get` stubbed to raise `urllib.error.HTTPError(url_with_key, 403, …)` gives a message containing "HTTP 403" and not "api_token".
- [ ] **Step 2: Run them and see them fail.** `python3 -m pytest tests/test_league_probe.py -q`. Expected: ImportError or AttributeError.
- [ ] **Step 3: Implement** the Produces list.
  - Find the XI with `run.hessle_xi`.
  - Look at up to 8 of that XI's matches per season for a `competition_type == "League"` detail.
- [ ] **Step 4: Run** `tests/test_league_probe.py` plus `tests/test_pipeline.py tests/test_pc_detail.py`. Expected: pass.
- [ ] **Step 5: Commit** "League access probe (manual Action)".

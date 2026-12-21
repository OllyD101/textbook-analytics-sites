# League-wide games: results, leaderboards, scouting and live scores

## Intent
Olly wants the site to cover the leagues Hessle play in, not only Hessle's own games, so that it can:
- show every result in a division,
- rank players across the division,
- scout the next opponent,
- show live scores from across the league on match days.

Today the site keeps only Hessle's games. It also already knows each XI's division per season (from a Hessle league match's `competition_id`) and saves every division's table to `docs/league.json`.

## Scope (decided with Olly)
- **Seasons:** 2022 to 2026, then every new season. Older seasons can be added later without design changes.
- **Divisions:** the divisions Hessle's XIs played in each season. That is 15 division-seasons (3 XIs × 5), already listed in `league.json` history.
- **Pieces, in this order. Each piece is its own plan and pull request:**
  1. League data
  2. Results
  3. Leaderboards
  4. Scouting
  5. League-wide live scores

## Goals
- **Results:** every division game, with the full scorecard one tap away, and a form guide (last five results per team) beside the table.
- **Leaderboards:** runs, wickets, averages and so on for every player in a division and season, plus "last 5 seasons" combined for the division Hessle are in now.
- **Scouting:** for Hessle's next fixture per XI, the opponent's recent results (against anyone), their best batters and bowlers this season and last, and the head-to-head with Hessle.
- **Live:** on match days, every game in each Hessle division updating on the Live tab, with Hessle's own games first.

## Non-goals
- No change to Hessle's own data, stats, ratings, awards or fantasy. League games never feed Hessle numbers.
- No divisions Hessle didn't play in. No cups or friendlies of other clubs.
- No player profile pages for other clubs' players (leaderboard rows only).

## Anti-goals (failure even if it works)
- Pages that don't show league data get slower or download more.
- League data overwrites or mixes into `data.json`.
- An access problem silently breaks the regular data update. League fetching must fail on its own, with a clear report, and leave Hessle's update untouched.
- More than one Play-Cricket request a second, or hammering the API on match days.

## Constraints
- Play-Cricket API v2 with Hessle's key (`PLAY_CRICKET_API_TOKEN`, a GitHub secret). Division games come from `result_summary.json?site_id=<league site id>&season=&division_id=` and scorecards from `match_detail.json`. The league site id is the `league_id` on a Hessle league match.
- **Unknown:** whether Hessle's key may read the league site. Piece 1 starts with a probe that answers this before anything else is built.
- Data files are written only by the pipeline (CLAUDE.md). The front end is vanilla JS in `frontend/src`, built to `docs/index.html`, phone first, no libraries.
- Other clubs' players appear only as Play-Cricket publishes them (name and player id).

## Approaches considered
- **(a) Separate league files per division-season, fetched incrementally (picked).** One file per season and XI's division (`docs/league/<season>-<xi>.json`) holds that division's results and compact scorecards. A small index (`docs/league/index.json`) lists the files and is the only one loaded up front, and only by league pages. Updates fetch only results entered since the last run (`from_entry_date`). Each page downloads just what it shows; a bad fetch only affects one file.
- **(b) One big league file.** Simpler, but every League page visit downloads every season (several MB). Rejected for phone users.
- **(c) Fetch from Play-Cricket in the browser.** It would expose the API key, so it was ruled out.

## Design by piece
1. **League data (pipeline).**
   - **Probe:** a manual GitHub Action reports, for one division, how many results and one scorecard came back, or the exact refusal.
   - **Fetcher:** `pipeline/league_games.py`, run after the normal update, with its own report section and its own failure handling.
   - **Each game:** id, date, division, home and away team (club + XI name as Play-Cricket gives it), result text, both innings totals, and the scorecard. The scorecard is batting (name, id, runs, balls, how out, bowler) and bowling (name, id, overs, maidens, runs, wickets), keyed compactly like `data.json`.
   - **Hessle's own games** appear in the results list, and their scorecards come from Play-Cricket like any other game, so the league files stand alone.
   - **Cost:** the one-off backfill is about 1,800 scorecards at one request a second, roughly 35 minutes, run as a manual Action. Later runs fetch only new and changed games.
   - **Data checks** in `pipeline/check_data.py`: every game in the index has a file entry, and totals match the scorecards.
2. **Results (front end).**
   - A League page with Season and XI pickers (defaults: latest season, 1st XI).
   - Tabs: Table (existing table plus a form column), Results (newest first, grouped by date), and a scorecard view on tap.
3. **Leaderboards.** On the League page, a Leaders tab per division and season, plus "Last 5 seasons":
   - Batting: runs, average (min innings), strike rate (real balls only, as `realBalls`), highest score.
   - Bowling: wickets, average, economy, best figures.
   - Hessle players are highlighted. The look reuses Stat Query's table.
4. **Scouting.**
   - On the home page's next-fixture card and the fixtures list, a "Scout" link opens the opponent's card.
   - The card shows their last five results, table position, top three batters and bowlers this season (last season early on), and Hessle's head-to-head from Hessle's own data.
5. **Live.**
   - `pipeline/livescore.py` also watches every game in each Hessle division on match days, found from `result_summary` / `matches` for today.
   - Rows go in the same Supabase `live_scores` table, marked as not Hessle. Alerts stay Hessle-only.
   - The Live tab gains an "Around the league" list under Hessle's games.
   - Polling stays every 5 minutes. About 15–18 games a Saturday is roughly 10 seconds of requests.
   - It can only be tested properly in April. Until then it is tested with saved match files, like the existing live tests.

## Left to the builder
- Exact file field names and compaction.
- How team names are shown (club vs XI).
- Leaderboard minimums.
- Scouting layout.
- Where the League page sits in the menu (next to Fixtures).

## Settled after the builder check (my calls, for Olly to check)
- **Where the fetch runs.** A separate workflow, `update-league.yml`, runs after the regular update. It has its own concurrency group, commits only `docs/league/*`, and follows the same `PIPELINE_MODE` dry-run default. A failure there never touches Hessle's commit. A manual "backfill" input fetches 2022 to 2025 once. Repo growth is acceptable: about 3–4 MB once, then small daily changes in a few files.
- **"Last 5 seasons" leaderboards** combine the divisions that XI actually played in each season, its league path. The page lists those divisions and seasons above the table, so mixed standards are visible. Per division-season tables stay the main view.
- **Incomplete scorecards.**
  - Strike rate counts only innings with real balls, and needs at least 5 such innings.
  - Bowling averages need a minimum of 10 overs.
  - A game whose totals don't match its scorecard is still shown. It is listed in the pipeline report and left out of the leaderboards.
- **Team identity.** The league files store Play-Cricket's team ids. The pipeline matches Hessle's fixtures to them by id where the fixture has one, otherwise by club-name matching (reusing `aliases.json` style). Unmatched names appear in the report.
- **Live rows.** No Supabase schema change. `live_scores.data` is JSON, so a league game is a row with `"hessle": false` inside `data` and a `game_key` prefixed `lg-`. Alerts read only Hessle rows. On a Saturday that's about 18 extra rows, upserted every 5 minutes, well within free-tier limits.

## Olly's answers (21 Dec)
- **Names:** shown exactly as Play-Cricket shows them publicly. If Play-Cricket hides or abbreviates a name (e.g. a junior), it is shown the same way here. Olly mentions it to the league before the pages go live. League data never feeds Hessle's stats.
- **Order:** plan and build only piece 1 (the access probe, then the league data) now. Pieces 2–5 are planned once the probe has answered.
  - If the key is refused, the options are: a club officer asks the league or Play-Cricket for access, or a reduced version is built from what is reachable.
- The settled calls above are approved.

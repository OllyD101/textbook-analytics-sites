# Hessle Live: the Watch page as a matchday companion

## Why

Olly wants something new for 2027 that interests people outside the club (rival clubs' players and families, potential players, sponsors and other clubs) and is enjoyable for the current team. Hessle streams games on YouTube with a FrogBox kit. FrogBox already puts a live scoreboard and sponsor graphics on the stream, and it can't take a custom overlay, so the stream itself can't be changed. Hessle Live adds what FrogBox can't show, on the club's own site, next to the stream: who these players are, what today means for them, and how this fixture has gone over 20 years.

Olly will advertise the page on matchdays, for example in posts and the YouTube description. It's the link people open to watch.

## Goals

- One page to watch a Hessle game: the stream plus a live panel that gives context.
- Phone first. On a laptop, the stream and panel sit side by side.
- Works for all three XIs, including when two or three play at once.
- Works with no stream (the panel alone) and before, between and after play.
- Close to live. The faster feed (below) comes last; until then the page uses the existing feed.

## Non-goals

- No overlay or changes to the FrogBox stream itself.
- No ball-by-ball commentary. Play-Cricket's match detail has no ball-by-ball data.
- No new accounts or sign-in. Fantasy points shown here are read-only.
- No separate new page or URL scheme. This upgrades the existing Watch page (`showPage('watch')`), so links already shared keep working.

## Anti-goals (a failure even if it works)

- Numbers on the panel that disagree with the site elsewhere: career totals, appearance numbers and milestones must use the same rules as the player pages (`fxGames`, `_pf2Agg`, the "Next milestones" steps) and as `appearances.py`.
- A panel that falls far behind the video. That's why the faster feed is part of the project.
- A heavy page on phones: no new libraries and no decorative animation (CLAUDE.md).

## What exists today

- **Watch page** (`frontend/src/131-youtube-streams.js`, `renderWatch`): embeds the channel's live stream when `docs/live.json` says it's live (the `youtube.py --live` job). Otherwise it shows past streams.
- **Live scores** (`pipeline/livescore.py` → Supabase table `live_scores`, written every 5 minutes on matchdays by `.github/workflows/watch-live.yml`; the site reads it every minute in `132-off-season.js`, `loadLiveScores`). Each game holds the status, the innings (runs, wickets, overs, a batting card with name/runs/balls/out/how text, bowling with name/wickets/runs, the two batters at the crease, the best bowler), the chase and the result.
- **Stats** in `docs/data.json` (2006 to now), with career aggregates in `_pf2Cache()`/`_pf2Agg()`, games in `fxGames()`, head-to-head data per opponent, and opposition players in `data-detail.json`.
- **Fantasy points rules** in `pipeline/fantasy.py` `POINTS` (run 1, six 2, fifty 10, hundred 20, duck −8, wicket 12, maiden 4, four-for 8, five-for 16, catch 5, stumping 8, run out 10, three catches 4, MoTM 10, win 3), plus the 2027 rating bonus (3/2/1 for the top three match ratings).

## Approaches considered (freshness of the live numbers)

1. **Existing feed**: a GitHub job every 5 minutes, often 5–10 minutes late. Nothing new is needed, but the panel trails the video badly.
2. **Faster feed through Supabase** (chosen by Olly): a Supabase Edge Function fetches Play-Cricket for today's Hessle games at most every ~30 seconds, only while someone has the page open. It saves the result to `live_scores` so that many viewers still means one request. The Play-Cricket API token is kept as a Supabase secret. **Olly chose this, to be built last.** The page is built first on the existing feed, which is the same table, so the page itself doesn't change when the faster feed arrives.

## The page

Layout: on a phone, the stream (16:9) on top and the panel below. On a laptop (≥ 1000px), the stream on the left and the panel on the right, the same height. Chips at the top pick the game (1st · 2nd · 3rd) when more than one Hessle game is on today. Default: the game being streamed, otherwise the 1st XI. The stream shows only for the game that `live.json` says is live; the other games show the panel alone.

Below that, the Watch page's existing list of past streams carries on unchanged.

### Panel states

- **Not started** (a game today, no score yet): Hessle's XI in batting order with appearance numbers (from the team sheet, see the data changes), with any debut or 50th appearance marked in gold as in the lineup videos, then the head-to-head.
- **Live**: the tabs below.
- **Innings break**: "Driffield need 187 to win", the first-innings summary, then the tabs.
- **Result**: the result line and a link to the full match centre (`openMatchCentre`) once the game is on the site; until then, the final scorecard.
- **No Hessle game today**: the existing Watch page, as now.

### Tabs (when live)

1. **Live**
   - Score, overs, run rate, and the chase (need X from Y balls, required rate).
   - Both batters: today's runs and balls, then that player's season and career runs from the site's data (before today), and the career milestone in reach today. Milestones use the same steps as "Next milestones" (runs every 250, every 500 after 1,000; wickets every 25, every 50 after 100) and show only when today's figures could reach them ("Cooper: 33 more for 4,000 career runs"). When a milestone is passed during the game, the line turns gold: "Cooper passes 4,000 career runs".
   - When Hessle bowl: each Hessle bowler's figures today with career wickets and the wicket milestone in reach, in the same way.
   - For an opposition batter or bowler, show their record against Hessle if they're in `data-detail.json` (runs and wickets against Hessle in previous games).
2. **Scorecard**: both innings, with the batting card (how out, runs, balls, 4s, 6s), extras, total and bowling (O, M, R, W), in the match centre's table style.
3. **Head-to-head** (today's opponent, all games since 2006, this XI and all XIs): won/lost/drawn, the last meeting and its result, the highest Hessle score and best bowling against them, Hessle's top three run scorers and wicket takers against them, and their players with the best record against Hessle.
4. **Fantasy**: live fantasy points for Hessle players in today's game, worked out on the page from the live card with `POINTS`, highest first, with a "provisional" note. The win bonus and MoTM appear only at the result; the rating bonus isn't shown (ratings come after the game). Shown for all three XIs: `fantasy.py` `season_points` counts every XI's games (the 3rd XI's Sunday games count in that weekend's gameweek). *(Claude's call, following the code.)*

## Data changes

`pipeline/livescore.py` `summarise()` keeps more of each card (all from the match detail it already fetches):
- batting rows: fours and sixes; fielder and bowler full names (for catches and fantasy)
- bowling rows: overs and maidens
- the Hessle team sheet (`players` block): names in batting order, once it's entered
- Play-Cricket names go through the same alias matching as the main pipeline (`Names` with `aliases.json` and the player-ID map in `pipeline/state.json`), so the panel can join them to the site's stats. Each batting, bowling and team-sheet row keeps the Play-Cricket name and adds the site name (`site`).
- *(Claude's call)* The pipeline also writes `docs/pc-players.json`: Play-Cricket player ID → site name, from `state.json` plus `aliases.json`, refreshed each run. These are names already shown publicly on the site. The Edge Function and the page both use it, so the Python and TypeScript summaries resolve names the same way.

Older `live_scores` rows without these fields still render (missing fields are just left out).

## The faster feed (last)

- A Supabase Edge Function `live-refresh` that the page calls when it's open on a matchday. If today's `live_scores` rows are older than 30 seconds, it fetches Play-Cricket match details for today's Hessle games, runs the same summary as `livescore.py` (ported to TypeScript, with a shared test fixture checking both give the same output), and upserts. It returns quickly either way. One fetch at a time (a lock row), with a cap on calls per minute.
- The page polls `live_scores` every 30 seconds while a game is live and the tab is visible, and calls `live-refresh` at most every 30 seconds.
- The GitHub job stays as a fallback.
- *(Claude's call)* **Live alerts keep working.** Today `livescore.py` sends wicket, milestone and result alerts by comparing the new score with the saved row. Once the Edge Function keeps that row fresh, the comparison would find nothing new. So the GitHub job keeps its own "last alerted" snapshot per game (a `last_alerted` column on `live_scores`) and compares with that instead. Alerts stay on the 5-minute job; they don't move into the Edge Function.
- *(Claude's call)* **Measure before building it.** The faster feed only helps if Play-Cricket's match detail updates within about 30 seconds of the scorer's app. The first step of this phase is to measure that on a real 2027 matchday (or a friendly), logging how often the match detail actually changes. If it only updates every few minutes, the Edge Function is dropped and the page polls the existing feed every 60 seconds.
- Setup Olly does once: add `PLAY_CRICKET_API_TOKEN` and `PLAY_CRICKET_SITE_ID` as Supabase secrets, and deploy the function (Claude writes step-by-step instructions).

## Testing

- Front end: Playwright tests in `tests/frontend` with injected `LIVE_SCORES` and `STREAMS` for each state (not started, live while batting, live while bowling, innings break, result, two games at once, no stream). They check the tabs' content, that career totals match `_pf2Cache`, that milestones follow the profile steps, and that fantasy points match `fantasy.py` for the same card. The phone and desktop layouts are checked with screenshots.
- Pipeline: the `summarise()` additions are tested with a fixture match detail.
- Edge Function: unit test of the summary port against the same fixture, plus a dry-run mode.
- Baseline refreshed only for the Watch page (an intended change), noted in the PR.

## Constraints

- `docs/index.html` is built from `frontend/src/*` (`npm run build`). Don't edit data files. Work on a branch with PRs, never pushing to main (CLAUDE.md).
- No new front-end libraries. Respect reduced motion.
- Supabase anon key access is read-only for `live_scores`; the Edge Function writes with the service role.

## Settled by Claude (from the review)

- Fantasy tab for all three XIs (follows `fantasy.py`).
- Name matching through a published `docs/pc-players.json`.
- Alerts keep their own snapshot so the faster feed doesn't silence them.
- The faster feed is measured on a real matchday before it's built.
- One stream at a time: `live.json` describes one stream, so only that game shows video.
- Appearance numbers = games on the site before today, plus one, as in the lineup videos (`appearances.py` in the matchday-videos kit).

## Left to the builder

- Exact visual styling within the site's existing match-centre look (`mc2-*` classes).
- How the head-to-head handles opponents renamed over time (use the alias-resolved names already in `data.json`).
- How the faster feed's lock and rate cap are implemented.
- Whether the build happens in one PR or two (page first; faster feed second is fine).

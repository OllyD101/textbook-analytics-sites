# Automatic updates from Play-Cricket

Once switched on, the dashboard updates itself. GitHub checks Play-Cricket every 30 minutes on Saturday and Sunday afternoons and evenings (and bank holiday Mondays, worked out automatically), and once each weekday evening. A one-off extra bank holiday, such as a jubilee, goes in `extra_bank_holidays` in `config.json`. When a new or corrected scorecard appears, it converts it, checks it, and publishes it. You don't need to do anything after a match, apart from Man of the Match (see below).

## How it works

1. `pipeline/run.py` asks Play-Cricket which Hessle matches are new or changed (all three XIs).
2. It downloads each scorecard and converts it into the dashboard's format, calculated exactly as the existing data is.
3. It runs the same safety checks as the Data Quality page. **A new scorecard that can't be right is held back** (7 balls in an over, batters adding up to more than the total, a card that has lost its players) and everything else goes up. A GitHub issue says which game and why. If something already on the site is impossible, nothing is published and the job fails, which makes GitHub email you.
4. It updates `docs/data.json` and `docs/league.json`, and the site refreshes.

Every update is a commit, so the full history is kept and any change can be undone.

## One-time setup

Everything happens in the GitHub repository, under **Settings → Secrets and variables → Actions**.

1. **Add the files.** Copy the `pipeline/`, `tests/` and `.github/` folders into the repository root, next to `docs/`.
2. **Add the API key** on the **Secrets** tab: *New repository secret*, name `PLAY_CRICKET_API_TOKEN`, value = the key from Play-Cricket. Never put the key in a file or share it.
3. **Add the club's site ID** on the **Variables** tab: *New repository variable*, name `PLAY_CRICKET_SITE_ID`, value = the number.
4. **Do a dry run.** Go to the **Actions** tab → *Update dashboard from Play-Cricket* → *Run workflow*, choose `dry_run`, season `2026`. Open the finished run to read the report. It compares every 2026 scorecard from Play-Cricket with what's already on the site.
5. **Fix anything the report lists.** Usually this is a name spelled differently on Play-Cricket. Add it to `pipeline/aliases.json` (Play-Cricket name on the left, dashboard name on the right) and run the dry run again.
6. **Switch it on.** When the report says every match is identical, add a variable `PIPELINE_MODE` with value `publish`. From then on, the scheduled runs update the site.

## After each match

Nothing. The scorecard, Man of the Match and Player of the Month all sort themselves out. To change an award, see the captain's override below.

## Man of the Match and Player of the Month

- The automation awards both by the **match ratings** shown on the site (`pipeline/ratings.py`; `method` under `awards` in `pipeline/config.json`). Man of the Match is worked out once each scorecard is in; Player of the Month once the month is over (plus 3 days for late scorecards). Every award is then **frozen**: a later scorecard correction never changes a winner.
- **Before 2027** awards are never touched by the automation.
- **Captain's override:** add a line to `pipeline/manual/motm.csv` (`2027-05-08,1st XI,Jordan Callis`) or `pipeline/manual/potm.csv` (`May 2027,Jordan Callis`). It replaces the automatic award.
- **Adding older seasons (2017 and before) from the spreadsheets:** after importing the matches, run
  `python pipeline/import_awards.py path/to/Hessle2025.xlsx` to see what would be added, then add `--apply`.
  It takes awards from the workbook's Impact formula **only for matches and months that have none yet**. The Impact formula uses all-time averages, so new old seasons can shift its answer for later matches; the report lists any such disagreements but never changes an existing award.

## Measuring live freshness (April)

Run this once on a real matchday, to find out how often Play-Cricket's match detail actually changes during play. The answer decides whether a faster live feed is worth building.

- **When:** a real Hessle game with live scoring switched on in the Play-Cricket Scorer app, once play has started. Not an old game and not a game scored after the fact: nothing changes in those.
- **Command** (needs `PLAY_CRICKET_API_TOKEN` set; get the match ID from the scorecard URL):
  `python pipeline/measure_live.py --match-id 1234567 --minutes 30 --every 15`
- **What it does:** every 15 seconds it asks Play-Cricket for the match and adds a line to `pipeline/manual/live_freshness.csv` (`time, overs, runs, wickets, innings`, time in UTC) each time the balls bowled, runs or wickets change. At the end it prints the median and 90th percentile gap between changes. Gaps are measured within an innings, never across the innings break. Gaps are only accurate to the `--every` value.
- **What the result means:** a median gap of **60 seconds or less** means Play-Cricket updates fast enough that the faster live feed is worth building. Over 60 seconds means it isn't: don't build it, and let the page poll every 60 seconds. With fewer than 3 logged changes in an innings it says there isn't enough to decide: run it for longer, or on a faster-scoring innings.
- **Try it offline:** `python pipeline/measure_live.py --match-id 500001 --fixtures tests/fixtures --minutes 1 --every 15` (saved responses never change, so it logs nothing).

## When a run fails

GitHub emails the repository owner. Open the run in the **Actions** tab; the report at the bottom explains what stopped it. Common fixes:

| Report says | Do this |
|---|---|
| Player / opponent name not seen before | Add it to `pipeline/aliases.json` if it's an existing player or club |
| Unrecognised dismissal code 'xyz' | Add it to `HOW_OUT` at the top of `pipeline/transform.py` |
| Batters' runs + extras don't equal the total | The scorecard on Play-Cricket needs correcting by the scorer. The next run picks up the fix |
| Held back until the scorecard is put right | One game's card has a mistake (e.g. 38.7 overs, or a batter with more runs than the team). Every other result went up. Correct it on Play-Cricket and the next update adds it; a GitHub issue says which game and closes itself. If the card is right as it is, add the game to `pipeline/manual/accepted_cards.csv` (`2027-05-08,1st,checked in the book`) |
| Blocking problem | Something already on the site doesn't add up, so nothing was published. The report names the game. Run `python pipeline/check_data.py` for more, and correct the scorecard on Play-Cricket, or undo the commit that brought it in |

## Good to know

- **Not live.** Play-Cricket's API isn't real-time, so the site updates once the scorer has uploaded the scorecard.
- **Off-season.** GitHub pauses scheduled jobs on public repositories after 60 days without activity. At the start of each season, open the **Actions** tab and re-enable the workflow if prompted.
- **First publish.** Two 2026 matches (6 June, both XIs) have batting marked as 1st innings when Hessle fielded first. Play-Cricket's batting order will correct them automatically.
- **League page wording** currently says "Final standings". It will need a small change before next season to show a table in progress.

## The "Updated" stamp

Whenever a run changes the data, it also writes `docs/data-meta.json` (when, and the latest match date). The dashboard shows this under the filters, e.g. "Updated today, 7:42pm · Results to 3 May 2027", and the Overview page opens with the latest weekend's results. Matches fetched from Play-Cricket that are identical to the site are left untouched, so the stamp only moves when something really changed.

## Cup games, T20s and friendlies

Cup games, friendlies and T20s are never fetched or published: anything whose Play-Cricket competition type is Cup or Friendly, whose competition/league name or match type mentions T20, Twenty20 or Friendly, or that is a 20-over game. One already on the site is removed on publish, with its Man of the Match (a dry run lists it as "would be removed"). Each run's report lists every match left out and why, under "Not included". Change the rules in `match_filter` in `pipeline/config.json` (for example add "Cup" to `exclude_competition_types` to leave out cup games too).

## Player of the Month and the 3rd XI

Months before 2027 kept their original winner (1st and 2nd XI only). When 3rd XI games are added to one of those months, the award passes to a player who played for the 3rd XI that month if those games lift their Match Value total above the existing winner's and it wouldn't have without them; otherwise the existing winner stays. The report lists every change as "... replaces ...". Set `potm_recheck_teams` to `[]` in `config.json` to turn this off.

## Full scorecards (partnerships, dismissals, opposition players)

Each Play-Cricket scorecard also gives the opposition's batting and bowling, who dismissed each Hessle batter, and the fall of wickets. The automation keeps these as `opp_batting`, `opp_bowling`, `dismissals` and `partnerships` in `docs/data.json` (partnerships are worked out from the fall of wickets and the batting order, and only kept when they add up to the team total). They feed Batting → Partnerships and How We Get Out, Bowling → Wickets & Victims, Opponents → Opposition players, and "Partners and rivals" on player profiles.

The first publish after this change fetches every match in the chosen seasons once more to fill the detail in, without changing anything already on the site (the report counts these as "Full scorecard detail added"). If a scorecard's fall of wickets uses field names the automation doesn't know, the report says so: add them to `pipeline/transform.py`.

## When Play-Cricket is wrong: keep_site.csv

If a match on the site is right and Play-Cricket's scorecard isn't (and can't be fixed on Play-Cricket), add it to `pipeline/manual/keep_site.csv`:

```
Date,XI,Reason
2022-08-29,1st XI,opposition innings not fully entered on Play-Cricket
```

That match is then never compared or replaced; the report lists it under "Kept as on the site". Delete the line to let Play-Cricket's version in again.

Automatically handled: batters are matched by name (a different batting order is one line in the report, not a run of false differences); overs missing on Play-Cricket keep the site's; and a Play-Cricket wicket total lower than its own scorecard shows is corrected from the scorecard (with a warning).

## Balls, fours and sixes not on Play-Cricket

Older Play-Cricket scorecards often have no balls faced, fours or sixes. A blank there (or a 0 where the site has a blank) counts as "not recorded": the dry run doesn't list it, and publishing keeps the site's figures. If both have a number and they differ, it's still reported and Play-Cricket's figure is used.

## Seasons before 2018

The club has no award records before 2018, so older games get a Match Value Man of the Match and older months a Match Value Player of the Month (once, then frozen). Every 2018-2026 game and month already has an award, and those never change.

To add older seasons: Actions → Update data → Run workflow, seasons e.g. `2010-2017`, XIs blank. Do a dry run first and read the report: it shows exactly what Hessle has on Play-Cricket for those years. Then run again in publish mode. The current league tables are kept (a run whose latest games are from an older season never replaces them), and the dashboard's start year moves back by itself.

**Team sheets with no scores** (common before 2009): Play-Cricket has the result, the totals and who played, but no runs or wickets. These are added as results, and everyone on the team sheet gets an appearance (in `appearances` in data.json), but nobody gets batting, bowling or fielding figures, a rating or a Man of the Match. The game's scorecard says "Scorecard not recorded on Play-Cricket" and lists the team.

**Abandoned games** (any season) are listed in the results feed as "Abandoned" (in `abandoned` in data.json), with an appearance for everyone on the team sheet if there is one. They're never a result: they don't count as a win, loss or draw, in records or win percentages, and any runs or wickets from a part-played game are left out. Cancelled and conceded games are still skipped.

## Fixtures

`docs/fixtures.csv` fills itself in. Once Play-Cricket lists the season's league games, the results job writes them there and keeps them up to date, so a rearranged game moves by itself. Cups, friendlies and 20-over games aren't included. To keep your own list instead, delete the line that starts `# From Play-Cricket` and the job leaves the file alone. It opens in Excel; keep it saved as CSV. One row per game:

```
Date,XI,Opponent,Home/Away,Time
# From Play-Cricket: updates by itself. Delete this line to keep your own list.
24/04/2027,1st,Walkington CC,H,13:00
25/04/2027,3rd,Cottingham CC,A,13:00
```

Only Date and XI are needed. With a season's fixtures in the file:
- the automation checks Play-Cricket every 30 minutes on any day with a game, not just weekends,
- each fantasy weekend runs to the day after its last game (Monday at the earliest), so prices and the "still to come" notes cover Sundays, bank holiday Mondays, Good Friday or anything else.

Fantasy's Gameweek 1 is the first weekend with a game. Once all three XIs' fixtures are in the file and before any points, the results job moves teams saved for earlier weeks to that weekend and takes the empty weeks out.

Without the file, Sundays and bank holiday Mondays are still handled, using the usual bank holiday dates. If you keep your own list, change a rearranged game's date yourself; the report also lists any game played on a date the file doesn't have. Check the file any time with `python pipeline/fixtures.py`.

## Testing without Play-Cricket

```
python tests/make_fixtures.py tests/baseline_data.json tests/fixtures   # builds Play-Cricket-format scorecards from 2026 data
python pipeline/run.py --mode dry_run --fixtures tests/fixtures
python tests/test_pipeline.py                                   # 11 end-to-end tests on a throwaway copy
python tests/test_third_xi.py                                   # 3 tests: 3rd XI weekly runs and backfill
python tests/test_sunday_games.py                               # 7 tests: Sunday and bank holiday Monday games, fantasy gameweeks and prices
python tests/test_fixtures.py                                   # 5 tests: the fixtures file
python tests/test_older_seasons.py                              # 2 tests: fetching seasons before 2018
python tests/test_data_meta.py                                  # 2 tests: the dashboard's "Updated" stamp
python tests/test_pc_detail.py                                  # 4 tests: balls/fours/sixes Play-Cricket doesn't record
python tests/test_filters_awards.py                             # 5 tests: cup/T20/friendly games left out or removed; award rules
python tests/test_dry_run_report.py                             # 5 tests: batting order, missing overs, wicket totals, keep list, new matches
python tests/test_scorecard_detail.py                           # 5 tests: partnerships, dismissals, opposition players
python pipeline/check_data.py                                   # consistency checks on docs/data.json (changes nothing)
```

## Data files (from December 2026)

The site's data is split in two so the first page opens faster on phones:

- `docs/data.json` - matches, batting, bowling, fielding, keeping and awards (what every page needs first)
- `docs/data-detail.json` - the full-scorecard detail: opposition batting and bowling, how our batters got out, partnerships

The dashboard shows the first file straight away and loads the second just after. Both are written by every publish.

## Result alerts

Visitors tap **Alert me** above the latest results and allow notifications; after a publish that adds games from the
last week, `pipeline/notify.py` sends each of them one notification. On iPhone the site has to be added to the
Home Screen first (the button explains this). Tapping **Alerts on** turns them off again.

Set up once:
1. Supabase > SQL Editor > New query: paste `alerts/push_setup.sql` and Run.
2. GitHub > Settings > Secrets and variables > Actions:
   - Secret `VAPID_PRIVATE_KEY`: the private notification key (the public half is `vapidKey` in `docs/index.html`;
     if you ever make a new pair, change both)
   - Variable `SITE_URL`: the dashboard's address
   (`SUPABASE_URL` and `SUPABASE_SERVICE_KEY` are the ones already used by fantasy.)
3. To check it works: tap Alert me on your phone, then Actions > "Send a test notification" > Run workflow.
   The run's log says how many phones it was sent to.

The bell is on the home page, the Watch page and at the top of the phone menu ("Notifications").

**Match day:** every morning April to September (07:41 UK), `.github/workflows/gameday-alert.yml` looks for today's
games in `docs/fixtures.csv` and sends "Match day: 1st XI v Kirkella CC · Home, 1pm start" to the people following
that XI, linking to the opponent's page (their scouting report). Several games make one notification with a line
each. If it reaches nobody it's tried twice more, then the job turns red and GitHub emails you. The first game of a season says "Season starts today". Add a `Time` column (24-hour, like `13:00`) to the
fixtures file for start times; with no fixtures for today, nothing is sent.

**Club news:** Actions > "Send club news" > Run workflow, with a title, a message and the page it opens (like
`?page=league`). Leave "Send it" unticked first: the run's log shows the message without sending it. Links have to
be pages on the site. It goes to everyone with "Club news" ticked (on unless they untick it).

If a result alert reaches nobody (the database down, a key expired), it's kept in `pipeline/unsent_results.json` and the next
update tries again; after three days it's dropped. The daily health check mentions any that are waiting. Alerts only ever go
to the real notification services (Google, Apple, Mozilla, Microsoft): the list is in `notify.py` and `alerts/push_setup.sql`.

**Made-up sign-ups:** anyone can call the sign-up, so a phone keeps its place for good only once a notification has reached it.
Until then it's "waiting": one internet connection can add 60 an hour, 3,000 can wait at once, and past that the oldest from the busiest
connection makes room, so real people are never locked out. `.github/workflows/check-signups.yml` looks three times a day; if more than 200
are waiting it sends each "you're signed up", which clears the ones that aren't real. The last table in `alerts/security_check.sql` has the numbers.

**Fantasy reminders** follow a team only when its owner, signed in, turned them on from that phone. The database sets this itself.

## YouTube streams

Home games are streamed on youtube.com/@HessleCricketClub, and the site shows them in three places:
- **Live:** on match days in the season, `.github/workflows/watch-live.yml` checks every 5 minutes whether the channel
  is live. When a stream starts, the Overview and the Watch page play it and everyone with alerts on gets "Live now".
  When it ends, the site goes back to normal. (`docs/live.json`)
- **Replays:** every update run reads the channel's videos and matches each stream to its game from the title
  ("Hessle CC 1st XI v Beverley Town 1st XI") and the date. (`docs/videos.json`)
  The Watch page lists them all; result cards and scorecards get a "Replay" / "Watch the stream" button.

Nothing to set up. Optional: a free YouTube Data API key as GitHub secret `YOUTUBE_API_KEY` fetches every older stream
(without it, only streams from now on are picked up, as YouTube's public feed lists just the latest 15) and makes
the live check more reliable. Keep the title format the same and replays match themselves; a stream with a different
title is still matched if it's on the same day as a single home game.

## Live scores

On match days in the season, `.github/workflows/watch-live.yml` reads today's Hessle games from
Play-Cricket about once a minute and saves each game's score to Supabase. GitHub can't start a job every minute (and starts
them late), so one job stays on while we have a game to play: `pipeline/live_loop.py` checks our scores each minute with
`pipeline/livescore.py`, and the stream and the other league games every 5. After two and a half hours the next job, already
waiting, takes over. If Play-Cricket refuses or fails, it waits longer each time (up to 5 minutes). The Overview and the Watch page show
"Today's scores" and refresh every minute: the score, the batters in, the chase, the innings break and the result.
It works when the scorers use the Play-Cricket Scorer app with live scoring on (the scorecard fills in as they score).
If they stop updating on a match day (an expired key, Supabase paused, GitHub not running the job), `health-check.yml` notices
within the hour and opens the GitHub issue "Live scores have stopped updating". GitHub emails you once, and the issue closes itself when
the scores are back. It goes by `docs/fixtures.csv`, so the season's fixtures need to be in there.
Set up once: Supabase > SQL Editor > paste `alerts/live_scores_setup.sql` > Run.
Also run `alerts/live_alert_snapshot.sql` there once, so alerts keep their own snapshot of what they last sent.

## Fixtures calendar

Every update run writes `docs/calendar/hessle-all.ics` and one per XI from Play-Cricket's fixture list (start times,
grounds, results once played). The "Fixtures calendar" button on the site lets people subscribe in Apple, Google or
Outlook calendar; their calendars then follow any changes. Games in `docs/fixtures.csv` that Play-Cricket hasn't
listed yet are included as all-day events.

## Notification choices

The bell ("Alert me" / "Alerts on") opens a panel where each person picks their teams (1st, 2nd, 3rd XI) and what
they hear about: results round-up, stream starting, innings breaks / tight finishes / final score, milestones
(50s, 100s, five-fors), every wicket, and the score every 10 overs. Live updates for a game share one notification
headed with the score. Choices are saved with their sign-up; `pipeline/notify.py` sends each person only their picks.
The choices are part of `alerts/push_setup.sql` (run it again if your project was set up before they existed; until then everyone gets the defaults).

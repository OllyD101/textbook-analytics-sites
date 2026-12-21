# League live scores ("Around the league")

Olly approved the live designs (design board, "Live games" row) on 21 Dec: "Plan and build".

## What it does
On match days, every game in Hessle's three divisions is checked every five minutes, alongside Hessle's own live scores. Each game's score is saved, and the site shows it:
- **Watch › Around the league**, below Hessle's live game:
  - 1st, 2nd and 3rd XI buttons, each with how many games are on today.
  - One card per game: badges, score and overs, a green dot on the side batting, a LIVE, FINISHED or start-time label, a status line, and how long ago it updated.
  - Hessle's own game isn't repeated here; it's already shown above.
- **League › Results**: on the day, today's games for the chosen XI sit at the top under a LIVE heading. Hessle's game is first.
- **Tapping a live game** opens its scorecard sheet with a LIVE tag and the "need X from Y overs" line. Batters still in are marked "batting". The sheet updates while it's open.

## How
- **Pipeline:** `pipeline/league_live.py`, run by the match-day workflow after `livescore.py`.
  - Today's games come from the league's own fixture list (`matches.json` with the league id). They're kept to Hessle's divisions: from the current season's league files, or, before those exist, from the divisions the next-season step found (`state.json` → `upcoming_league`).
  - Each game gets one `match_detail` request, except games already finished at the last check.
  - Rows are saved to the existing Supabase `live_scores` table under the key `L|<match id>`, so no new table or setup is needed. Only rows that changed are written.
- **The site's live loader:**
  - Hessle's scoreboard reads only its own rows (it leaves out `L|`).
  - A second loader reads the `L|` rows for today and refreshes every minute while a game is unfinished and the page is on screen.
- **Game format:** each row is the league files' game format (teams, `h`, `a`, `res`, `inn`) plus `status`, `start`, `max_overs`, `chase`, `xi`, `div` and `updated`. The site reuses the Results card and scorecard sheet.

## Calls I made
- **Left out for now: the designs' "If it finished now" table.** The site doesn't know the league's points rules (win, bonus and abandoned points), and a guessed table would mislead. It can come later once the rules are given.
- **A game with no score after its start time** says "No live score: this game isn't being scored live on Play-Cricket". Before its start time it says "Starts 13:00".
- **Names are cleaned** with `run.no_markup`, the same as everywhere else.

## Known limit
- Reduced-overs (rain) games: "need X from Y overs" uses the scheduled overs and the first innings' total, the same as Hessle's own live score. A revised target isn't known until the result is posted.

# League section: Tables, Results and Leaders

Builds pieces 2 and 3 of `2026-12-21-league-wide-design.md` on the league files from PR #33 (`docs/league/<season>-<xi>.json` and `docs/league/index.json`). The look follows the design boards Olly approved on 21 Dec: https://claude.ai/artifact/KN7AHwuwUhymJNvoMwb3ET

## Intent
Hessle fans and players want to see the whole league, not just Hessle: who's top, what happened in every game, and who the best players in the division are. League becomes a section of its own, as easy to reach as Matches. Club badges are used wherever a club appears, so a glance tells you who played whom (Olly: "use Club Badges as much as we can").

## Goals
- One League page with three tabs, Tables, Results and Leaders, sharing one Season picker and one XI picker (defaults: newest season, 1st XI).
- League is its own menu section on laptops and in the phone menu, and replaces Players in the phone bottom bar.
- Every team, result, scorecard and leaderboard player shows its club badge.
- It still works before the league files exist (before #33 is merged and the backfill run): Tables work as today, and Results and Leaders say plainly that league games haven't been fetched yet.

## Non-goals
- Scouting and league-wide live scores (pieces 4 and 5): later.
- Any change to the pipeline, `league.json` or the league files.
- League games never feed Hessle's own stats, records or Stat Query.

## Anti-goals
- A slow page: league files load only when the League page is opened, one file per season and XI, and only the files the open tab needs.
- A cluttered phone menu, or Players becoming hard to find (it stays in the Players menu group and in search).
- Breaking old links: `?page=league` and the Home "League tables" tile keep working.

## Constraints
- Vanilla JS in `frontend/src`, built into `docs/index.html`; no libraries; no decorative animation.
- Names shown exactly as the files hold them (the pipeline already cleaned them), always through `_esc`.
- Badges come from the site's `crestHTML` (and `logo.png` for Hessle, as `_lgCrest` does now). A club with no badge gets the existing empty circle.
- Strike rate counts only innings with real balls (a number above 0).

## Approaches
1. **Rebuild the existing League page as the new section (chosen).** Keep the page id `league` and today's table code, add a tab bar, a Results tab and a Leaders tab in a new file, and turn today's side-by-side XI view into one table chosen by the pickers. Old links keep working and the code that draws tables, zones and history is reused.
2. A new page beside the old one. Two places for tables, and the old one would have to be retired later anyway.
3. Three separate pages (Tables, Results, Leaders). The pickers would have to be kept in step across pages, and there'd be three menu items for one subject.

## The page
**Top of the page (all tabs):** the title "League", a line saying what's shown (for example "2026 final standings · East Yorkshire league"), the Season picker (the five newest seasons as chips, older ones in an "Earlier" list, as now), the XI picker (1st, 2nd, 3rd XI: the XIs with a table that season), then the tab bar (Tables, Results, Leaders).

**Tables tab.**
- A Hessle card: position "of" teams, points, the gap to the place above (or below when Hessle are top), and a short form line ("won the last five") when that season's games are loaded.
- The table: position, badge and team, P, W, Last 5 (W/L/D/A boxes, newest on the right, from the league games), Pts. Hessle's row is highlighted. Promotion and relegation lines show for the current season only, as now.
- The Last 5 column shows only when that season and XI has a league file; otherwise the table is exactly today's.
- A "Where we've finished" link opens today's detail view for that XI (head-to-head against each side and the finishes chart), unchanged.
- On laptops a "Latest results" panel sits beside the table: the five newest games, with an "All results" link to the Results tab.

**Results tab.**
- Club chips: All clubs, Hessle, then the other clubs A to Z, each with its badge. Choosing one shows only that club's games.
- Games newest first, grouped under the date ("Saturday 12 September").
- Each game: both teams with badges and totals (runs/wickets, the side batting first on top), and the result line. The winner's name is bold. Hessle games are highlighted. A "Scorecard" link when the game has a scorecard; a game marked `nosc` or with no innings shows only the result.

**Scorecard.** Opens over the page: a sheet from the bottom on phones, a centred panel on laptops. Close with the X, the Escape key or a tap outside; focus moves into it and back.
- Header: home badge "v" away badge, date and division, a headline ("Hessle beat Beverley Town"), the margin.
- One button per innings (badge, team, total, overs); the first innings is shown first.
- Batting: name, how out, runs, balls (blank when unknown). Bowling: overs, maidens, runs, wickets. Hessle players get a small Hessle badge.
- For a Hessle game, an "Open Hessle's full match centre" link (`openMatchCentre(date, xi, opponent)`).

**Leaders tab.**
- "This season" and "Last 5 seasons".
- Measures: Runs, Wickets, Batting average, Bowling average, Strike rate, Economy, Highest score, Best bowling.
- A top-10 list: rank, badge, player, club, the measure's supporting numbers (innings and average for runs, for example) and the value. Hessle players are highlighted, with a count ("4 Hessle in the top 10"). A second short list (Most wickets, top 5) sits under Runs, as on the boards.
- Minimums: batting average 5 innings; strike rate 5 innings with real balls; bowling average and economy 10 overs. A footnote says so.
- Games whose batting plus extras don't make the total (the same test as `check_game`) are left out of the leaderboards; games marked `nosc` have nothing to count.
- Players are counted by their Play-Cricket id; the name and club shown are from their most recent game.
- "Last 5 seasons" combines that XI's files for the five newest seasons, and lists the divisions it covers above the list ("Premier Division 2024–26 · Division 1 2022–23").

## Menus
- **Laptop:** a "League" dropdown after Matches with Tables, Results and Leaders, each opening that tab. "League Table" leaves the Matches dropdown.
- **Phone menu:** a League group (Tables, Results, Leaders) after Matches. League Table leaves the Matches group.
- **Phone bottom bar:** Home, Matches, Watch, League (trophy icon), Menu. Players is reached from the menu.
- Links: `?page=league&lgt=results&lgs=2026&lgx=2nd` opens that tab, season and XI. Today's `lgxi` link (the detail view) keeps working.

## Loading
- `league/index.json` is fetched the first time the League page is opened; season and XI files as a tab needs them, each kept in memory once loaded. Leaders' "Last 5 seasons" loads up to five files.
- No index yet, or a file that fails to load: the tab says "League results haven't been fetched yet" (or "Couldn't load the 2026 results. Try again." with a button), and Tables still work without the Last 5 column.
- Seasons before the first league file (2021 and earlier): Results and Leaders say "League results start in 2022."

## Calls I made (for Olly to check)
- "Scouting · coming next" from the boards is left out of the real menu until Scouting exists, so the menu has no dead item.
- Team in the league files ↔ team in the table: matched by club name with the same key the badges use (`_crestKey`); a team that doesn't match gets no Last 5 boxes rather than a wrong one.
- Abandoned games count as A in Last 5 (grey box); games with no result yet aren't shown in it.
- Results chips list clubs, not XIs, since each file is one division.

## Settled after the builder check (my calls)
- **Results come from Play-Cricket's result text (`res`)**, since the files have no winner field. "<team> won by …" (matched to the home or away team by club key, and the XI when a club has two sides) gives the winner and the margin. "tied" and "drawn" give a draw (D); "abandoned", "cancelled", "no result" and "conceded" with no named winner give A; text that can't be read gives no box and no bold, never a guess. Tests cover each wording with saved examples.
- **Hessle** is the team whose club key is `hessle`. The match-centre link finds Hessle's own game in the site's data by date and XI and uses that game's opponent name.
- **Club name** from a `teams` entry is the part before the last " – ".
- **Leaders' "This season"** is the season picked at the top; "Last 5 seasons" is that season and the four before it that have files.
- **Defaults:** with no link, the page opens on Tables, newest season, 1st XI (or the first XI with a table that season). Tab, season and XI stay as chosen while moving around the site in one visit. A `lgxi` link opens today's detail view and wins over `lgt`.
- **Games that fail the totals check** still show in Results and their scorecards, unmarked; they're left out of Leaders only.
- **Tests** use small saved league files under `tests/frontend/fixtures/league/`, served in place of `docs/league/`. The page baseline is refreshed with `UPDATE_BASELINE=1` for the menu and League page changes, and the PR says so.

## Left to the builder
- Exact CSS, reusing the existing `.st`, `.lg-*` and Stat Query table styles where they fit.
- How the sheet is built (a `<dialog>` or a fixed panel), as long as it's keyboard-safe.

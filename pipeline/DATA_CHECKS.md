# Data checks

Run `python pipeline/check_data.py` at any time. It changes nothing; it lists anything in
`docs/data.json` that doesn't add up (scores vs scorecards, wickets, overs, innings, names, awards).

## Status (22 December 2026)

**8 open issues, all for Olly to decide.** The checker now runs after every results update; its findings go in that
run's summary page on GitHub (Actions > the run > Summary). It never stops an update.

Bringing in the seasons back to 2006 added 543 findings. They were triaged like this:
- "Unsure" (a scorer not knowing who it was) is reported once, under Placeholder names. It no longer also shows as a
  fielder or bowler missing from the team sheet, or as a player listed twice: that was about 250 findings.
- The back-filled seasons (2006 to 2017) have gaps that can't be fixed, because there is no scorebook to correct them
  from. That covers 160 missing scorecards (2006 to 2008, 2012, 2016), wickets that don't match dismissals, and odd
  maidens or boundaries. All 285 are accepted in `pipeline/manual/data_checks_accepted.json` with that reason.

Left open, because they need someone who knows the players:
- Wickets don't match dismissals: 19 Jul 2026 3rd XI v Drax (10 v 9), 16 Aug 2026 3rd XI v Kirkella (5 v 4).
- Played but not on the team sheet: Navin Sharma (fielder, 28 Jun 2025 2nd XI v Kirkella), Charlie Bell (bowler,
  30 Jun 2024 3rd XI v Beverley Town), Umair Farooq (bowler, 4 May 2025 3rd XI v North Ferriby).
- Similar names: Ged Gillen (44 rows) / Jed Gillen (1) and Andy Braithwaite (42) / Ian Braithwaite (1). If they're
  the same person, add the merge to `pipeline/aliases.json`; if not, accept them.

Earlier decisions, still in force:
- Wins with a lower score than the opposition: rain-affected games.
- Wickets one or two short, missing bowling, extra boundaries, "Unsure" players: the original
  scorecards are incomplete and no further details are available.
- Small overs differences and '-' for unrecorded fours and sixes: fine as they are.

## October 2026 corrections

From the corrected `Hessle2025 Data.xlsx` (26 matches changed), plus:
- Names merged: Gareth Nicholls -> Gaz Nicholls, Peter Walker -> Pete Walker, Jack rudston,
  O Davison, Hafiz Ahmed, Mohammad A, Daniel Mcintyre (all in `pipeline/aliases.json`).
- Fielding and keeping innings fixed on five matches (still to change in the workbook:
  2021-06-12 1st, 2021-07-24 2nd, 2023-07-01 2nd, 2023-07-29 2nd, 2023-08-12 1st).
- Awards: Man of the Match 23 Aug 2025 and 30 Aug 2025 (2nd XI) -> Navin Sharma;
  Player of the Month Aug 2025 -> Navin Sharma. 27 May 2023 (Ben Rogers) and 29 Jul 2023
  (Joe Broadley) kept, although the workbook's Impact formula now picks someone else.

## After the first Play-Cricket dry run (23 October 2026)

From the updated `Hessle2025 Data.xlsx` (36 matches, mostly 2026): batting orders, dismissal types
(caught and bowled), catches, a toss and some bowling figures, plus fixes for Patrington 2023
(3 wickets), the boundary counts for Zaheer Butt, Jack Walker and Steven Cooper, and the leftover
Craig Asquith bowling row on 23 Aug 2025. Awards unchanged. Strike rates, % of team runs, boundary %,
economy and bowling strike rates were recalculated for the 13 matches whose workbook formulas
hadn't followed the edits. Steve Cooper added to `pipeline/aliases.json`.

## After the 2018-2025 dry run (23 October 2026)

Two corrections from `Hessle2025 Data.xlsx`: 23 Jun 2018 1st XI wickets taken 10 -> 9; Oliver Davison
4 Jun 2022 (2nd XI) 75 balls, not 119. The workbook's fours and sixes for 2018-2024 had been cleared by
accident; the site kept them, and `Hessle2025_boundaries_restore.xlsx` puts them back in the workbook.

31 Aug 2024 1st XI v Welton: the bowling (6-0-32-1) and Luke Picken's catch were Adnan Khan's, not Hasnain Khan's (as on Play-Cricket).

# League section: smoother, and more on the Leaders tables

Follows `2026-12-21-league-section-design.md`, now live with real league files. Olly approved this on 21 Dec ("Run with that"), adding overs in brackets on the Results scores.

## Why
The real data showed rough edges. Play-Cricket writes "Hessle CC - 1st XI - Won" with no margin. Conceded games show raw text and count as A. Team names like "Kirkella CC - Sunday XI" can't be read. On phones, the season row is cut off and the header pushes the data down. Teams and players can't be tapped. Leaders stops at ten, with two fixed columns.

## What changes
**Results**
- The margin is worked out from the scores when Play-Cricket gives none. If the side batting first won, the margin is in runs (the difference); if the chasing side won, it's in wickets (10 minus the wickets lost). With no scores there's no margin.
- "<team> - Conceded" means that team conceded: the other side won. It shows as "Hull Strikers won (Kirkella conceded)" and counts as W and L in Last 5.
- The winner is read by matching the whole team name first, with either kind of dash and in any case. Matching by club then XI is the fallback.
- Scores show overs in brackets: "134/5 (40.2)".

**Header and Tables**
- The page's description line is removed. One line remains: what's shown, and the division.
- Seasons are one row you can swipe sideways, covering every season (newest first, the chosen one scrolled into view). The "Earlier" box goes.
- Tapping a team's row opens Results filtered to that club. Tapping the Hessle card opens Hessle's results.

**Leaders**
- Two table kinds. Batting has Inns, NO, Runs, HS, Avg, SR, 50s and 100s. Bowling has Overs, Mdns, Runs, Wkts, Best, Avg, Econ and 5w.
- The chips (Runs, Wickets, Batting avg, Bowling avg, Strike rate, Economy, Highest score, Best bowling) pick the table and the column it's sorted by.
- Tapping a column heading sorts by that column; tapping it again reverses the order. Averages, strike rate and economy keep their minimums (5 innings, 5 innings with balls, 10 overs), but only when sorting by them.
- Ten rows show, then **Show all** shows the full list. A search box filters by player or club name.
- On phones the table scrolls sideways. The rank and player columns stay fixed, and the sorted column comes first after the player.
- The Runs view keeps the "Most wickets" top five underneath.

**Player card**
- Tapping a player opens a sheet, in the same style as the scorecard.
- It shows their batting and bowling lines for the shown span (this season, or the last 5 seasons), and their games, newest first.
- Each game shows the date, the opponent's badge and name, runs (balls), figures, and a Scorecard link that opens that game's card.

## Calls I made
- 50 counts 50 to 99; 100 is 100 or more. 5w counts innings with 5 or more wickets.
- NO counts not outs (including retired hurt).
- When the Runs view is open, Show all applies to the main list only.
- "ct" and "st" are shown as written ("ct b Bowler"), since the data has no fielder names.

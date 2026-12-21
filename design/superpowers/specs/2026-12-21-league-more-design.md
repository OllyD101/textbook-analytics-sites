# League: five more improvements, and next season's tables

Olly asked for all five follow-ups on 21 Dec. For number 2 he added: "the league tables are available for 2027 so you can bring them in".

1. **Hessle players link to their profiles.** A Hessle player's league card gets an "Open full Hessle profile" link when the name matches a player on the site. Hessle names on a scorecard open the same profile. A name that doesn't match gets no link.
2. **Next season.**
   - **Pipeline:** after each publish run, `run.py` looks for the coming season's tables: this year and next, when newer than the season of Hessle's latest game.
     - It finds Hessle's divisions through Play-Cricket's `competitions.json` (the league's divisions for that season) and `competition_teams.json` (the teams in each), using the league id from the current league files.
     - It saves each table in `league.json` under `history[season][xi]`, where the page already looks.
     - The divisions it finds are kept, so later runs fetch only the three tables. Looking for missing divisions happens at most once a week.
   - **Page:**
     - A new season shows in the season row with every team on 0. The table shows "–" for positions, and the Hessle card says the season hasn't started.
     - Results and Leaders say "No 2027 games played yet."
     - Until every team in the newest season's table has played three games, the page opens on the season before. A note reads "The 2027 season has just begun (or: hasn't started yet), so this shows 2026", with a "See 2027" button.
3. **Show all comes in chunks.** "Show all" becomes "Show 50 more (N left)". Search still covers everyone.
4. **Back from a scorecard.** A scorecard opened from a player's card has a "Back to <name>" button that reopens the card.
5. **Head-to-head when filtering Results by a club.**
   - A strip at the top shows Hessle (this XI) against that club. It gives this season's results as boxes and a "Last 5 seasons: won 6, lost 3" line, counting draws, ties and abandoned games if there were any.
   - It's counted from the league files, the same ones the page shows.
   - There's no strip for the Hessle chip or All clubs.
- **Tidy-ups:**
  - On laptops the season row shows about six seasons, and the rest swipe.
  - On wide screens the Leaders tables show every column without scrolling.

## Calls I made
- The "barely started" rule uses the table's P column: every team has played 3 or more.
- A Hessle name matches a profile by exact name first, then ignoring case and extra spaces. A name that matches more than one profile gets no link.
- Profile links on scorecards are for Hessle's side only.

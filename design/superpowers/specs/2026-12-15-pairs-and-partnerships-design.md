# Pairs and partnerships: design

Approved by Olly, 15 Dec 2026 ("Yeah do that").

## Why
Settle the debates players and followers have ("are we better when those two play?", "who bats best with who?") and give the socials new numbers to post. Partnership numbers exist on the site today but only as a few lists; "playing together" is only a count on the profile's Compare tab.

## What gets built

### 1. Pairs: on the player profile
**Compare tab** (two players, already shows "played together" with W/L): a new **Together** section under the existing head.
- **Win %:** three numbers, so the pair is compared with itself rather than with a club average from different seasons: both playing, A without B, B without A (club win % in those games; wins over games with a result).
- **With and without:** each player's batting average and bowling average in games where the other played, and in games where they didn't.
- **Their partnerships:** number of stands, runs together, average stand (runs per completed stand, the site's existing definition) and best stand (`*` when unbroken), plus their top five stands, each opening that game's scorecard.

**Profile, one player:** a **Partners** card.
- **Best partners:** the five team-mates they've scored most runs with in partnership (3+ stands), with stands, runs and average stand.
- **Best with:** the five team-mates the club wins most often with when both play (10+ games together), with games together and win %.

### 2. Partnerships in Stat Query
A fifth category, **Partnerships**, alongside Batting, Bowling, Fielding and WAR.
- **Measures:** runs together, stands, average stand (with a minimum number of stands, like averages), highest stand, 50+ stands, 100+ stands.
- **Views:**
  - Leaderboard (one row per pair, "A & B" in alphabetical order)
  - By season
  - By opponent
  - Every stand (a list, each opening its scorecard)
- **Filters:** Team, seasons, opponent, home/away, result, innings, and **Wicket** (1st to 10th, in place of batting position). The Player filter means stands involving that player.
- **Sorting and the per-stand column:** work as for the other categories, following PR #29.
- **Ask box:** understands "partnership", "stand" and "together", e.g. "highest partnership for the 1st wicket" or "most runs together since 2020".

## Rules
- **Small samples:** with-and-without figures need 5+ games on each side, otherwise "–" and a short note.
- **Labelling:** partnership figures come only from games with full scorecards (about 2,800 stands, mostly 2017 onwards, plus 2009–10). Every partnership panel says "from games with full scorecards". "Played together" uses team sheets, so it goes back to 2006.
- **Game counting:** "games together" counts the way matches played does everywhere else (batted, did not bat, bowled, fielded, kept, or on a team sheet).
- **Who counts:** NOT_PLAYERS ("Unsure", "Extras" and so on) never appear as a partner.
- **Consistency:** the Years and Team filters at the top of the site apply, as they do on other pages.
- **Speed:** each pair's numbers are worked out when asked for. Nothing may add noticeable time to opening a page on a phone, after PR #27.

## Not in scope
- Opposition partnerships.
- New data from Play-Cricket.
- Partnerships from games without full scorecards.
- Any "probability" or model-based figures.

## Approaches
- **Chosen:** extend the profile's Compare tab and add a Stat Query category. Both build on pages people already use and reuse their filters, sorting and drill-downs.
- **Considered, not chosen:**
  - A separate "Pairs" page, which would duplicate the Compare tab.
  - Putting everything on the Batting page's partnerships section, which has no way to pick two players or filter by season and opponent.

## Left to the builder
Exact layout within the existing card styles, the wording of the notes, and test design.

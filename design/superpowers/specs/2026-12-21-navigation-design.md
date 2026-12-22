# Navigation: fewer pages, fewer taps, find anyone

Status: draft for Olly's approval (2026-12-21).

## Why

Olly's three problems with getting around textbookanalytics.co.uk:

1. **Too many pages.** There are 23 pages in 7 drop-down menus, and several overlap.
2. **Phones take too many taps.** Players, Stats and Records all sit behind the full menu.
3. **It's hard to find a player or club.** You have to know which page holds them.

He chose to merge down to about 12 entries, change the phone bar to Home, Matches, Players, League and Menu, and move Watch into Matches.

## Goals, non-goals, anti-goals

- **Goal:** every place you can go fits in one short menu, and the four things people want most are one tap away on a phone.
- **Goal:** typing a name (Hessle player, league player, club or page) takes you straight there.
- **Non-goal:** redesigning any page's contents. Pages move under new parents as they are.
- **Anti-goal: breaking old links.** Every old `?page=…` address, shared link and alert keeps working.
- **Anti-goal: tabs inside tabs.** Where a merged page already has its own tabs, the parent uses a picker row (like League's XI chips), not a second tab bar.

## The new map (10 pages and 2 links)

| Menu entry | Inside it | Was |
|---|---|---|
| Home | – | Home |
| Matches | Results · Season · Watch | Matches, Season, Watch |
| League | Tables · Results · Leaders · Preview | League (unchanged) |
| Opponents | – | Opponents (scouting) |
| Players | Profiles · Compare · Form · Fingerprints · Network | 5 pages |
| Stats | picker: Batting · Bowling · Fielding (each keeps its own tabs) | 3 pages |
| Team | Trends · Chase & Defend · Weather · Team Picker | 4 pages |
| Records | Club Records · Awards · Streaks | 3 pages |
| Stat Query | – | Stat Query |
| About | – | About & Methodology |
| Fantasy, Cards | links out, as now | – |

On a laptop the top bar becomes these entries, with no drop-downs: each entry opens its page, and the page's own tabs do the rest.

## Phone

- **Bottom bar:** Home · Matches · Players · League · Menu.
- **Watch:** while a home game is streaming, the Matches button shows a red LIVE tag and opens Matches › Watch. That's the same live check the Watch button uses now.
- **Menu:** the full-page menu lists the 10 entries (each with its tabs underneath, so any sub-page is still two taps), with search at the top.
- **Years/Team bar:** it only shows on pages whose numbers it changes, instead of on every page.

## Search: find anyone

One search box: the header's on a laptop, a search icon in the phone header (and the existing one at the top of the menu). It covers:

- Hessle players (open their profile)
- clubs (open the scouting report)
- **league players**, by name across every league file (open their league player card)
- every page and tab ("chase", "weather", "awards")
- seasons ("2019" opens Matches › Season 2019)

League players are indexed from the league files only when search is first opened, so page load isn't slowed. Results are grouped by kind, and every name goes through `_esc` (today's results don't).

## Old addresses

There's a lookup table from old page names to their new home, extending today's `ALIAS`:

- `batting` → `stats` + Batting
- `trends` → `team` + Trends
- and so on for every merged page

Deep-link parameters (player, tab, season) pass through unchanged. Every old name is tested.

## Approaches considered

1. **Wrapper pages, existing pages untouched inside (chosen).** Each merged page is a thin parent with a tab or picker row. The old page's markup moves under it as it is, so its renderers and tests keep working. Least risk, and quickest.
2. **Rebuild each merged page as one combined view.** Cleaner in the end, but it means rewriting most of the site. Too much risk for little gain.
3. **Keep the pages, change only the menus.** Doesn't fix "too many pages", which Olly picked.

## Left to the builder

- Tab names and order inside each parent.
- Icons.
- How the phone menu lays out its sub-entries.
- Whether Stat Query also appears as a tab under Stats (it stays as its own entry either way).

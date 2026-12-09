# "What's new" feed and "This is me": design

Date: 2026-12-09. Owner: Olly (Hessle CC). Status: awaiting Olly's approval.

Note on location: specs live in `design/specs/`, not `docs/superpowers/specs/`, because `docs/` is the live GitHub Pages site and anything in it gets published.

## Why

The site is for Hessle players. It is meant to be the club's own home for stats and performance: more interactive, more complete and better looking than Play-Cricket, with Fantasy built in. Success means players keep coming back and the site becomes the club's hub of activity for stats.

Olly said what players talk about is:
- who's top
- club records
- form and streaks
- Fantasy
- the last game

Personal milestones and head-to-head arguments matter less.

The site already covers all five, across about 25 pages: Records with a milestone timeline, Form, Streaks, Awards, League, Season, Match Centre with ratings and reports, and Fantasy and Cards as separate pages. The site is new and there is no usage feedback yet. Our working assumption is that most players will only see Home, the latest match and their own profile. So the gap is not missing stats. It is that:

1. nothing tells a returning player what changed since they last looked;
2. the good material is spread across pages most players never open;
3. Fantasy sits next to the real stats rather than being tied to them.

## Goals

- Home shows a feed of short, specific items about what changed in the latest gameweek and earlier ones. Items newer than this phone's last visit are marked **New**.
- The season run and wicket races sit on Home. When the order has changed since your last visit, players slide into their new places once.
- A player can mark themselves with **This is me**, with no login. After that, items about them come first and their row in each race is highlighted.
- Every item links through to the page or match it came from, so the 25 existing pages get traffic.

## Non-goals

- Anything that happens in the club WhatsApp or admin: availability, selection, fees, chat. These stay where they are.
- Logins, accounts or anything stored on a server for **This is me**.
- A weekly swipeable "edition" (option C, rejected because it overlaps with Olly's social graphics).
- Fantasy manager standings, for example "your fantasy team moved up". These live in Supabase behind sign-in. v1 only uses *player* fantasy points, which the pipeline already calculates. It could come later.
- Push notifications, which already exist as result alerts, and anything to do with page-view analytics. Analytics is a separate decision for Olly.
- New pages. This works through Home and links to existing pages.

## Anti-goals (fails even if it technically works)

- Motion that plays on every visit or feels decorative or glitchy. The GSAP count-up was removed for exactly this. Motion only marks a real change, and only once.
- Generic filler items ("Hessle played 3 games this weekend"). Every item names a player or a number and is worth saying in the bar.
- Slowing down Home on a phone. The feed must not delay first paint of the existing hub.
- Wrong facts. An item that claims a record which isn't one is worse than no item.

## Constraints

- Repo rules (CLAUDE.md):
  - edit `frontend/src/*`, then `npm run build`
  - no hand edits to `docs/*.json`
  - branch plus PR
  - refresh the baseline only for intended changes, and say so
  - keep additions small, with no new libraries
- Front end:
  - classic global JS in the existing style, with inline handlers allowed
  - dark theme and existing tokens and components (`hb-*` on Home, `mc2-chip`, crests, `_hbFace`)
- Data:
  - `CRICKET_DATA` (data.json) is already loaded on every page
  - partnerships are in `data-detail.json`, which loads lazily
  - strike rates must use `realBalls()`, and ratings must agree with `pipeline/ratings.py`
- Off-season: it is the off-season now and will be until about April. The feed must still look alive. See below.
- Phone first: 375px wide, thumb reach, 44px tap targets, and `prefers-reduced-motion` respected.

## Approaches considered

- **A. "What's new" feed on Home** (shared for everyone). This is the cheapest option and fits the static site, with no logins. It surfaces existing pages, but it is the same for everyone.
- **B. "My Hessle"**: Home rebuilt around the player you pick. This has the strongest pull, but it is more work and gives supporters less.
- **C. Weekly swipeable edition.** It looks great and gives one big moment a week. But it is the heaviest to build, it overlaps with Olly's graphics, and it gives no reason to visit between weekends.

**Chosen: A plus a light B (Olly agreed to Claude's pick).** It has the shared feed and races, plus **This is me** to reorder and highlight. This gives a reason to return after every game and makes the feed feel personal, without logins or a rebuild.

## How it works (Claude's calls, which Olly can overrule)

### Where the feed is worked out

The feed is worked out **in the browser from `CRICKET_DATA`**, not in the pipeline. The existing records, streak and race logic is already in JS and uses `realBalls` and the shared helpers, so reusing it avoids a second copy in Python that could disagree. Each item is deterministic: it comes from "the state before gameweek G" against "the state after G". That means no stored state, and history back-fills for free.

The one exception is fantasy points per player per match. These are only calculated in `pipeline/fantasy.py` (`match_points`) today. The pipeline will write a small new file, `docs/fantasy-gw.json`, containing `{season, gameweeks: {"YYYY-MM-DD": {player: points}}}` for the current and last season. The feed reads it if it's there and skips fantasy items if not.

### Gameweek

A gameweek uses the same rule as Fantasy and `_hbFacts`: a match belongs to the most recent Saturday on or before it. That way the 3rd XI's Sunday games and bank holiday Monday games join the same weekend. The feed shows the latest gameweek in full and the older gameweeks of the current season collapsed beneath it, newest first, with "Show earlier weeks".

### Item types (v1), in priority order within a gameweek

1. **Records:** any performance from G that entered one of four whole-club, all-time top 10 lists. *(Claude's call: one list per kind, and no career totals.)* The four lists:
   - highest individual score
   - best bowling figures, ranked by wickets and then fewest runs, like the Records page
   - highest team total
   - highest partnership, for any wicket
   In addition, a stand that becomes the new number 1 for its wicket in the per-wicket partnership table (`renderPartnershipRecords`) gets an item. Lower places in the per-wicket lists don't.
   - Wording: never "club record" or "ever". The club formed in 1838 and the online stats start in 2011 (Olly confirmed), so it's "Best since 2011: …" for a new number 1 and "3rd-best since 2011: …" otherwise. The year comes from the earliest match in the data, not a hard-coded value.
   - Partnership items appear only once `data-detail.json` has loaded. They must not block the rest.
2. **Races:** season runs and season wickets, whole club.
   - Items: a new leader, someone moving into the top 3, and the gap at the top when it is under 20 runs or 3 wickets.
3. **Form and streaks** (player streaks only, from the Streaks page. *Claude's call:* XI winning runs are left out because Home already has a streak tile):
   - a streak extended to a new longest for this season, or ended after being the season's longest
   - a player's best match rating this season (rating ≥ 8.5 and their highest this season)
   - streak definitions reuse `140-streaks-ever-presents.js` and `135-form.js`
4. **Fantasy:**
   - the gameweek's top fantasy scorer, and anyone scoring 60 or more
   - captaincy items need manager data, so they are out of scope for v1
5. **Last game:** one line per match. It reuses the existing rule-based Match Centre summary (the `_mcStory` headline) and the top-rated player. It replaces nothing: the existing "Latest results" score cards stay.

Caps:
- the "Last game" lines are always shown and sit outside the caps, so a busy weekend can't push a match out *(Claude's call)*
- apart from those lines, at most 8 items in the latest gameweek and 4 in each older one
- at most 2 items about the same player per gameweek, unless that player is **you**
- thresholds are constants at the top of the new file so Olly can tune them

Each item has:
- `{ gw, src, type, players[], text, link }`
- `link` is a `showPage(...)` call or `openMatchCentre(date, team, opponent)`
- text uses real names and numbers, sentence case and no emoji, following the site's copy rules

### New since last visit

- Each item carries `src`, the date of the match it came from. `localStorage['hessle.feedSeen']` holds the newest match date this phone has shown the feed for. Items with a later `src` get a **New** chip. That way the 3rd XI's Sunday items are New for someone who looked on Saturday *(Claude's call)*. A late correction to an already-seen match isn't marked New; that's accepted.
- The value is updated after the feed renders. It uses the same try/catch pattern as `hessle.lastSeenResult`.
- On a first visit nothing is marked New.

### This is me

- A **This is me** button on each player profile stores `localStorage['hessle.me'] = "<player name>"`. A second tap clears it ("Not me").
- With **me** set:
  - feed items naming you sort first within their gameweek, regardless of type priority, with a subtle left accent
  - your row in each race is highlighted
  - if you're outside the top 5, your row shows under the top 5 with your position
- No login and no server: it lives on that one phone.
- With nothing set, the feed shows one quiet line linking to Profiles: "Find yourself in Profiles and tap This is me to see your own numbers first."

### Races on Home

- There are two compact tables, season runs and season wickets, with the top 5 each, faces via `_hbFace`, and a link to Batting or Bowling.
- `localStorage['hessle.raceSeen']` keeps the order this phone last saw.

**Motion (the only animation added):**
- The rows slide from the order you last saw to the new order, using FLIP with `transform` only, 300ms, `cubic-bezier(0.645, 0.045, 0.355, 1)` (ease-in-out, for elements already on screen).
- It starts when the table first scrolls into view, so motion is never missed or played off-screen. It plays only when the order differs from what you last saw, then saves the new order.
- Every moved row also shows a static ▲/▼ with the number of places. That carries the meaning without motion.
- Under `prefers-reduced-motion: reduce` the slide is skipped (the arrows remain).
- No count-up numbers.
- The **New** chip has no animation.

### Placement on Home

The feed goes in `renderHub()` (145-home.js) between the hero and the tile groups. That way it's the first thing below the search on a phone:

```
[ What do you want to know?  (search) ]
What's new · week of 14 Jun            New
  Smith moves top of the run race (412)     ›
  Best since 2011: 3rd XI total of 287      ›
  ...
[Show earlier weeks]
Run race          Wicket race
1 Smith 412 ▲1    1 Jones 31
...               ...
[tile groups as now]
[Latest results as now]
```

### Off-season

When there's no match in the last 21 days (the same idea as `_offSeason()` in 132-off-season.js):
- the feed heading reads "How the 2026 season finished"
- it shows the final gameweek's items plus season-end facts that already exist: race winners, the season's best rating, the longest streak
- it has no New chips and no race motion

### Build pieces

- New `frontend/src/152-whats-new.js` with the feed builder, races and FLIP, plus styles in `010-styles.css`.
- Edits to `145-home.js` (placement) and `143-player-profile.js` (This is me button).
- `pipeline/run.py` and `fantasy.py` write `fantasy-gw.json` in publish mode. A warning is logged on failure, as with `fantasy-form.json`.

### Tests

- A Python unit test for `fantasy-gw.json`.
- Playwright tests (frozen clock), each with fixed `localStorage`:
  - the feed renders for a known gameweek
  - New chips appear after the seen date
  - This is me reorders items and highlights the row
  - the off-season heading shows
  - reduced motion means no transform
- The axe accessibility test still passes.
- Baseline refreshed with `UPDATE_BASELINE=1`, and the PR says so.

## Left to the builder

- Exact item wording within the copy rules, and the exact threshold numbers. Both are tunable constants.
- How to share code with the Records and Streaks pages: extract small helpers or call the existing functions.
- Tie-breaking in races (alphabetical is fine), and how a race row looks with no face photo.
- Performance details: memoise per gameweek, and compute after the hub's first paint (for example in `requestIdleCallback` or `setTimeout`) so Home isn't delayed.

## Calls for Olly to check

1. Where it's worked out: in the browser from existing data, plus one small new fantasy file from the pipeline.
2. Whole-club races and records only in v1, not per-XI.
3. Fantasy manager standings left out of v1.
4. This is me has no login and is stored on the phone only.
5. The only motion is the race reshuffle, once per change, with arrows as the fallback.
6. Specs stored in `design/specs/` so they aren't published on the live site.

## Answered by Olly

- The data begins in 2011 and is the only record available (club founded 1838). Record items say "since 2011".

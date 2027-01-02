# Front end

`frontend/src/*` is joined in name order into the site by `npm run build`. The number is the load order, nothing
more; the name is the topic. Everything is one script, so a function in one file can be used in any other.

It's built in two parts so a first visit is quick: `docs/index.html` has what Home needs (the `HOME` list in `build.mjs`), and
`docs/app.js` has the rest and is fetched once the match data is in. `two-parts` holds taps and page changes until it arrives
(`whenAll(fn)` runs something then). A new file goes in the second part unless Home needs it; `tests/frontend/test_two_parts.py` says if it does.

| Looking for | Files |
|---|---|
| Page layout and styles | `010-styles.css`, `020-body.html` (its styles come later, so they win) |
| What's missing (no scorecard, abandoned) and the notes that say so | `whats-missing` (`gapNote`, `seasonCover`, `boundaryNote` for fours and sixes) |
| Each XI's colour, and the colours for ratings out of 10 | `XI_COL`, `ratingCol` in `filters-and-xis` |
| Games and catches: the one count every page uses | `games-played` (`gamesByPlayer`), `getSqFieldingRows` in `stat-query-sums` |
| Loading data, filters, building pages | `data-loading`, `filters-and-xis`, `page-building` |
| Moving between pages | `page-switching`, `menu-sections`, `addresses-and-back`, `phone-menu`, `phone-bar`, `phone-bar-lens`, `edge-swipe` |
| Search: the numbers, reading the question, the answers | `search-numbers`, `search-reader`, `search-replies`, `search-replies-more`, `search-recall`, `search-graphs`, `search-team-answers` |
| The top bar | `top-bar` |
| Search: the box, names and pages, shared cards | `search`, `header-search`, `home`, `home-search-answers` |
| Stat Query | `ask-a-question`, `stat-query-sums`, `stat-query-page` |
| Home | `home`, `this-is-me` (your strip, and your row on the leaderboards) |
| The year and XI picker | `year-and-xi-picker` (also the pop-up sheet) |
| Matches | `matches`, `match-centre-story`, `match-centre-page`, `match-popup`, `youtube-streams`, `fixtures-calendar` |
| Live | `live-scores`, `hessle-live` (its data), `live-scoreboard` (the Watch page), `live-moments` (the big moments), `league-live`, `league-projection`, `wincast` |
| Batting, bowling, fielding | `stats-fronts` (the cards), then `batting-…`, `bowling-…`, `fielding-tables`, `full-scorecard-detail` |
| Trends, Chase & Defend | `trends-and-chase-fronts` (the cards), then `trends-…`, `chasing`, `defending`, `chase-defend-bands` |
| Players | `player-profile`, `compare`, `form-ratings`, `best-xi`, `squad-depth`, `player-photos` |
| Hessle numbers, claims to fame, what to work on | `hessle-numbers` (`hnNumbers`), `claims-to-fame` (`cfAll`: everything a player is first or top five for), `what-to-work-on` (`woFor`) |
| Coaching | `club-nets` (`CLUB_NETS`: the dates of Sunday nets, to change each winter), `coaching-drills` (the words of every drill, and the ECB's limits for young fast bowlers: check them each season), `coaching` (the page, drills and winter plan), `coaching-team-and-match` (`ctTeam`, `ctSession`, `ctTips`), `what-to-work-on` (For you) |
| Records and awards | `records`, `leaderboard-popups`, `awards-page`, `season-awards`, `war`, `streaks`, `season` |
| League | `league-…` (`league-table-data` holds the club's own tables) |
| Opponents and scouting | `opponents`, `opponent-detail`, `scouting`, `scouting-depth`, `club-crests` |
| Weather, club network | `weather`, `club-network` |
| Alerts | `result-alerts`, `alert-choices` |
| Tables and charts everywhere | `bar-lists` (every bar chart, drawn as rows with faces), `long-tables`, `table-sort-and-search`, `table-and-chart-layout`, `charts`, `chart-theme`, `chart-labels`, `folded-charts` |
| Phone touches | `phone-dates-and-tables`, `phone-filters-and-intros`, `install-nudge`, `keyboard-scroll-areas`, `dialog-focus` |

## When a page opens

`showPage(name)` in `page-switching` puts the page on screen, then tells everything registered with `onPageShown(fn)`.
`showTab(page, tab)` does the same with `onTabShown(fn)`. Register in the file the work belongs to, and never replace
`showPage` or `showTab`: they used to be wrapped seven times over, and the order mattered.

Fantasy (`docs/fantasy.html`) and Cards (`docs/cards.html`) are separate pages, edited directly.

The post maker (`docs/posts.html`) is the same. Its only link is in Fantasy, under More, and only the person it opens for is shown it. It makes the club's before-the-game, result, Man of the Match, weekend, five-wicket, hundred, partnership, big total, winning run, match off, milestone, season and league table posts for one person,
chosen in `fantasy/post_maker.sql`. `docs/posts/games.js` turns the match data into words, `draw.js` paints the picture, `photos.js` has the
private photo store and gets a new photo ready, `app.js` has the screens. Never put a player's cut-out in this project: they live in that store.
`tests/frontend/test_post_maker.py` and `tests/test_post_maker_rules.py` check it.

## How search works

No AI: fixed rules in the browser. `qxRead` turns the words into a list of parts (who, when, where, what to count); `qxAnswer` tries each
kind of answer in turn. An answer names the parts it used, and is thrown away if the question has a part it didn't use, so half a question
is never answered. To add a measure, add it to `QX_M` and its words to `QX_WORDS`. To add a kind of answer, write a function that returns
`{ use, html }` and put it in `QX_PLANS`. `test_search_engine.py` puts every condition into every kind of question;
`test_search_numbers.py` checks the figures against sums done in Python.

`qxRecall` (`search-recall`) goes first. It takes questions about when: last time, first time, how many games since, have we ever, how many
times, the only one to, how old is the record, on this day. Something new to put a date on goes in `QXR_EVENTS`. Anything it doesn't
follow is left to the rest of search. `test_search_recall.py` checks it.

Everyday phrases ("high score", "this yr") are turned into plain ones by `QX_SAID`, and short first names are in `QX_NICK`, both in
`search-reader`. `search-team-answers` has the team's own totals, "do we win more when …" (it says when a gap could be chance), players at
other clubs in our divisions, the seasons with no fours and sixes, and `qxPhrase`: questions read whole (net run rate, slowest fifty, first
seasons, the last toss, another club's points). `test_search_plain.py` checks them.

`search-graphs` draws the bars above an answer by season, month or batting position, and above a player's last few innings or spells. Asked
for a graph it can't draw, search says so and still answers. `test_search_graphs.py` checks the bars against the scorecards.

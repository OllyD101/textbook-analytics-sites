# Front end

`frontend/src/*` is joined in name order into `docs/index.html` by `npm run build`. The number is the load order, nothing
more; the name is the topic. Everything is one script, so a function in one file can be used in any other.

| Looking for | Files |
|---|---|
| Page layout and styles | `010-styles.css`, `020-body.html` (its styles come later, so they win) |
| What's missing (no scorecard, abandoned) and the notes that say so | `whats-missing` (`gapNote`, `seasonCover`) |
| Each XI's colour, and the colours for ratings out of 10 | `XI_COL`, `ratingCol` in `filters-and-xis` |
| Games and catches: the one count every page uses | `games-played` (`gamesByPlayer`), `getSqFieldingRows` in `stat-query-sums` |
| Loading data, filters, building pages | `data-loading`, `filters-and-xis`, `page-building` |
| Moving between pages | `page-switching`, `menu-sections`, `addresses-and-back`, `phone-menu`, `phone-bar`, `phone-bar-lens`, `edge-swipe` |
| Search: the numbers, reading the question, the answers | `search-numbers`, `search-reader`, `search-replies`, `search-replies-more` |
| Search: the box, names and pages, shared cards | `search`, `header-search`, `home`, `home-search-answers` |
| Stat Query | `ask-a-question`, `stat-query-sums`, `stat-query-page` |
| Home | `home` |
| Matches | `matches`, `match-centre-story`, `match-centre-page`, `match-popup`, `youtube-streams`, `fixtures-calendar` |
| Live | `live-scores`, `hessle-live`, `league-live`, `league-projection`, `wincast` |
| Batting, bowling, fielding | `stats-fronts` (the cards), then `batting-…`, `bowling-…`, `fielding-tables`, `full-scorecard-detail` |
| Trends, Chase & Defend | `trends-and-chase-fronts` (the cards), then `trends-…`, `chasing`, `defending`, `chase-defend-bands` |
| Players | `player-profile`, `compare`, `form-ratings`, `best-xi`, `squad-depth`, `player-photos` |
| Records and awards | `records`, `leaderboard-popups`, `awards-page`, `season-awards`, `war`, `streaks`, `season` |
| League | `league-…` (`league-table-data` holds the club's own tables) |
| Opponents and scouting | `opponents`, `opponent-detail`, `scouting`, `scouting-depth`, `club-crests` |
| Weather, club network | `weather`, `club-network` |
| Alerts | `result-alerts`, `alert-choices` |
| Tables and charts everywhere | `long-tables`, `table-sort-and-search`, `table-and-chart-layout`, `charts`, `chart-theme`, `chart-labels`, `folded-charts` |
| Phone touches | `phone-dates-and-tables`, `phone-filters-and-intros`, `install-nudge`, `keyboard-scroll-areas`, `dialog-focus` |

## When a page opens

`showPage(name)` in `page-switching` puts the page on screen, then tells everything registered with `onPageShown(fn)`.
`showTab(page, tab)` does the same with `onTabShown(fn)`. Register in the file the work belongs to, and never replace
`showPage` or `showTab`: they used to be wrapped seven times over, and the order mattered.

Fantasy (`docs/fantasy.html`) and Cards (`docs/cards.html`) are separate pages, edited directly.

## How search works

No AI: fixed rules in the browser. `qxRead` turns the words into a list of parts (who, when, where, what to count); `qxAnswer` tries each
kind of answer in turn. An answer names the parts it used, and is thrown away if the question has a part it didn't use, so half a question
is never answered. To add a measure, add it to `QX_M` and its words to `QX_WORDS`. To add a kind of answer, write a function that returns
`{ use, html }` and put it in `QX_PLANS`. `test_search_engine.py` puts every condition into every kind of question;
`test_search_numbers.py` checks the figures against sums done in Python.

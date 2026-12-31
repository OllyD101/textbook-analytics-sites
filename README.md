# Hessle CC stats

The website at [textbookanalytics.co.uk](https://textbookanalytics.co.uk): Hessle Cricket Club's results, statistics, league tables,
live scores, Fantasy Cricket and card game. This page is for whoever looks after it, or takes it over.

## How it fits together

| Part | Where | What it does |
|---|---|---|
| The website | `docs/`, served by GitHub Pages | Plain files. What's on `main` is live a minute or two later |
| Page sources | `frontend/src/` ([guide](frontend/README.md)) | Edit these, then `npm run build` writes `docs/index.html` and `docs/app.js` |
| The updater | `pipeline/` ([guide](pipeline/README.md)) | Reads Play-Cricket, checks each scorecard, writes the data files. Run by GitHub Actions |
| The database | Supabase; its rules are in `fantasy/` and `alerts/` | Live scores, notification sign-ups, Fantasy and Cards |
| Weekly backup | A separate private project, `hessle-backups` | A copy of Fantasy and Cards. Its README says how to put one back |

If Supabase is down, the statistics still work. If Play-Cricket is down, the site stays as it was and catches up later.

## Accounts you need

Two people at the club should be able to get into each of these. Keep the list of who, and the passwords, somewhere private: this project is public.

- **GitHub:** this project and `hessle-backups`
- **Supabase:** the database
- **Play-Cricket:** the club's admin login, which the API key belongs to
- **The domain:** wherever textbookanalytics.co.uk is registered, and when it renews. If it lapses, the site is gone from that address
- **YouTube / Google Cloud:** the key that spots a live stream
- **Netlify:** previews of changes only. The site doesn't need it

**Settings > Secrets and variables > Actions** holds what the jobs use. GitHub never shows a secret again, so a lost one is replaced, not read:

| Name | What it is | If it's lost |
|---|---|---|
| `PLAY_CRICKET_API_TOKEN` | Play-Cricket API key | Ask Play-Cricket for a new one |
| `SUPABASE_SERVICE_KEY` | A Supabase secret key | Make another: Settings > API Keys |
| `VAPID_PRIVATE_KEY` | Signs notifications | A new pair works, but everyone has to turn notifications on again |
| `YOUTUBE_API_KEY` | Finds live streams | Make another in Google Cloud |
| `HIDDEN_PEOPLE` | People who asked to be taken off the site | Rebuild it from the club's private copy ([privacy guide](pipeline/manual/PRIVACY.md)) |
| `NETLIFY_AUTH_TOKEN` | Retries a failed preview | Not needed |

## Through the year

- **Before the season:** check the fixtures have arrived in `docs/fixtures.csv` (they come from Play-Cricket), and that Fantasy's players and prices look right.
- **During it:** nothing, normally. Results, awards, live scores and alerts run themselves.
- **Every few months in winter:** see that the jobs under **Actions** still run. GitHub stops them on a quiet project.

## When something's wrong

GitHub emails the owner of this project. It's either a red run under **Actions**, or an issue opened by one of the checks:

- **"A scorecard needs fixing on Play-Cricket":** one game is being held back. Correct it there, or accept it ([how](pipeline/README.md#when-a-run-fails)).
- **"Site health: something needs a look":** the morning check found something missing or stuck, and says what.
- **"Live scores have stopped updating":** on a match day.

To undo a bad change, open the commit or pull request on GitHub and press **Revert**.

## Changing the site

Work on a branch and open a pull request. The checks take about 20 minutes and have to be green. `CLAUDE.md` has the rules they enforce.

```
npm ci && pip install pytest playwright requests pyyaml pywebpush
python3 -m playwright install chromium
npm run build
python3 -m pytest tests -q
```

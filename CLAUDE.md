# Hessle CC analytics site: rules for Claude

- The live site is `docs/` on GitHub Pages (textbookanalytics.co.uk). **Never push to main**; always work on a branch and open a pull request.
- `docs/index.html` (what Home needs) and `docs/app.js` (the rest, fetched just after) are **built** from `frontend/src/*`; the split is the `HOME` list in `frontend/build.mjs`. Edit the source files, then run `npm run build`, which also compresses it, so never read or edit the built files. CI fails (`npm run check-build`) if they differ.
- `frontend/src` files are joined in name order. The number is only the load order (it goes up in threes, so there's room to add one); the name is the topic. `frontend/README.md` says what's where.
- To do something whenever a page or tab opens, register it with `onPageShown(fn)` or `onTabShown(fn)`. Never replace `showPage` or `showTab`; a test checks.
- Nothing on a page is smaller than 12px (.75rem) and no control smaller than 24px on a phone; `tests/frontend/test_readable.py` checks.
- Every page has a Content-Security-Policy tag. A new outside service (image, script, video, API) must be added to it or browsers block it.
- Scheduled jobs never start on the hour or half hour. A workflow step that compares `github.event.schedule` must match its cron text; a test checks.
- Never put the name of someone who asked to be removed in any file, commit or log: this project is public. Names go in the `HIDDEN_PEOPLE` secret (`pipeline/manual/PRIVACY.md`).
- Do not edit data files (`docs/data*.json`, `league.json`, `live.json` etc.): the pipeline in `pipeline/` writes them.
- Tests: `python3 -m pytest tests -q` (needs `npm ci` and Playwright Chromium). Front-end baseline is `tests/frontend/baseline_pages.json`; refresh with `UPDATE_BASELINE=1` only for intended changes, and say so in the PR.
- The rating formula exists in `pipeline/ratings.py` and in `_mcRating` (frontend/src/286-match-centre-page.js); a test checks they agree.
- Every PR gets a Netlify preview link (netlify.toml). Visual changes: describe what changed and what to look at.
- Keep additions small. Skip decorative animation and libraries unless the owner asks; this is a data dashboard used on phones.

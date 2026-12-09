# Hessle CC analytics site: rules for Claude

- The live site is `docs/` on GitHub Pages (textbookanalytics.co.uk). **Never push to main**; always work on a branch and open a pull request.
- `docs/index.html` is **built** from `frontend/src/*`. Edit the source files, then run `npm run build`. CI fails (`npm run check-build`) if they differ.
- Do not edit data files (`docs/data*.json`, `league.json`, `live.json` etc.): the pipeline in `pipeline/` writes them.
- Tests: `python3 -m pytest tests -q` (needs `npm ci` and Playwright Chromium). Front-end baseline is `tests/frontend/baseline_pages.json`; refresh with `UPDATE_BASELINE=1` only for intended changes, and say so in the PR.
- The rating formula exists in `pipeline/ratings.py` and in `_mcRating` (frontend/src/137-match-centre.js); a test checks they agree.
- Every PR gets a Netlify preview link (netlify.toml). Visual changes: describe what changed and what to look at.
- Keep additions small. Skip decorative animation and libraries unless the owner asks; this is a data dashboard used on phones.
- Social graphics live in `graphics/` (see graphics/README.md). Outputs go to the `graphics-latest` release, never into `docs/`.

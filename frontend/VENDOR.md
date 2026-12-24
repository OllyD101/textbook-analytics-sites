# Files the site serves itself

Fonts and outside code are copied into `docs/` so the site loads nothing from Google Fonts, cdnjs or jsDelivr (faster on phones, and the privacy page says so).

| File in docs/ | From | Version |
|---|---|---|
| `vendor/chart-4.4.1.umd.js` | npm `chart.js`, `dist/chart.umd.js` (same as `node_modules`, used by the tests) | 4.4.1 |
| `vendor/supabase-2.45.4.js` | npm `@supabase/supabase-js`, `dist/umd/supabase.js` (fantasy.html, cards.html) | 2.45.4 |
| `fonts/*.woff2` | npm `@fontsource-variable/inter` (one file for every weight, 5.3.2), `@fontsource/barlow-condensed`, `bangers`, `playfair-display` (latin subset). The site uses Inter for text and Barlow Condensed for numbers; the last two are only for card designs | 5.x |
| `fonts/fonts.css` | written by hand: one `@font-face` per file above | |

To update one: install the package somewhere outside the repo, copy the file over the old one (change the version in the file name and in the pages that load it), and run `python3 -m pytest tests/test_self_hosted.py tests/frontend/test_fonts_local.py -q`.

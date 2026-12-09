# Social graphics (2027 style)

`python graphics/build.py` draws the latest matchday's graphics from the site's data into `graphics/out/`:
result and Man of the Match for each XI, a graphic for any hundred or five-wicket haul, each league table, and
(when `docs/fixtures.csv` has fixtures) up next and the season's fixtures. Each comes as a JPG to post and a PDF
that Canva imports as an editable design.

- Layouts: `templates/graphic.html` (one template, six layouts, filled with `window.render(data)`).
- Photos: `docs/players` cut-outs, enlarged 4x with the EDSR model the first time they are used and cached in
  `cache/players`. A better original can replace a cached file by hand (`cache/players/<slug>.png`).
- Automation: `.github/workflows/graphics.yml` runs after each data update, redraws only when the data changed,
  and publishes to the `graphics-latest` release.
- Test layouts without fixtures: `python graphics/build.py --sample-fixtures --only upnext-1st,fixtures-1st`.

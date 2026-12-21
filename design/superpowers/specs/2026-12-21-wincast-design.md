# WinCast

A WinViz-style chance of winning for live games. Olly named it "WinCast" on 21 Dec.

- **The model** (`pipeline/wincast.py`):
  - **The curve:** how often the side batting second wins against a given target, fitted with logistic regression on each XI's division's completed league games (all XIs together when one has fewer than 150 games).
    - 1st XI: par 191, from 578 games.
    - 2nd XI: par 165, from 404 games.
    - 3rd XI: par 168, from 400 games.
  - **First innings:** the total is projected as runs + par × the resources left (overs and wickets in hand, Duckworth-Lewis shape). The chase chance is read off the curve, flatter while more of the innings is still to come.
  - **Chase:** runs needed against par × the resources left. It's exactly the curve at the start and closes to 0 or 100 as resources run out.
- **Checked on games it didn't learn from:** fitted on 2022–25 and tested on 2026's 307 games at the start of the chase.
  - The side it favoured won 80.8% of the time.
  - Brier score 0.14, against 0.25 for always saying the average.
  - Calibration: predicted 0–20% → 3%, 20–40% → 36%, 40–60% → 51%, 60–80% → 82%, 80–100% → 90%.
- **Shown:**
  - A two-colour bar on every live card: league games, and Hessle's own card.
  - On a live league scorecard: a bigger bar, a chart of how the chance has moved (one point per score change), and a note on where it comes from.
  - Hidden before a ball, at the end, and when it can't be worked out.
- **Limits:** scores arrive every few minutes, not ball by ball, so it shows who's on top rather than every swing. Rain-shortened games use the scheduled overs.

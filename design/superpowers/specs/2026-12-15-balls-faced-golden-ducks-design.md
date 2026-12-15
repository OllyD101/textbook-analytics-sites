# Balls faced and golden ducks in Stat Query (short design)

**Intent.** Olly wants balls faced and golden ducks searchable on the site, as the other batting measures are, rather than asking for them one-off.

**The constraint.** Balls faced are only really recorded on some scorecards. Real ball counts (the site's `realBalls(r)`: a number > 0 and not `BallsEstimated`) cover 0–14% of innings 2006–16, 28–50% 2017–20, 59–81% 2021–24 and 100% 2025–26. Of 1,268 ducks, 121 are confirmed first-ball.

**Approaches.**
- *All seasons, real balls only, with a coverage note (picked).* Honest and simple; recent players lead the all-time balls table, and the note says why.
- *Default these measures to 2021 onwards.* Fairer comparisons, but it overrides the user's season filter silently. Rejected.
- *Count estimated balls too.* More coverage, but estimates are guesses the site already refuses for strike rate. Rejected.

**Design (approved).**
- Two batting measures in `RQ_MEASURES.batting`:
  - **Balls Faced:** sum of real balls.
  - **Golden Ducks (out first ball):** Runs 0, real balls 1, not not-out.
- Both count only innings with real balls. For Balls Faced, the count column ("Innings") counts only those innings, and the rate column reads "Balls per inns".
- **Every innings:** Balls Faced lists the longest innings (most balls) first, and Golden Ducks lists every golden duck, newest first.
- **Note:** every view of either measure says "Balls are only fully recorded from 2025 (most innings from 2021, few before 2017)."
- **Ask box:** "most balls faced" and "longest innings" go to Balls Faced; "golden ducks" and "first-ball ducks" go to Golden Ducks.

**Non-goals.** No change to strike rate, to the pipeline or to data files.

**Left to the builder.** Exact Ask patterns. Where the note sits, following the Partnerships note. Phone fit at 390 px.

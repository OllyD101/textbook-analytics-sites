"""WinCast: each side's chance of winning a live game, fitted on the league's own completed games."""
import os
import sys

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(REPO, "pipeline"))
import wincast as wc  # noqa: E402

# A made-up history: chases of under 150 succeed, over 200 fail, between is mixed
HIST = [(t, t < 150 or (t < 200 and t % 2 == 0)) for t in range(60, 300, 3)] * 3


def test_fit_gives_a_falling_curve():
    m = wc.fit(HIST)
    assert 150 < m["par"] < 200 and m["beta"] > 0 and m["n"] == len(HIST)
    assert wc.chase_chance(m, 100) > 0.9 > 0.1 > wc.chase_chance(m, 260)


def test_start_of_chase_matches_the_curve():
    m = wc.fit(HIST)
    p = wc.chance(m, 45, [{"r": 180, "w": 10, "o": "44"}, {"r": 0, "w": 0, "o": "0"}])
    assert abs((1 - p) - wc.chase_chance(m, 181)) < 0.02          # p is the side batting first's chance


def test_chase_closes_to_certain():
    m = wc.fit(HIST)
    near = wc.chance(m, 45, [{"r": 180, "w": 10, "o": "44"}, {"r": 178, "w": 3, "o": "43"}])
    gone = wc.chance(m, 45, [{"r": 180, "w": 10, "o": "44"}, {"r": 120, "w": 9, "o": "44.4"}])
    assert near < 0.1 and gone > 0.95


def test_first_innings_projection():
    m = wc.fit(HIST)
    flying = wc.chance(m, 45, [{"r": 150, "w": 1, "o": "25"}])   # on course for well over par
    crawling = wc.chance(m, 45, [{"r": 60, "w": 7, "o": "30"}])  # heading for a small total
    assert flying > 0.7 and crawling < 0.25


def test_nothing_before_a_ball_or_when_unknown():
    m = wc.fit(HIST)
    assert wc.chance(m, 45, []) is None and wc.chance(m, None, [{"r": 50, "w": 1, "o": "10"}]) is None


def test_history_from_league_files(tmp_path):
    import json
    lg = tmp_path / "league"; lg.mkdir()
    g = lambda i, a, b, res: {"id": i, "d": "2025-06-01", "h": "1", "a": "2", "res": res, "inn": [{"t": "1", "r": a, "w": 10, "o": "45"}, {"t": "2", "r": b, "w": 5, "o": "40"}]}
    json.dump({"xi": "1st", "games": [g(1, 150, 151, "x - Won"), g(2, 220, 180, "x - Won"), g(3, 100, 0, "Abandoned")]}, open(lg / "2025-1st.json", "w"))
    json.dump({"files": [{"season": "2025", "xi": "1st", "file": "2025-1st.json"}]}, open(lg / "index.json", "w"))
    assert sorted(wc.history(str(lg), "1st")) == [(150, True, 2025), (220, False, 2025)]


def test_hessle_live_card_gets_wincast():
    import livescore
    m = wc.fit(HIST)
    row = {"status": "live", "max_overs": 45, "innings": [{"us": False, "runs": 231, "wkts": 10, "overs": "44.5"}, {"us": True, "runs": 187, "wkts": 6, "overs": "38.2"}]}
    livescore.add_wincast(row, m, [[200, 40]])
    assert row["wc"]["us"] + row["wc"]["them"] == 100
    assert row["wch"][0] == [200, 40] and row["wch"][-1] == [_b("44.5") + _b("38.2"), row["wc"]["us"]] and row["wcn"] == len(HIST)
    done = {"status": "result", "innings": row["innings"]}
    livescore.add_wincast(done, m, row["wch"])
    assert done["wc"] is None and done["wch"] == row["wch"]       # the chart keeps the game's story once it's over


def _b(o):
    a, _, b = o.partition(".")
    return int(a) * 6 + int(b or 0)



def test_shorter_games_scale_par():
    """Review: a 20-over game isn't judged against a 45-over par (150 in a T20 makes the side batting first favourites)."""
    m = wc.fit(HIST)
    assert wc.chance(m, 20, [{"r": 150, "w": 10, "o": "20"}, {"r": 0, "w": 0, "o": "0"}]) > 0.6
    assert wc.chance(m, 45, [{"r": 150, "w": 10, "o": "45"}, {"r": 0, "w": 0, "o": "0"}]) < 0.5


def test_finished_first_innings_not_projected():
    """Review: 150/4 declared after 30 overs is a total of 150, not a projection; no flip at the start of the chase."""
    m = wc.fit(HIST)
    brk = wc.chance(m, 45, [{"r": 150, "w": 4, "o": "30"}], first_done=True)
    start = wc.chance(m, 45, [{"r": 150, "w": 4, "o": "30"}, {"r": 0, "w": 0, "o": "0"}])
    assert abs(brk - start) < 0.02


def test_level_at_the_end_is_even():
    m = wc.fit(HIST)
    assert wc.chance(m, 45, [{"r": 180, "w": 10, "o": "45"}, {"r": 180, "w": 6, "o": "45"}]) == 0.5



def test_recent_seasons_count_for_more():
    """Older seasons still help, but the curve follows today's scoring: a season five years back counts half."""
    old = [(t, t < 140, 2010) for t in range(60, 300, 2)] * 2        # back then, 140 was par
    new = [(t, t < 200, 2026) for t in range(60, 300, 2)]            # now it's 200
    m = wc.fit(old + new)
    assert m["par"] > 175 and m["n"] == len(old) + len(new) and m["from"] == 2010
    assert wc.fit([(t, w) for t, w, _ in old + new])["par"] < m["par"]   # unweighted would drag par back


def test_model_says_where_its_games_start(tmp_path):
    import json
    lg = tmp_path / "league"; lg.mkdir()
    g = lambda i, a, b: {"id": i, "d": "2010-06-01", "h": "1", "a": "2", "res": "x - Won", "inn": [{"t": "1", "r": a, "w": 10, "o": "45"}, {"t": "2", "r": b, "w": 5, "o": "40"}]}
    files = []
    for season in (2010, 2026):
        json.dump({"xi": "1st", "games": [g(i, t, t + (5 if t < 170 else -20)) for i, t in enumerate(range(80, 280, 2))]}, open(lg / f"{season}-1st.json", "w"))
        files.append({"season": str(season), "xi": "1st", "file": f"{season}-1st.json"})
    json.dump({"files": files}, open(lg / "index.json", "w"))
    m = wc.model(str(lg), "1st")
    assert m["from"] == 2010 and m["n"] == 200


def test_outlook_par_and_projected_total():
    """The live page's 'Heading for' and 'Par in this division': par scaled to the game's length; a projection only while the first innings is on."""
    m = wc.fit(HIST)
    o = wc.outlook(m, 45, [{"r": 74, "w": 1, "o": "14"}])
    assert o["par"] == round(m["par"]) and 74 < o["proj"] < 74 + m["par"]
    assert wc.outlook(m, 45, [{"r": 74, "w": 1, "o": "14"}], first_done=True)["proj"] is None
    assert wc.outlook(m, 45, [{"r": 186, "w": 8, "o": "45"}, {"r": 10, "w": 0, "o": "2"}])["proj"] is None
    assert wc.outlook(m, 20, [{"r": 20, "w": 0, "o": "3"}])["par"] < round(m["par"])          # shorter game, lower par


def test_live_card_carries_par_and_projection():
    import livescore
    m = wc.fit(HIST)
    row = {"status": "live", "max_overs": 40, "innings": [{"us": True, "runs": 74, "wkts": 1, "overs": "14.0"}]}
    livescore.add_wincast(row, m, None)
    assert row["wc"]["par"] > 0 and row["wc"]["proj"] > 74


def test_score_history_and_fall_of_wickets():
    """'The last 5 overs' and 'Fall of wickets' come from the scores seen at each check (Play-Cricket has no ball-by-ball)."""
    import livescore
    card = lambda outs: [{"n": n, "r": r, "out": n in outs} for n, r in (("A", 9), ("B", 27), ("C", 31), ("D", 20))]
    row = {"status": "live", "innings": [{"us": False, "runs": 186, "wkts": 8, "overs": "40.0", "card": []},
                                         {"us": True, "runs": 58, "wkts": 1, "overs": "15.0", "card": card({"A"})}]}
    livescore.add_history(row, None)
    assert row["sh"][-1] == [240 + 90, 1, 58, 1]
    assert row["fow"] == [{"i": 1, "w": 1, "r": 58, "r0": None, "o": "15.0", "n": "A"}]   # first sight: score unknown before this check
    prev = {"sh": row["sh"], "fow": row["fow"]}
    row2 = {"status": "live", "innings": [row["innings"][0], {"us": True, "runs": 91, "wkts": 3, "overs": "25.0", "card": card({"A", "B", "C"})}]}
    livescore.add_history(row2, prev)
    assert [f["n"] for f in row2["fow"]] == ["A", "B", "C"]
    assert row2["fow"][1]["r"] is None and row2["fow"][2]["r"] == 91 and row2["fow"][2]["r0"] == 58 and row2["fow"][2]["w"] == 3   # two in one check: only the newest has a score
    assert len(row2["sh"]) == 2
    row3 = {"status": "live", "innings": row2["innings"]}
    livescore.add_history(row3, {"sh": row2["sh"], "fow": row2["fow"]})
    assert len(row3["sh"]) == 2 and len(row3["fow"]) == 3                      # nothing changed, nothing added


def _row(runs, wkts, overs, outs, retired=()):
    names = ("A", "B", "C", "D", "E")
    card = [{"n": n, "r": 10, "out": n in outs or n in retired, "ho": "retired" if n in retired else ("ct" if n in outs else "")} for n in names]
    return {"status": "live", "innings": [{"us": True, "runs": runs, "wkts": wkts, "overs": overs, "card": card}]}


def test_fow_names_come_from_who_is_newly_out():
    """Review: a retired batter isn't a wicket, and the names follow who changed to out since the last check."""
    import livescore
    r1 = livescore.add_history(_row(40, 1, "10.0", {"B"}, retired={"A"}), None)
    assert [f["n"] for f in r1["fow"]] == ["B"]
    r2 = livescore.add_history(_row(60, 2, "14.0", {"B", "D"}, retired={"A"}), r1)
    assert [f["n"] for f in r2["fow"]] == ["B", "D"]


def test_first_sight_of_several_wickets_has_no_made_up_scores():
    import livescore
    r = livescore.add_history(_row(91, 3, "25.0", {"A", "B", "C"}), None)
    assert [f["r"] for f in r["fow"]] == [None, None, 91]


def test_corrected_wicket_is_taken_back():
    import livescore
    r1 = livescore.add_history(_row(91, 3, "25.0", {"A", "B", "C"}), None)
    r2 = livescore.add_history(_row(92, 2, "25.2", {"A", "B"}), r1)
    assert len(r2["fow"]) == 2
    r3 = livescore.add_history(_row(99, 3, "27.0", {"A", "B", "E"}), r2)
    assert r3["fow"][-1]["n"] == "E" and r3["fow"][-1]["r"] == 99


def test_scoreless_check_moves_the_history_on():
    import livescore
    r1 = livescore.add_history(_row(40, 1, "10.0", {"B"}), None)
    r2 = livescore.add_history(_row(40, 1, "12.0", {"B"}), r1)
    assert r2["sh"][-1][0] == 72 and len(r2["sh"]) == 1

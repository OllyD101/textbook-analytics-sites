"""Gameweek 1 is the first weekend with a game, and nobody's saved team is lost when the empty weeks before it go.

    python3 -m pytest tests/test_fantasy_first_week.py -q
"""
import os
import re
import sys
from datetime import date

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "pipeline"))
from fantasy_sync import start_at_first_game  # noqa: E402

WEEKS = ["2027-04-03", "2027-04-10", "2027-04-17", "2027-04-24", "2027-05-01"]
GWS = [{"gw": g, "season": 2027} for g in WEEKS]
GAMES = [{"date": date(2027, 4, 24), "xi": "1st"}, {"date": date(2027, 5, 1), "xi": "2nd"}, {"date": date(2027, 4, 25), "xi": "3rd"}]


def team(u, gw, cap):
    return {"user_id": u, "gw": gw, "players": [cap], "bench": [], "captain": cap, "vice": "V", "chip": None, "wildcard": True, "hit": 4}


class DB:
    def __init__(self, points=(), lose=False):
        self.e = [team("a", "2027-04-03", "old"), team("a", "2027-04-10", "new"), team("b", "2027-04-10", "x"), team("b", "2027-04-24", "already")]
        self.points, self.lose, self.deleted = list(points), lose, None

    def get(self, path):
        if path.startswith("fantasy_points"):
            return self.points
        m = re.search(r"gw=eq\.([\d-]+)", path)
        if m:
            return [t for t in self.e if t["gw"] == m[1]]
        lo, hi = re.search(r"gte\.([\d-]+)", path)[1], re.search(r"lte\.([\d-]+)", path)[1]
        return sorted((t for t in self.e if lo <= t["gw"] <= hi), key=lambda t: t["gw"])

    def upsert(self, table, rows, on):
        assert (table, on) == ("fantasy_entries", "user_id,gw")
        if not self.lose:
            self.e += rows

    def _req(self, method, path, body=None, prefer=None):
        assert method == "DELETE" and path == "fantasy_gameweeks?gw=gte.2027-04-03&gw=lt.2027-04-24"
        self.deleted = True


def test_empty_weeks_go_and_every_team_moves():
    db = DB()
    assert start_at_first_game(db, GWS, 2027, GAMES) == WEEKS[:3] and db.deleted
    first = {t["user_id"]: t for t in db.e if t["gw"] == "2027-04-24"}
    assert first["a"]["captain"] == "new" and first["b"]["captain"] == "already"      # the latest pick; never over a newer one
    assert "wildcard" not in first["a"] and "hit" not in first["a"]


def test_a_team_that_did_not_move_stops_it():
    db = DB(lose=True)
    with pytest.raises(RuntimeError):
        start_at_first_game(db, GWS, 2027, GAMES)
    assert not db.deleted


@pytest.mark.parametrize("why,db,gws,games", [
    ("points are in", DB(points=[{"gw": "2027-04-24"}]), GWS, GAMES),
    ("one XI's fixtures aren't out", DB(), GWS, GAMES[:2]),
    ("no fixtures", DB(), GWS, []),
    ("already done", DB(), GWS[3:], GAMES),
    ("the first game's week isn't set up", DB(), GWS[:3] + GWS[4:], GAMES),
])
def test_otherwise_nothing_changes(why, db, gws, games):
    assert start_at_first_game(db, gws, 2027, games) == [] and not db.deleted, why

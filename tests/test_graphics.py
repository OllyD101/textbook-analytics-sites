"""The social-graphics generator: opponent crests, result margins and the weekend's selection."""
import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / "graphics"))
import build  # noqa: E402


def test_crests_match_loosely():
    assert build.crest_for("Cottingham CC").endswith("cottingham.webp")
    assert build.crest_for("South Cave & Brantingham CC").endswith("south-cave.webp")
    assert build.crest_for("Hull Strikers CC").endswith("hull-strikers.webp")
    assert build.crest_for("Nowhere Town") is None


def test_margins():
    won_chasing = {"Result": "W", "Bat/Field First": "Field", "Runs Scored": 134, "Wickets Lost": 5, "Runs Conceded": 133, "Wickets Taken": 10}
    won_defending = {"Result": "W", "Bat/Field First": "Bat", "Runs Scored": 400, "Wickets Lost": 8, "Runs Conceded": 228, "Wickets Taken": 9}
    lost_batting_first = {"Result": "L", "Bat/Field First": "Bat", "Runs Scored": 134, "Wickets Lost": 10, "Runs Conceded": 135, "Wickets Taken": 2}
    assert build.margin(won_chasing) == "by 5 wickets"
    assert build.margin(won_defending) == "by 172 runs"
    assert build.margin(lost_batting_first) == "by 8 wickets"


def test_scores():
    assert build.score(133, 10) == "133" and build.score(134, 5) == "134/5"

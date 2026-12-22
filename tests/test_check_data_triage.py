"""pipeline/check_data.py: placeholder names ("Unsure") are reported once, not again as missing or duplicated players,
and the accepted list sets aside the back-filled seasons' known gaps.

    python3 -m pytest tests/test_check_data_triage.py -q
"""
import contextlib
import io
import os
import runpy
import sys

PIPE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "pipeline")


def _run():
    sys.path.insert(0, PIPE)
    out = io.StringIO()
    old = sys.argv
    sys.argv = [os.path.join(PIPE, "check_data.py")]
    try:
        with contextlib.redirect_stdout(out):
            g = runpy.run_path(os.path.join(PIPE, "check_data.py"))
    finally:
        sys.argv = old
    return g, out.getvalue()


def test_placeholder_is_one_finding_not_hundreds():
    g, _ = _run()
    assert g["_placeholder"]("Unsure") and g["_placeholder"]("TBC") and not g["_placeholder"]("Jordan Callis")
    for k in ("Fielder not in the team sheet", "Player listed twice", "Bowler not in the team sheet"):
        assert not [x for x in g["F"].get(k, []) if x.endswith("Unsure")], k


def test_only_recent_issues_are_left_open():
    g, text = _run()
    left = [x for v in g["F"].values() for x in v if x[:4].isdigit()]
    assert all(x[:4] >= "2018" for x in left), [x for x in left if x[:4] < "2018"][:5]
    assert int(text.split("New issues:")[1].split()[0]) < 20

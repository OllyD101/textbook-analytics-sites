"""Live card detail (pipeline/livescore.py): boundaries, fielders, overs, team sheet, site names.

    python -m pytest tests/test_live_detail.py -q
"""
import copy
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(REPO, "pipeline"))
from test_livescore_calendar import CFG, LIST, MD   # noqa: E402
import livescore as ls                               # noqa: E402
from transform import Names                          # noqa: E402

MD_FULL = MD
ROW = next(m for m in LIST if m["id"] == 500001)


def _names():
    km = json.load(open(os.path.join(REPO, "pipeline", "key_map.json")))
    base = json.load(open(os.path.join(HERE, "baseline_data.json")))
    players = set()
    for ds, col in (("batting", "Batter"), ("bowling", "Bowler"), ("fielding", "Fielder"), ("keeping", "Keeper")):
        players |= {r[km[col]] for r in base.get(ds, []) if km[col] in r}
    return Names(set(), players, {"opponents": {}, "players": {}}, {})


def test_card_keeps_boundaries_fielders_and_site_names():
    g = ls.summarise(MD_FULL, ROW, CFG, names=_names())
    b0 = g["innings"][0]["card"][0]
    assert {"pid", "site", "f4", "s6", "bowler", "fielder", "ho"} <= set(b0)
    assert all("o" in w and "m" in w and "site" in w for w in g["innings"][1]["bowling"])
    assert g["sheet"] and g["sheet"][0]["n"] and all(isinstance(p["wk"], bool) for p in g["sheet"])


def test_unresolved_name_has_no_site_and_adds_no_players():
    md = copy.deepcopy(MD_FULL); md["innings"][0]["bat"][0].update({"batsman_name": "Zz Nobody", "batsman_id": "999999999"})
    names = _names()
    assert ls.summarise(md, ROW, CFG, names=names)["innings"][0]["card"][0]["site"] is None
    assert not names.new_players and "999999999" not in names.by_id


def test_without_names_still_works():
    g = ls.summarise(MD_FULL, ROW, CFG)
    assert "site" not in g["innings"][0]["card"][0] or g["innings"][0]["card"][0]["site"] is None


def test_known_player_resolves_and_values():
    g = ls.summarise(MD_FULL, ROW, CFG, names=_names())
    assert g["innings"][0]["card"][0]["site"] == "Joe Hudson" and g["innings"][0]["card"][0]["pid"] == "900000"
    assert g["innings"][0]["card"][0]["ho"] == "b"
    w = g["innings"][1]["bowling"][0]
    assert w["o"] == "5" and w["m"] == 1 and w["pid"] == "900006"
    assert [p["n"] for p in g["sheet"]][:2] == ["Abdullah Zubair", "Alex Waterson"] and sum(p["wk"] for p in g["sheet"]) == 1


def test_empty_sheet():
    md = copy.deepcopy(MD_FULL); md["players"] = []
    assert ls.summarise(md, ROW, CFG)["sheet"] == []


def test_opposition_rows_never_get_a_site_name():
    md = copy.deepcopy(MD_FULL)
    md["innings"][1]["bat"][0].update({"batsman_name": "Joe Hudson", "batsman_id": "1"})        # opposition namesake
    md["innings"][0]["bowl"] = [{"bowler_name": "Joe Hudson", "bowler_id": "2", "overs": "3", "maidens": "0", "runs": "9", "wickets": "1"}]
    g = ls.summarise(md, ROW, CFG, names=_names())
    assert g["innings"][1]["card"][0]["site"] is None and g["innings"][1]["card"][0]["pid"] == "1"
    assert g["innings"][0]["bowling"][0]["site"] is None and g["innings"][0]["bowling"][0]["pid"] == "2"
    assert g["innings"][1]["bowling"][0]["site"]            # Hessle bowler still resolves


def test_pc_players_follows_aliases_and_skips_placeholders():
    import run
    state = {"players": {"1": "Steve Cooper", "2": "T.B.C"}}
    aliases = {"players": {"Steve Cooper": "Steven Cooper", "T.B.C": "Unsure"}}
    assert run.pc_players(state, aliases) == {"1": "Steven Cooper"}

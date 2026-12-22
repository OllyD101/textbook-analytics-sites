"""pipeline/manual/hidden_people.json: someone who asks to be removed is replaced in every file the site publishes.

    python3 -m pytest tests/test_hidden_people.py -q
"""
import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "pipeline"))
import run  # noqa: E402


def test_a_hidden_name_is_replaced_everywhere(monkeypatch):
    monkeypatch.setattr(run, "HIDDEN", run._hidden_rules([{"name": "Sam Example"}, {"name": "Ann Other", "show_as": "Player A"}]))
    out = run.no_markup({"Batter": "Sam Example", "report": "Sam Example's 50 and Ann Other's three wickets",
                         "list": ["Ann Other", "Sam Examples"], "n": 3})
    assert out == {"Batter": "Name withheld 1", "report": "Name withheld 1's 50 and Player A's three wickets",
                   "list": ["Player A", "Sam Examples"], "n": 3}


def test_no_list_changes_nothing(monkeypatch):
    monkeypatch.setattr(run, "HIDDEN", run._hidden_rules([]))
    assert run.no_markup({"a": "Sam Example <b>"}) == {"a": "Sam Example b"}


def test_the_shipped_list_reads(tmp_path):
    path = os.path.join(os.path.dirname(run.__file__), "manual", "hidden_people.json")
    data = json.load(open(path, encoding="utf-8"))
    assert isinstance(data.get("people"), list)
    run._hidden_rules(data["people"])

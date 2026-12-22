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


def test_names_used_as_keys_and_other_cases_are_replaced(monkeypatch):
    monkeypatch.setattr(run, "HIDDEN", run._hidden_rules([{"name": "Sam Example"}]))
    assert run.no_markup({"Sam Example": [1], "b": "SAM EXAMPLE c Smith"}) == {"Name withheld 1": [1], "b": "Name withheld 1 c Smith"}


def test_fantasy_never_gets_a_hidden_name(monkeypatch, tmp_path):
    import fantasy
    import fantasy_sync
    monkeypatch.setattr(run, "HIDDEN", run._hidden_rules([{"name": "Sam Example"}]))
    player = {"name": "Sam Example", "position": "BAT", "price": 5, "start_price": 5, "xi": "1st", "active": True}
    # the same person twice: once from the data under the new label, once from positions.csv under the real name
    monkeypatch.setattr(fantasy_sync, "build_payload", lambda *a, **k: (
        [dict(player), dict(player, name="Name withheld 1")], [{"player": "Sam Example", "gw": "2027-05-01", "points": 1}], [], ["Sam Example (BAT)"], []))
    monkeypatch.setattr(fantasy, "player_review", lambda *a: {"Sam Example": {"runs": 1}})
    sent = {}

    class Client:
        def get(self, q):
            return [{"gw": "2027-05-01", "season": 2027}] if "gameweeks" in q else []
        def upsert(self, table, rows, on):
            sent[table] = rows
        def patch(self, *a):
            pass
    review = tmp_path / "review.json"
    from datetime import date
    out = fantasy_sync.sync({"matches": []}, "publish", today=date(2027, 5, 1), client=Client(), review_path=str(review))
    assert out["status"] == "sent", out
    assert "Sam Example" not in json.dumps([sent, out]) + review.read_text()
    assert len(sent["fantasy_players"]) == 1            # Supabase refuses a batch with the same player in it twice

"""pipeline/manual/hidden_people.json: someone who asks to be removed is replaced in every file the site publishes.

    python3 -m pytest tests/test_hidden_people.py -q
"""
import json
import os
import shutil
import subprocess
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


# ── The whole site: python pipeline/hide_people.py
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def _copy_of_the_site(tmp_path):
    root = tmp_path / "site"
    for d in ("docs", "frontend", "pipeline", "fantasy"):
        shutil.copytree(os.path.join(ROOT, d), root / d, ignore=shutil.ignore_patterns("node_modules", "__pycache__", "*.png", "fonts", "splash"))
    shutil.copy(os.path.join(ROOT, "package.json"), root)
    if os.path.isdir(os.path.join(ROOT, "node_modules")):
        os.symlink(os.path.join(ROOT, "node_modules"), root / "node_modules")
    return root


def _hide(root, secret, *args):
    return subprocess.run([sys.executable, "pipeline/hide_people.py", *args], cwd=root, capture_output=True, text=True,
                          env={**os.environ, "HIDDEN_PEOPLE": secret})


def test_removing_someone_takes_them_off_every_file_of_the_real_site(tmp_path):
    """Two real players, one with a photo and both named in the page code. The promise is docs/privacy.html's."""
    root = _copy_of_the_site(tmp_path)
    photos = json.loads((root / "docs/players/index.json").read_text(encoding="utf-8"))["players"]
    src = "".join(p.read_text(encoding="utf-8") for p in (root / "frontend/src").iterdir())
    with_photo = next(n for n in photos if n in src)
    other = next(n for n in json.loads((root / "docs/pc-players.json").read_text(encoding="utf-8")).values() if n not in photos and n.count(" ") == 1)
    secret = f"{with_photo} = Player A\n{other}\n"
    before = _hide(root, secret, "--check")
    assert before.returncode == 1 and "docs/data.json" in before.stdout and "docs/league/" in before.stdout
    done = _hide(root, secret)
    assert done.returncode == 0, done.stdout + done.stderr
    assert "photo removed" in done.stdout and with_photo not in done.stdout + done.stderr and other not in done.stdout + done.stderr   # public logs
    assert not (root / "docs/players" / photos[with_photo]).exists() and _hide(root, secret, "--check").returncode == 0
    for d in ("docs", "frontend/src"):
        for p in (root / d).rglob("*"):
            if p.is_file() and p.suffix in (".json", ".html", ".js", ".csv", ".ics"):
                t = p.read_text(encoding="utf-8").lower()
                assert with_photo.lower() not in t and other.lower() not in t, p
                if p.suffix == ".json":
                    json.loads(t)
    if (root / "node_modules").exists():   # the page and its sources still agree, so the next change builds
        assert subprocess.run(["node", "frontend/build.mjs", "--check"], cwd=root, capture_output=True).returncode == 0


def test_the_secret_is_one_person_a_line_and_the_label_is_safe_in_page_code():
    rules = run._hidden_rules(run._hidden_from_secret("Sam O'Example = Player <A>'\"\n\n  Ann   Other \n"))
    assert [(r[1], r[2]) for r in rules] == [("Player A", "Sam O'Example"), ("Name withheld 2", "Ann Other")]
    for written in ("Sam O'Example", "Sam O\\'Example", "Sam O\u2019Example", "sam o&#39;example"):
        assert rules[0][0].fullmatch(written), written


def test_the_next_update_uses_the_new_name_for_a_removed_person():
    from transform import Names
    alias = {**{"S Example": "Player A"}, "Sam Example": "Player A"}
    n = Names(set(), {"Player A"}, {"players": alias}, {"77": "Sam Example"})
    assert n.player("Sam Example", "77") == "Player A" and n.player("S Example") == "Player A" and not n.new_players


def test_every_job_that_publishes_names_knows_who_to_leave_out():
    wf = os.path.join(ROOT, ".github", "workflows")
    for f in ("update-data.yml", "update-league.yml", "watch-live.yml", "remove-people.yml", "gameday-alert.yml"):
        assert "HIDDEN_PEOPLE: ${{ secrets.HIDDEN_PEOPLE }}" in open(os.path.join(wf, f), encoding="utf-8").read(), f


def test_a_misspelt_name_is_not_taken_for_one_already_gone(tmp_path):
    root = _copy_of_the_site(tmp_path)
    r = _hide(root, "Jordann Calliss = Player A\n")
    assert r.returncode == 1 and "Check the spelling" in r.stdout and "Calliss" not in r.stdout + r.stderr

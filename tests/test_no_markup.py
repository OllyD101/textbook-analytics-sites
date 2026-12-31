"""Names come from Play-Cricket, where any club's scorer can type them. Nothing the site shows may carry markup:
the pipeline drops < and > from every text it writes and makes " curly, so an older page that shows a name as it is can't be made
to run code. (Real names and results never contain them.)"""
import json, os, sys, tempfile
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "pipeline"))
import run, livescore


def test_written_data_has_no_markup():
    obj = {"batting": [{"Batter": "<img src=x onerror=alert(1)>Smith", "Opponent": "O'Neill \"Jr\" & Sons", "Runs": 5}], "n": [1, "a<b>c"]}
    with tempfile.TemporaryDirectory() as d:
        p = os.path.join(d, "x.json")
        run.write_json(p, obj)
        back = json.load(open(p, encoding="utf-8"))
    assert back["batting"][0]["Batter"] == "img src=x onerror=alert(1)Smith"
    assert back["batting"][0]["Opponent"] == "O'Neill \u201dJr\u201d & Sons"    # a straight " could end the attribute a name is shown in; ' and & stay
    assert back["batting"][0]["Runs"] == 5 and back["n"] == [1, "abc"]
    assert obj["batting"][0]["Batter"].startswith("<img")                       # the caller's data is left alone


def test_live_rows_sent_to_supabase_have_no_markup(monkeypatch):
    sent = {}
    class R:
        status = 201
        def read(self): return b""
        def __enter__(self): return self
        def __exit__(self, *a): return False
    def fake_open(req, timeout=0):
        sent["body"] = json.loads(req.data.decode())
        return R()
    monkeypatch.setenv("SUPABASE_URL", "https://x.supabase.co")
    monkeypatch.setenv("SUPABASE_SERVICE_KEY", "k")
    monkeypatch.setattr(livescore.urllib.request, "urlopen", fake_open)
    livescore.save([{"key": "1", "updated": "2027-04-24T12:00:00Z", "opponent": "<script>x</script>Ferriby", "innings": [{"side": "A<b>", "card": [{"n": "<i>Bob</i>", "r": 3}]}]}])
    row = sent["body"][0]["data"]
    assert row["opponent"] == "scriptx/scriptFerriby" and row["innings"][0]["side"] == "Ab" and row["innings"][0]["card"][0]["n"] == "iBob/i"

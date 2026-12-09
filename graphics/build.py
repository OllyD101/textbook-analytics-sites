"""Build the Hessle CC social graphics from the site's data.

    python graphics/build.py                    # latest matchday + table + fixtures, into docs/graphics/latest
    python graphics/build.py --sample-fixtures  # also draw up-next / season fixtures from last season's dates (for testing)

Each graphic is written as a JPG (to post) and a PDF (Canva imports PDFs as editable designs), and listed in
graphics/out/manifest.json. The workflow publishes graphics/out to the rolling "graphics-latest" GitHub release. Player photos come from docs/players; the first time a player is needed his
cut-out is enlarged 4x with the EDSR super-resolution model and cached in graphics/cache/players.
"""
import argparse, csv, datetime as dt, hashlib, json, re, shutil, sys, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"
G = ROOT / "graphics"
TEMPLATE = G / "templates" / "graphic.html"
OUT = G / "out"  # published to the "graphics-latest" GitHub release, not committed
CACHE = G / "cache" / "players"
MODEL = G / "models" / "EDSR_x4.pb"
MODEL_URL = "https://raw.githubusercontent.com/Saafke/EDSR_Tensorflow/master/models/EDSR_x4.pb"
sys.path.insert(0, str(ROOT / "pipeline"))
from ratings import game_ratings, index_by_game  # noqa: E402

XI_NAME = {"1st": "1st", "2nd": "2nd", "3rd": "3rd"}
SAMPLE_FIXTURES = [  # last season's 1st XI list, used only with --sample-fixtures
    ("2026-04-25", "Walkington", "Home"), ("2026-05-02", "Cottingham CC", "Home"), ("2026-05-09", "North Ferriby", "Away"),
    ("2026-05-16", "Hull Strikers CC", "Home"), ("2026-05-23", "Kirkella CC", "Away"), ("2026-05-25", "Cherry Burton CC", "Away"),
    ("2026-05-30", "Driffield Town", "Home"), ("2026-06-06", "Brandesburton CC", "Away"), ("2026-06-13", "Welton CC", "Away"),
    ("2026-06-20", "Sutton", "Home"), ("2026-06-27", "Beverley Town", "Away"), ("2026-07-04", "North Ferriby", "Home"),
    ("2026-07-11", "Cottingham CC", "Away"), ("2026-07-18", "Welton CC", "Home"), ("2026-07-25", "Kirkella CC", "Home"),
    ("2026-08-01", "Walkington", "Away"), ("2026-08-08", "Cherry Burton CC", "Home"), ("2026-08-15", "Driffield Town", "Away"),
    ("2026-08-22", "Brandesburton CC", "Home"), ("2026-08-29", "Hull Strikers CC", "Away"), ("2026-09-05", "Sutton", "Away"),
    ("2026-09-12", "Beverley Town", "Home")]


# ---------------------------------------------------------------- data
def load_data():
    fwd = json.loads((ROOT / "pipeline" / "key_map.json").read_text())
    rev = {v: k for k, v in fwd.items()}
    raw = json.loads((DOCS / "data.json").read_text())
    return {t: [{rev.get(k, k): v for k, v in r.items()} for r in rows] for t, rows in raw.items()}


def num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


CRESTS = {p.stem: p for p in (DOCS / "crests").glob("*.webp")}


def crest_for(name):
    """Opponent name -> crest path relative to the template, or None (the template then shows initials)."""
    s = re.sub(r"\b(cc|c\.c\.|cricket club|\d+(st|nd|rd|th)( xi)?)\b", " ", str(name).lower())
    s = re.sub(r"&.*$", "", s)
    slug = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    hit = CRESTS.get(slug) or next((p for k, p in CRESTS.items() if slug.startswith(k) or k.startswith(slug)), None)
    return "../../docs/crests/" + hit.name if hit else None


def short(name):
    return re.sub(r"\s*\b(CC|Cricket Club)\b\.?", "", str(name)).strip()


def score(runs, wkts):
    return f"{runs}" if wkts in (10, None) else f"{runs}/{wkts}"


def overs(o):
    return ("%g" % o) if num(o) else "–"


def ddmm(date):
    return dt.date.fromisoformat(date).strftime("%d.%m")


def ddmmyy(date):
    return dt.date.fromisoformat(date).strftime("%d.%m.%y")


# ---------------------------------------------------------------- photos
PHOTOS = json.loads((DOCS / "players" / "index.json").read_text()).get("players", {})
_sr = None


def photo_for(name):
    """Cached 4x cut-out for a player, made on first use. None if the club has no photo of him."""
    f = PHOTOS.get(name)
    if not f:
        return None
    out = CACHE / (Path(f).stem + ".png")
    if not out.exists():
        upscale(DOCS / "players" / f, out)
    return "../cache/players/" + out.name


def upscale(src, out):
    global _sr
    from PIL import Image, ImageFilter
    im = Image.open(src).convert("RGBA")
    try:
        import cv2, numpy as np
        if _sr is None:
            if not MODEL.exists():
                MODEL.parent.mkdir(parents=True, exist_ok=True)
                urllib.request.urlretrieve(MODEL_URL, MODEL)
            _sr = cv2.dnn_superres.DnnSuperResImpl_create(); _sr.readModel(str(MODEL)); _sr.setModel("edsr", 4)
        up = Image.fromarray(_sr.upsample(np.asarray(im.convert("RGB"))[:, :, ::-1].copy())[:, :, ::-1])
    except Exception as e:  # no OpenCV / model: plain enlargement, still usable
        print(f"  upscale fallback for {src.name}: {e}")
        up = im.convert("RGB").resize((im.width * 4, im.height * 4), Image.LANCZOS)
    a = im.split()[3].resize(up.size, Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.2))
    a = a.point(lambda v: 0 if v < 40 else (255 if v > 215 else int((v - 40) * 255 / 175)))
    up.putalpha(a)
    up = up.crop(up.split()[3].getbbox())
    up = up.crop((0, 0, up.width, min(up.height, int(up.width * 1.05))))  # head and chest, as the layout expects
    out.parent.mkdir(parents=True, exist_ok=True)
    up.save(out, optimize=True)
    print(f"  upscaled {src.name} -> {out.name} {up.size}")


# ---------------------------------------------------------------- one match
def match_rows(D, m):
    key = lambda r: r["Date"] == m["Date"] and r["Team"] == m["Team"]
    return {t: [r for r in D[t] if key(r)] for t in ("batting", "bowling", "fielding", "keeping", "motm")}


def margin(m):
    r, first = m["Result"], m.get("Bat/Field First")
    if r == "W":
        return f"by {m['Runs Scored'] - m['Runs Conceded']} runs" if first == "Bat" else f"by {10 - (m['Wickets Lost'] or 0)} wickets"
    if r == "L":
        return f"by {m['Runs Conceded'] - m['Runs Scored']} runs" if first == "Field" else f"by {10 - (m['Wickets Taken'] or 0)} wickets"
    return "Match drawn" if r == "D" else ""


def best_bat(rows):
    b = [r for r in rows["batting"] if num(r.get("Runs")) and r.get("Dismissal") != "DNB"]
    if not b:
        return None
    r = max(b, key=lambda r: (r["Runs"], -(r["Balls"] if num(r.get("Balls")) else 999)))
    no = "*" if "not out" in str(r.get("Dismissal", "")).lower() else ""
    return r, f"{r['Runs']}{no}" + (f" ({r['Balls']})" if num(r.get("Balls")) and not r.get("BallsEstimated") else "")


def best_bowl(rows):
    b = [r for r in rows["bowling"] if num(r.get("Wickets"))]
    if not b:
        return None
    r = max(b, key=lambda r: (r["Wickets"], -(r["Runs"] if num(r.get("Runs")) else 999)))
    return r, f"{r['Wickets']}-{r['Runs']}"


def common(m, xi, player_name):
    return {"xi": xi, "crest": "../../docs/logo.png", "player": {"name": player_name, "photo": photo_for(player_name)} if player_name else None}


def result_graphic(D, m, rows, motm, rt):
    xi = m["Team"]
    bb, bw = best_bat(rows), best_bowl(rows)
    facts = []
    if motm:
        facts.append(["Man of the Match", motm + (f"  {rt[motm]['rating']:.1f}" if motm in rt else "")])
    if bb:
        facts.append(["Top score", f"{bb[0]['Batter']} {bb[1]}"])
    if bw:
        facts.append(["Best bowling", f"{bw[0]['Bowler']} {bw[1]}"])
    d = common(m, xi, motm if motm in PHOTOS else next((p for p in sorted(rt, key=lambda p: -rt[p]["rating"]) if p in PHOTOS), None))
    d.update(type="result", result=m["Result"], margin=margin(m) or "", date=ddmmyy(m["Date"]), home=m.get("Home/Away") == "Home",
             us={"name": f"Hessle {xi} XI", "score": score(m["Runs Scored"], m["Wickets Lost"]), "overs": overs(m.get("Overs Batted"))},
             them={"name": short(m["Opponent"]), "crest": crest_for(m["Opponent"]), "home": m.get("Home/Away") != "Home",
                   "score": score(m["Runs Conceded"], m["Wickets Taken"]), "overs": overs(m.get("Overs Bowled"))},
             facts=facts[:3])
    return d


def player_lines(name, rows):
    out = []
    for r in rows["bowling"]:
        if r.get("Bowler") == name and num(r.get("Wickets")):
            out.append(f"{r['Wickets']}-{r['Runs']} in {overs(r.get('Overs'))} overs")
    for r in rows["batting"]:
        if r.get("Batter") == name and num(r.get("Runs")) and r.get("Dismissal") != "DNB":
            no = "*" if "not out" in str(r.get("Dismissal", "")).lower() else ""
            balls = f" off {r['Balls']} ball{'s' if r['Balls'] != 1 else ''}" if num(r.get("Balls")) and not r.get("BallsEstimated") else ""
            out.append(f"{r['Runs']}{no}{balls}")
    ct = sum(1 for r in rows["fielding"] + rows["keeping"] if (r.get("Fielder") or r.get("Keeper")) == name)
    if ct:
        out.append(f"{ct} catch{'es' if ct > 1 else ''}" if ct else "")
    return out


def motm_graphic(m, rows, motm, rt):
    d = common(m, m["Team"], motm)
    d.update(type="motm", name=motm, rating=rt.get(motm, {}).get("rating", 0), lines=player_lines(motm, rows)[:3],
             opp={"name": short(m["Opponent"]), "crest": crest_for(m["Opponent"]), "home": m.get("Home/Away") != "Home"},
             date=ddmmyy(m["Date"]), resultLine=(("Won " if m["Result"] == "W" else "Lost " if m["Result"] == "L" else "") + (margin(m) or "Drawn")).strip())
    return d


def milestones(m, rows):
    out = []
    opp = {"name": short(m["Opponent"]), "crest": crest_for(m["Opponent"]), "home": m.get("Home/Away") != "Home"}
    for r in rows["batting"]:
        if num(r.get("Runs")) and r["Runs"] >= 100:
            no = "*" if "not out" in str(r.get("Dismissal", "")).lower() else ""
            lines = []
            if num(r.get("Balls")) and not r.get("BallsEstimated"):
                lines.append(f"{r['Balls']} balls")
            if num(r.get("4s")) or num(r.get("6s")):
                lines.append(f"{r.get('4s') or 0} fours, {r.get('6s') or 0} sixes")
            d = common(m, m["Team"], r["Batter"])
            d.update(type="milestone", label="HUNDRED", big=f"{r['Runs']}{no}", name=r["Batter"], lines=lines, opp=opp, date=ddmmyy(m["Date"]))
            out.append(("hundred-" + slug(r["Batter"]), d))
    for r in rows["bowling"]:
        if num(r.get("Wickets")) and r["Wickets"] >= 5:
            d = common(m, m["Team"], r["Bowler"])
            d.update(type="milestone", label="FIVE-WICKET HAUL", big=f"{r['Wickets']}-{r['Runs']}", name=r["Bowler"],
                     lines=[f"{overs(r.get('Overs'))} overs", f"{r.get('Maidens') or 0} maidens"], opp=opp, date=ddmmyy(m["Date"]))
            out.append(("fivefor-" + slug(r["Bowler"]), d))
    return out


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


# ---------------------------------------------------------------- league table and fixtures
def table_graphics():
    L = json.loads((DOCS / "league.json").read_text())
    out = []
    for xi, t in (L.get("tables") or {}).items():
        rows = [{"pos": r["pos"], "name": "Hessle" if r.get("isHessle") else r.get("short") or short(r["team"]),
                 "crest": "../../docs/logo.png" if r.get("isHessle") else crest_for(r.get("short") or r["team"]),
                 "P": r.get("P", ""), "W": r.get("W", ""), "L": r.get("L", ""), "pts": r.get("pts", ""), "isHessle": r.get("isHessle", False)}
                for r in t.get("rows", [])][:12]
        if rows:
            d = {"type": "table", "xi": xi, "crest": "../../docs/logo.png", "title": f"{xi} XI · " + (t.get("division_name") or "YPL North"), "rows": rows}
            out.append((f"table-{xi}", d))
    return out


def load_fixtures(sample):
    fx = []
    p = DOCS / "fixtures.csv"
    if p.exists():
        for r in csv.DictReader(p.open()):
            if r.get("Date") and r.get("Opponent"):
                fx.append((r["Date"], r.get("XI") or "1st", r["Opponent"], r.get("Home/Away") or "Home"))
    if not fx and sample:
        fx = [(d, "1st", o, h) for d, o, h in SAMPLE_FIXTURES]
    return fx


def fixture_graphics(D, fx, today, sample):
    out = []
    for xi in sorted({f[1] for f in fx}):
        mine = sorted(f for f in fx if f[1] == xi)
        ahead = mine if sample else [f for f in mine if f[0] >= today.isoformat()]
        if not ahead:
            continue
        item = lambda f: {"name": short(f[2]), "crest": crest_for(f[2]), "home": f[3].lower().startswith("h"), "date": ddmm(f[0]),
                          "time": dt.date.fromisoformat(f[0]).strftime("%a").upper() + " 1:00 PM"}
        star = featured_player(D, xi)
        out.append((f"upnext-{xi}", {"type": "upnext", "xi": xi, "crest": "../../docs/logo.png",
                                     "player": {"name": star, "photo": photo_for(star)} if star else None,
                                     "fixtures": [item(f) for f in ahead[:3]]}))
        if len(mine) >= 6:
            out.append((f"fixtures-{xi}", {"type": "fixtures", "xi": xi, "crest": "../../docs/logo.png",
                                           "season": dt.date.fromisoformat(mine[0][0]).year, "fixtures": [item(f) for f in mine[:24]]}))
    return out


def featured_player(D, xi):
    """The XI's most recent Man of the Match who has a photo."""
    for r in sorted((r for r in D.get("motm", []) if r["Team"] == xi), key=lambda r: r["Date"], reverse=True):
        if r.get("MOTM") in PHOTOS:
            return r["MOTM"]
    return next(iter(PHOTOS), None)


# ---------------------------------------------------------------- render
def render(items, src=None):
    from playwright.sync_api import sync_playwright
    OUT.mkdir(parents=True, exist_ok=True)
    for f in OUT.glob("*"):
        f.unlink()
    manifest = []
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={"width": 1080, "height": 1350})
        for name, d in items:
            pg.goto(TEMPLATE.as_uri())
            pg.evaluate("d => window.render(d)", d)
            pg.wait_for_timeout(300)
            pg.screenshot(path=str(OUT / f"{name}.jpg"), type="jpeg", quality=92)   # to post
            pg.goto(TEMPLATE.as_uri())
            pg.evaluate("d => window.render(d, true)", d)                        # for Canva: no grain or wear, text stays text
            pg.wait_for_timeout(300)
            pg.pdf(path=str(OUT / f"{name}.pdf"), width="1080px", height="1350px", print_background=True, page_ranges="1")
            digest = hashlib.sha1(json.dumps(d, sort_keys=True).encode()).hexdigest()[:12]
            manifest.append({"id": f"{name}-{digest}", "name": name, "type": d["type"], "xi": d.get("xi"),
                             "jpg": f"{name}.jpg", "pdf": f"{name}.pdf"})
            print("  drew", name)
        b.close()
    (OUT / "manifest.json").write_text(json.dumps({"generated": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "source": src, "items": manifest}, indent=1))


def source_hash():
    """Fingerprint of everything the graphics are drawn from, so unchanged data is not redrawn."""
    h = hashlib.sha1()
    for f in ("data.json", "league.json", "fixtures.csv", "players/index.json"):
        p = DOCS / f
        if p.exists():
            h.update(p.read_bytes())
    h.update(TEMPLATE.read_bytes())
    return h.hexdigest()[:16]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true", help="print 'changed' or 'unchanged' and exit")
    ap.add_argument("--force", action="store_true", help="redraw even if the data has not changed")
    ap.add_argument("--sample-fixtures", action="store_true", help="draw fixtures graphics from last season's dates")
    ap.add_argument("--only", help="comma-separated graphic names to draw")
    a = ap.parse_args()
    src = source_hash()
    man = OUT / "manifest.json"
    old = json.loads(man.read_text()).get("source") if man.exists() else None
    if a.check:
        print("unchanged" if old == src else "changed")
        return
    if old == src and not (a.force or a.only or a.sample_fixtures):
        print("Data unchanged since the last graphics; nothing to draw.")
        return
    D = load_data()
    ix = index_by_game(D)
    latest = max(m["Date"] for m in D["matches"])
    weekend = [m for m in D["matches"] if (dt.date.fromisoformat(latest) - dt.date.fromisoformat(m["Date"])).days <= 3]
    items = []
    for m in sorted(weekend, key=lambda m: m["Team"]):
        rows = match_rows(D, m)
        rt = game_ratings(ix[(m["Date"], m["Team"])]) if (m["Date"], m["Team"]) in ix else {}
        motm = next((r["MOTM"] for r in rows["motm"]), None) or (max(rt, key=lambda p: rt[p]["rating"]) if rt else None)
        items.append((f"result-{m['Team']}", result_graphic(D, m, rows, motm, rt)))
        if motm:
            items.append((f"motm-{m['Team']}", motm_graphic(m, rows, motm, rt)))
        items += [(f"{n}-{m['Team']}", d) for n, d in milestones(m, rows)]
    items += table_graphics()
    items += fixture_graphics(D, load_fixtures(a.sample_fixtures), dt.date.today(), a.sample_fixtures)
    if a.only:
        keep = set(a.only.split(","))
        items = [i for i in items if i[0] in keep]
    print(f"{len(items)} graphics for the matchday of {latest}")
    render(items, src)


if __name__ == "__main__":
    main()

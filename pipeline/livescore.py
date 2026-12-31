"""Live scores: on match days, today's Hessle games from Play-Cricket, about once a minute, for the site's scoreboard.

Play-Cricket's scorecards fill in during a game when the scorer uses the Play-Cricket Scorer app with live scoring on.
Each game's score is saved to Supabase (table live_scores, see alerts/live_scores_setup.sql); the site reads it every
minute, so the score moves without the site having to be rebuilt. pipeline/live_loop.py runs check() over and over.

    python pipeline/livescore.py                          # today's games (UK date)
    python pipeline/livescore.py --date 2026-04-25 --fixtures tests/fixtures --dry   # test: print, save nothing
"""
import argparse
import json
import os
import re
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)


def _n(v, cast=int):
    try:
        return cast(float(v)) if cast is int else cast(v)
    except (TypeError, ValueError):
        return None


def _balls(overs):
    """'22.5' overs -> 137 balls"""
    try:
        o, _, b = str(overs or "0").partition(".")
        return int(o) * 6 + int(b or 0)
    except ValueError:
        return 0


def _short(name):
    p = (name or "").split()
    return p[-1] if p else ""


AT_CREASE = {"not out", "no", "retired not out", ""}
NOT_BATTED = {"did not bat", "dnb", "absent", ""}


def how_text(b):
    """'c Smith b Jones', 'lbw b Jones', 'run out (Smith)' from a Play-Cricket batting row."""
    h = (b.get("how_out") or "").strip().lower()
    f, w = _short(b.get("fielder_name")), _short(b.get("bowler_name"))
    if h in ("ct", "caught", "c"):
        return f"c & b {w}" if f and f == w else f"c {f} b {w}" if f else f"c ? b {w}"
    if h in ("b", "bowled"):
        return f"b {w}"
    if h == "lbw":
        return f"lbw b {w}"
    if h in ("st", "stumped"):
        return f"st {f} b {w}"
    if "run" in h:
        return f"run out ({f})" if f else "run out"
    if "hit" in h:
        return f"hit wicket b {w}"
    return h


def _site_name(names, name, pid):
    """The dashboard's name for a player, or None when they aren't a player the site already knows.
    Leaves names.new_players / names.by_id untouched (a live card must not add players)."""
    if names is None or not (name or "").strip():
        return None
    pid = str(pid) if pid not in (None, "") else None
    seen = pid in names.by_id if pid else False
    keep_new, keep_ids = set(names.new_players), dict(names.by_id)
    try:
        res = names.player(name, pid)
    finally:
        names.new_players.clear(); names.new_players.update(keep_new)
        names.by_id.clear(); names.by_id.update(keep_ids)
    return res if res and (seen or res in names.known_players) else None


def _sheet(md, home, names):
    """Hessle's team sheet in batting position order: [{n, pid, site, wk}], [] if not entered."""
    rows = []
    for blk in md.get("players") or []:
        rows += blk.get("home_team" if home else "away_team") or []
    rows = sorted((r for r in rows if r.get("player_name")), key=lambda r: _n(r.get("position")) or 99)
    return [{"n": r["player_name"], "pid": str(r.get("player_id") or "") or None, "site": _site_name(names, r["player_name"], r.get("player_id")),
             "wk": bool(r.get("wicket_keeper"))} for r in rows]


def summarise(md, listing, cfg, now=None, names=None):
    """One game's live state from its match_detail (and listing row), or None if it isn't a Hessle game.
    names (a transform.Names) adds each player's dashboard name as "site"; without it "site" is left out."""
    from run import hessle_xi
    team = hessle_xi(listing or md, cfg) or hessle_xi(md, cfg)
    if not team:
        return None
    club = cfg["club_name_match"].lower()
    home = club in (md.get("home_club_name") or (listing or {}).get("home_club_name") or "").lower()
    us_id = str(md.get("home_team_id") if home else md.get("away_team_id"))
    opp = (md.get("away_club_name") if home else md.get("home_club_name")) or ""
    max_overs = _n((listing or {}).get("no_of_overs") or md.get("no_of_overs"))
    inns = []
    for i in md.get("innings") or []:
        runs, wk = _n(i.get("runs")), _n(i.get("wickets"))
        bat = i.get("bat") or []
        if runs is None and not bat:
            continue
        us = str(i.get("team_batting_id")) == us_id or club in (i.get("team_batting_name") or "").lower()
        batters = [b for b in bat if (b.get("how_out") or "").strip().lower() in AT_CREASE and ((_n(b.get("balls")) or 0) > 0 or (_n(b.get("runs")) or 0) > 0)]
        bowl = sorted(i.get("bowl") or [], key=lambda b: (-(_n(b.get("wickets")) or 0), _n(b.get("runs")) or 0))
        played = [b for b in bat if (b.get("how_out") or "").strip().lower() not in NOT_BATTED or (_n(b.get("balls")) or 0) > 0 or (_n(b.get("runs")) or 0) > 0]
        inns.append({"side": "Hessle" if us else opp, "us": us, "runs": runs or 0, "wkts": wk or 0, "overs": i.get("overs") or "0",
                     "declared": bool(i.get("declared")),
                     "card": [{"n": b.get("batsman_name"), "r": _n(b.get("runs")) or 0, "b": _n(b.get("balls")),
                               "out": (b.get("how_out") or "").strip().lower() not in AT_CREASE, "how": how_text(b),
                               "pid": str(b.get("batsman_id") or "") or None, "f4": _n(b.get("fours")), "s6": _n(b.get("sixes")),
                               "bowler": b.get("bowler_name") or None, "fielder": b.get("fielder_name") or None,
                               "ho": (b.get("how_out") or "").strip().lower(),
                               **({"site": _site_name(names, b.get("batsman_name"), b.get("batsman_id")) if us else None} if names is not None else {})} for b in played],
                     "bowling": [{"n": b.get("bowler_name"), "w": _n(b.get("wickets")) or 0, "r": _n(b.get("runs")) or 0,
                                  "pid": str(b.get("bowler_id") or "") or None, "o": str(b.get("overs") or "0"), "m": _n(b.get("maidens")) or 0,
                                  **({"site": None if us else _site_name(names, b.get("bowler_name"), b.get("bowler_id"))} if names is not None else {})} for b in (i.get("bowl") or [])],
                     "batters": [{"name": b.get("batsman_name"), "runs": _n(b.get("runs")) or 0, "balls": _n(b.get("balls"))} for b in batters[:2]],
                     "best_bowler": ({"name": bowl[0].get("bowler_name"), "w": _n(bowl[0].get("wickets")) or 0, "r": _n(bowl[0].get("runs")) or 0} if bowl else None)})
    result = (md.get("result_description") or "").strip()
    if result or (md.get("result") or "").strip() not in ("", "M"):
        status = "result"
    elif not inns:
        status = "not started"
    else:
        cur = inns[-1]
        done = cur["wkts"] >= 10 or (max_overs and _balls(cur["overs"]) >= max_overs * 6) or cur["declared"]
        status = "innings break" if len(inns) == 1 and done else "live"
    chase = None
    if len(inns) == 2 and status == "live":
        target = inns[0]["runs"] + 1
        need = target - inns[1]["runs"]
        left = (max_overs * 6 - _balls(inns[1]["overs"])) if max_overs else None
        chase = {"target": target, "need": max(0, need), "balls_left": left, "batting": inns[1]["side"]}
    return {"key": f"{md.get('match_date') or (listing or {}).get('match_date')}|{team}", "team": team, "opponent": opp, "home": home,
            "status": status, "result": result, "max_overs": max_overs, "innings": inns, "chase": chase, "match_id": md.get("id"),
            "time": str(md.get("match_time") or (listing or {}).get("match_time") or "")[:5],
            "sheet": _sheet(md, home, names),
            "updated": (now or datetime.now(timezone.utc)).replace(microsecond=0).isoformat().replace("+00:00", "Z")}


def score_line(g):
    """'98/4 (25.2)' for the innings in progress (or the last one)."""
    if not g.get("innings"):
        return ""
    return _inn_score(g["innings"][-1])


def _inn_score(i):
    """'98/4 (25.2)', or '133 all out' once all ten are down."""
    return f"{i['runs']} all out" if i["wkts"] >= 10 else f"{i['runs']}/{i['wkts']} ({i['overs']})"


def events(prev, cur):
    """What happened between two score checks: [(kind, text)], kind = wickets / milestones / overs / breaks.
    Nothing for a game seen for the first time (no flood of everything that happened before the first check)."""
    if not prev:
        return []
    out = []
    late = cur.get("status") == "result" and not prev.get("innings")   # scored on paper, typed in afterwards: just the result
    for n, ci in enumerate([] if late else cur.get("innings") or []):
        pi = (prev.get("innings") or [])[n] if n < len(prev.get("innings") or []) else {"card": [], "bowling": [], "overs": "0", "runs": 0}
        before = {b["n"]: b for b in pi.get("card") or []}
        for b in ci.get("card") or []:
            p = before.get(b["n"], {"r": 0, "out": False})
            if b["out"] and not p.get("out"):
                who = "Hessle" if ci["us"] else ci["side"]
                out.append(("wickets", f"Wicket: {b['n']} {b['how']} {b['r']}" + (f" ({b['b']})" if b.get("b") is not None else "")
                            + f". {who} " + (f"{ci['runs']} all out" if ci["wkts"] >= 10 else f"{ci['runs']}/{ci['wkts']}")))
            for mark in (50, 100, 150):
                if p.get("r", 0) < mark <= b["r"]:
                    out.append(("milestones", f"{mark} for {b['n']}" + (f" off {b['b']} balls" if b.get("b") else "")
                                + (" \U0001f44f" if ci["us"] else "")))
        bow_before = {b["n"]: b for b in pi.get("bowling") or []}
        for b in ci.get("bowling") or []:
            if bow_before.get(b["n"], {"w": 0})["w"] < 5 <= b["w"]:
                out.append(("milestones", f"Five wickets for {b['n']} ({b['w']}/{b['r']})" + (" \U0001f44f" if not ci["us"] else "")))
        if cur.get("status") == "live" and n == len(cur["innings"]) - 1:
            if _balls(ci["overs"]) // 60 > _balls(pi.get("overs", "0")) // 60:
                out.append(("overs", f"After {ci['overs']} overs: {ci['side']} {ci['runs']}/{ci['wkts']}"))
    if cur.get("status") == "innings break" and prev.get("status") != "innings break" and cur.get("innings"):
        i = cur["innings"][0]
        out.append(("breaks", f"Innings break: {'Hessle' if not i['us'] else cur['opponent']} need {i['runs'] + 1} to win"))
    ch, pch = cur.get("chase"), prev.get("chase")
    tight = lambda c: c and c.get("balls_left") is not None and c["need"] > 0 and (c["balls_left"] <= 30 or c["need"] <= 15)
    if tight(ch) and not tight(pch):
        out.append(("breaks", f"Tight finish: {ch['batting']} need {ch['need']} from {ch['balls_left']} balls"))
    if cur.get("status") == "result" and prev.get("status") != "result":
        scores = ", ".join(f"{i['side']} " + (str(i["runs"]) if i["wkts"] >= 10 else f"{i['runs']}/{i['wkts']} ({i['overs']})")
                           for i in cur.get("innings") or [])
        out.append(("breaks", result_words(cur) + (f". {scores}" if scores else "")))
    return out


def result_words(g):
    """Play-Cricket's "Hessle CC - 1st XI - Won" as "Hessle won"; anything else (abandoned, "won by 5 wickets") as it is."""
    res = g.get("result") or "Match over"
    m = re.fullmatch(r"(.+?) - .+ - (Won|Conceded)", res)
    who = "Hessle" if m and "hessle" in m[1].lower() else m and m[1]
    return f"{who} {m[2].lower()}" if m else res


def notify(game, evs):
    """One notification per game per check, with only the moments each person chose; the title is the live score."""
    if not evs:
        return True, "nothing new"
    sys.path.insert(0, HERE)
    from notify import push_all
    title = f"{game['team']} XI v {game['opponent']} \u00b7 " + (score_line(game) if game.get("status") != "result" else "Result")
    def build(p):
        if game["team"] not in p["xis"]:
            return None
        lines = [t for k, t in evs if p.get(k)]
        return (title, "\n".join(lines)) if lines else None
    site = (os.environ.get("SITE_URL") or "./").strip()
    msg = push_all(title, "", site.rstrip("/") + "/?page=watch" if site.startswith("http") else "./?page=watch", tag=f"hessle-live-{game['team']}-{game['key'].split('|')[0].replace('/', '')}", build=build)
    return delivered(msg), msg


from supabase_key import key_headers  # noqa: E402
from notify import delivered  # noqa: E402,F401  (did that send reach anyone?)


def alert_baseline(row):
    """What alerts compare against: the state we last alerted on, else the saved score (a faster writer may keep `data` fresh)."""
    return row.get("alerted") or row.get("data")


def _rest(path, key):
    req = urllib.request.Request(path)
    for h, v in key_headers(key).items():
        req.add_header(h, v)
    return req


_PREV_WCH = {}   # each game's WinCast history as last saved (previous() fills it)
_PREV_DATA = {}  # each game's row as last saved, for the score history and fall of wickets (previous() fills it)


def add_history(r, old=None):
    """The live page's 'last 5 overs' and 'fall of wickets', built up check by check (Play-Cricket gives scorecards, not balls).
    sh = [[balls bowled in the game, innings index, runs, wickets]] at each check that changed something;
    fow = [{i: innings index, w: wicket number, r: score when we saw it, r0: score at the check before (None if unknown),
            o: overs then, n: the batter out}]. r0..r is the window the wicket fell in."""
    old = old or {}
    sh, fow = list(old.get("sh") or []), [dict(f) for f in old.get("fow") or []]
    inns = r.get("innings") or []
    if inns:
        k = len(inns) - 1
        cur = inns[k]
        at = sum(_balls(i.get("overs")) for i in inns)
        runs, wk = cur.get("runs") or 0, cur.get("wkts") or 0
        sh = [h for h in sh if h[0] <= at]
        before = [h for h in sh if h[1] == k]
        if sh and sh[-1][1:] == [k, runs, wk]:
            sh[-1] = [at, k, runs, wk]              # nothing scored or lost since: the same point, further on
        else:
            sh = [h for h in sh if h[0] < at] + [[at, k, runs, wk]]
        fow = [f for f in fow if f["i"] != k or f["w"] <= wk]   # a wicket the scorer took back
        have = [f for f in fow if f["i"] == k]
        if wk > len(have):
            named = {f["n"] for f in have}
            retired = lambda b: str(b.get("ho") or b.get("how") or "").lower().startswith("retired")
            old_inns = old.get("innings") or []
            was = {b.get("n"): b.get("out") for b in (old_inns[k].get("card") or [])} if len(old_inns) > k else {}   # out at the last check
            outs = [b.get("n") for b in cur.get("card") or []
                    if b.get("out") and not retired(b) and b.get("n") not in named and not was.get(b.get("n"))]
            r0 = before[-1][2] if before else None
            for j in range(len(have), wk):
                last = j == wk - 1
                # only the newest wicket of a check has a known score (the one seen now); earlier ones fell somewhere before it
                fow.append({"i": k, "w": j + 1, "r": runs if last else None, "r0": r0 if last else None,
                            "o": str(cur.get("overs") or "") if last else "", "n": outs.pop(0) if outs else ""})
    r["sh"], r["fow"] = sh[-80:], fow
    return r


def add_wincast(r, m, old_wch=None):
    """WinCast on Hessle's live card: wc = {us, them} chances %, wch = [[balls bowled in the game, our %]] across checks."""
    r["wc"] = None
    if old_wch:
        r["wch"], r["wcn"] = old_wch, (m or {}).get("n")
    inns = r.get("innings") or []
    if not m or r.get("status") not in ("live", "innings break") or not inns:
        return r
    import wincast
    p = wincast.chance(m, r.get("max_overs"), [{"r": i["runs"], "w": i["wkts"], "o": i["overs"]} for i in inns],
                       first_done=r.get("status") == "innings break")
    if p is None:
        return r
    us = int(round((p if inns[0]["us"] else 1 - p) * 100))
    r["wc"] = {"us": us, "them": 100 - us}
    look = wincast.outlook(m, r.get("max_overs"), [{"r": i["runs"], "w": i["wkts"], "o": i["overs"]} for i in inns],
                           first_done=r.get("status") == "innings break")
    if look:
        r["wc"].update(look)
    at = sum(_balls(i["overs"]) for i in inns)
    hist = list(old_wch or [])
    if not hist or hist[-1][1] != us or hist[-1][0] != at:
        hist = [h for h in hist if h[0] < at] + [[at, us]]
    from league_live import _thin
    r["wch"], r["wcn"], r["wcf"] = _thin(hist, 240), m["n"], m.get("from")
    return r


def previous(keys):
    """The state each game was last alerted on (to see what's changed since); falls back to the saved score.
    None when it couldn't be read, which isn't the same as a game nobody has seen yet ({}): alerts then wait for the next check."""
    url, key = (os.environ.get("SUPABASE_URL") or "").rstrip("/"), os.environ.get("SUPABASE_SERVICE_KEY") or ""
    if not url or not key or not keys:
        return {}
    import time
    flt = "in.(" + ",".join('"' + k.replace('"', "") + '"' for k in keys) + ")"
    cols = "game_key,data,alerted"
    for turn in range(3):
        q = urllib.parse.urlencode({"select": cols, "game_key": flt})
        try:
            with urllib.request.urlopen(_rest(url + "/rest/v1/live_scores?" + q, key), timeout=20) as r:
                got = json.loads(r.read() or b"[]")
                _PREV_WCH.update({x["game_key"]: (x.get("data") or {}).get("wch") for x in got})
                _PREV_DATA.update({x["game_key"]: (x.get("data") or {}) for x in got})
                return {x["game_key"]: alert_baseline(x) for x in got}
        except Exception as e:
            if getattr(e, "code", None) == 400 and cols != "game_key,data":    # before alerts/live_alert_snapshot.sql is run
                cols = "game_key,data"
            else:
                time.sleep(1)
    return None


def went_blank(old, r):
    """Play-Cricket sometimes answers with a game's innings missing for a moment. Taking that as the score would wipe the live
    page, and send every wicket again when the innings came back."""
    return len((old or {}).get("innings") or []) > len(r.get("innings") or [])


def save_alerted(rows):
    """Remember what we've alerted on, one game at a time (only the games to advance). At most one failure line per run,
    which is what you'll see until alerts/live_alert_snapshot.sql has been run.
    False when it failed for a passing reason, so nothing should be sent yet. (No such column at all is True: the
    next check then compares with the saved score, so nothing repeats.)"""
    url, key = (os.environ.get("SUPABASE_URL") or "").rstrip("/"), os.environ.get("SUPABASE_SERVICE_KEY") or ""
    if not url or not key:
        return True
    failed, ok = None, True
    for r in rows:
        q = urllib.parse.urlencode({"game_key": "eq." + r["key"]})
        req = _rest(url + "/rest/v1/live_scores?" + q, key)
        req.data, req.method = json.dumps({"alerted": r}).encode(), "PATCH"
        req.add_header("Content-Type", "application/json"); req.add_header("Prefer", "return=minimal")
        try:
            with urllib.request.urlopen(req, timeout=20):
                pass
        except Exception as e:
            failed = failed or e
            ok = ok and getattr(e, "code", None) == 400
    if failed:
        print(f"  couldn't save alert snapshot ({failed}). Has alerts/live_alert_snapshot.sql been run?")
    return ok


def restore_alerted(key, value):
    """Put a game's alert snapshot back as it was (its send genuinely failed), so the next check tries again."""
    url, k = (os.environ.get("SUPABASE_URL") or "").rstrip("/"), os.environ.get("SUPABASE_SERVICE_KEY") or ""
    if not url or not k:
        return
    req = _rest(url + "/rest/v1/live_scores?" + urllib.parse.urlencode({"game_key": "eq." + key}), k)
    req.data, req.method = json.dumps({"alerted": value}).encode(), "PATCH"
    req.add_header("Content-Type", "application/json"); req.add_header("Prefer", "return=minimal")
    try:
        with urllib.request.urlopen(req, timeout=20):
            pass
    except Exception as e:
        print(f"  couldn't put the alert snapshot back ({e}): that update won't be retried.")


def save(rows):
    url, key = (os.environ.get("SUPABASE_URL") or "").rstrip("/"), os.environ.get("SUPABASE_SERVICE_KEY") or ""
    if not url or not key:
        return "Supabase not set up - not saved."
    from run import no_markup    # names typed by any club's scorer: no markup reaches the site (see run.no_markup)
    body = [{"game_key": r["key"], "data": no_markup(r), "updated_at": r["updated"]} for r in rows]
    req = urllib.request.Request(url + "/rest/v1/live_scores?on_conflict=game_key", data=json.dumps(body).encode(), method="POST")
    for h, v in (*key_headers(key).items(), ("Content-Type", "application/json"),
                 ("Prefer", "resolution=merge-duplicates,return=minimal")):
        req.add_header(h, v)
    try:
        with urllib.request.urlopen(req, timeout=20):
            return f"saved {len(rows)} game(s)."
    except Exception as e:
        return f"couldn't save ({e}). Has alerts/live_scores_setup.sql been run?"


def _names(cfg):
    """The site's Names, built by run.site_names from docs/data.json, aliases.json and a copy of state.json players."""
    from run import load_json, load_site_data, site_names
    root = os.path.dirname(HERE)
    rev = {v: k for k, v in load_json(os.path.join(HERE, "key_map.json")).items()}
    data = load_site_data(os.path.join(root, cfg["data_path"]), rev) or {}
    aliases = load_json(os.path.join(HERE, "aliases.json"), {"opponents": {}, "players": {}})
    state = load_json(os.path.join(HERE, "state.json"), {}) or {}
    return site_names(data, aliases, dict(state.get("players") or {}))


def todays_games(client, site_id, day, cfg):
    """Today's rows of Play-Cricket's fixture list, Hessle's three XIs only."""
    from run import hessle_xi
    return [m for m in client.matches(site_id, day.year) if (m.get("match_date") or "") == day.strftime("%d/%m/%Y") and hessle_xi(m, cfg)]


def names_or_none(cfg):
    try:
        return _names(cfg)
    except Exception as e:   # the site's names are a nice-to-have: without them rows still save, with Play-Cricket names only
        print(f"Live scores: warning, couldn't build site names ({e}); carrying on without them.")
        return None


def check(client, cfg, day, games, names=None, dry=False):
    """One look at today's games: read each scorecard, save the scores, send what's new. (rows, exit code)."""
    from pc_api import PlayCricketError
    from run import no_markup
    rows = []
    for m in games:
        try:
            md = client.match_detail(m["id"])
        except PlayCricketError as e:
            print(f"Live scores: game {m.get('id')}: {e}"); continue
        r = summarise(md or {}, m, cfg, names=names) if md else None
        if r:
            rows.append(no_markup(r))   # here, so alerts and the saved alert snapshot are clean too, not just the scores
    if not rows:
        print(f"Live scores: no Hessle games on {day}."); return rows, 0
    for r in rows:
        line = " / ".join(f"{i['side']} {i['runs']}/{i['wkts']} ({i['overs']})" for i in r["innings"]) or "not started"
        print(f"  {r['team']} XI v {r['opponent']}: {r['status']} - {line}")
    if dry:
        print("Live scores: dry run, nothing saved."); return rows, 0
    before = previous([r["key"] for r in rows])
    unread = before is None
    before = before or {}
    blank = [r for r in rows if went_blank(before.get(r["key"]) or _PREV_DATA.get(r["key"]), r)]
    for r in blank:
        print(f"  {r['team']} XI: Play-Cricket's reply has lost an innings, so the last score stays up until it's back.")
        r["status"] = (before.get(r["key"]) or _PREV_DATA.get(r["key"])).get("status") or r["status"]    # the job goes by this for how soon to look again
    rows = [r for r in rows if r not in blank]
    if not rows:
        return blank, 0
    try:   # WinCast (each side's chance of winning) on our live cards: a nice-to-have, never stops the scores
        import wincast
        league_dir = os.path.join(os.path.dirname(HERE), "docs", "league")
        models = {t: wincast.model(league_dir, t) for t in {r["team"] for r in rows}}
        for r in rows:
            add_wincast(r, models.get(r["team"]), _PREV_WCH.get(r["key"]))
    except Exception as e:
        print(f"Live scores: WinCast not added ({e})")
    for r in rows:   # 'last 5 overs' and 'fall of wickets': a nice-to-have, never stops the scores
        try:
            add_history(r, _PREV_DATA.get(r["key"]))
        except Exception as e:
            print(f"Live scores: score history not added for {r.get('team')} XI ({e})")
    saved = save(rows)
    print("Live scores: " + saved)
    if not saved.startswith("couldn't"):    # what's saved now, in case the next check can't read it back
        _PREV_DATA.update({r["key"]: r for r in rows})
        _PREV_WCH.update({r["key"]: r.get("wch") for r in rows})
    if unread:
        print("Live scores: couldn't read what was last sent, so any alerts wait for the next check.")
        return rows + blank, 1 if saved.startswith("couldn't") else 0
    advance = []
    try:   # all of today's games share one sending allowance, so this job always finishes inside its 8 minutes
        import notify as _push
        _push.SEND_BUDGET_S = 240 // max(1, len(rows))
    except Exception:
        pass
    for r in rows:
        evs = events(before.get(r["key"]), r)
        if not evs:
            advance.append(r)
            continue
        print(f"  {r['team']} XI updates: " + " | ".join(t for _, t in evs))
        # claim it first: if this job is cut off while sending, the next check doesn't send it all again to
        # everyone already reached (some may miss one alert; nobody gets it twice)
        if save_alerted([r]) is False:
            print(f"  {r['team']} XI: alert held for the next check.")
            continue
        ok, msg = notify(r, evs)
        print("  Live alert: " + msg)
        if not ok:
            restore_alerted(r["key"], before.get(r["key"]))
            print(f"  {r['team']} XI: alert not delivered, will retry at the next check.")
    save_alerted(advance)
    return rows + blank, 1 if saved.startswith("couldn't") else 0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--date"); ap.add_argument("--fixtures"); ap.add_argument("--dry", action="store_true")
    a = ap.parse_args()
    from run import load_json
    from pc_api import PlayCricketClient, FixtureClient, PlayCricketError
    import bank_holidays
    cfg = load_json(os.path.join(HERE, "config.json"))
    site_id = os.environ.get("PLAY_CRICKET_SITE_ID") or cfg.get("site_id")
    day = datetime.strptime(a.date, "%Y-%m-%d").date() if a.date else bank_holidays.uk_today()
    try:
        client = FixtureClient(a.fixtures) if a.fixtures else PlayCricketClient(os.environ.get("PLAY_CRICKET_API_TOKEN"), 1.0)
        games = todays_games(client, site_id, day, cfg)
    except PlayCricketError as e:
        print(f"Live scores: couldn't reach Play-Cricket ({e})."); return 1   # shows as a failed step; the other live steps carry on
    if a.dry:
        check(client, cfg, day, games, names_or_none(cfg), dry=True); return
    return check(client, cfg, day, games, names_or_none(cfg))[1]


if __name__ == "__main__":
    sys.exit(main())

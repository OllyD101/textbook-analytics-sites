"""Hessle CC dashboard updater.

    python pipeline/run.py                      # mode from PIPELINE_MODE (default dry_run)
    python pipeline/run.py --mode publish
    python pipeline/run.py --fixtures tests/fixtures   # offline test with saved responses

dry_run : fetch and convert this season's matches, compare them with the data
          already on the site, write a report. Changes nothing.
publish : add new / amended matches to docs/data.json, refresh docs/league.json,
          apply manual MoTM / PotM entries. Refuses to write if any blocking
          check fails (the GitHub job then fails and emails you).
"""
import argparse
import copy
import csv
import json
import re
import os
import sys
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
from pc_api import FixtureClient, PlayCricketClient, PlayCricketError  # noqa: E402
from transform import Names, convert, overs_to_balls, valid_overs, r2, norm_name, DETAIL_SETS, partnership_problems  # noqa: E402
from awards import NOT_PLAYERS, award_match_of_the_match, award_player_of_the_month, recheck_potm_for_teams, drop_placeholder_awards, award_by_ratings  # noqa: E402

def pc_players(state, aliases):
    """{Play-Cricket player id: site name} for the live page, names following aliases.json; placeholders left out."""
    alias = {k.strip().lower(): v for k, v in aliases.get("players", {}).items()}
    out = {}
    for pid, name in (state.get("players") or {}).items():
        name = alias.get(name.strip().lower(), name)
        if name and name not in NOT_PLAYERS:
            out[str(pid)] = name
    return out


def write_if_changed(path, obj):
    """write_json, but leave the file alone when the content is the same (keeps data commits quiet)."""
    try:
        if load_json(path) == obj:
            return False
    except (OSError, ValueError):
        pass
    write_json(path, obj)
    return True


# appearances: who played in a game with no individual scores (old team sheets) or an abandoned game.
# abandoned: abandoned games, listed as fixtures and never as results (records and win percentages read "matches" only).
DATASETS = ("matches", "batting", "bowling", "fielding", "keeping", "appearances", "abandoned") + DETAIL_SETS
# Bumped when the automation starts keeping more of each scorecard: every match is fetched once more to fill it in
DETAIL_VERSION = 2


# ---------------------------------------------------------------- data file
def load_json(path, default=None):
    if not os.path.exists(path):
        return default
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def write_meta(path, data):
    """docs/data-meta.json: when the data last changed, for the dashboard's "Updated" stamp."""
    now = os.environ.get("PIPELINE_NOW") or datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")   # PIPELINE_NOW: tests only
    write_json(path, {"updated": now, "latest_match": max((m["Date"] for m in data["matches"]), default=None)}, compact=False)


def detail_path(data_path):
    """docs/data-detail.json: the full-scorecard detail, kept apart so the dashboard's first load is smaller."""
    return os.path.join(os.path.dirname(data_path), "data-detail.json")


def load_site_data(data_path, rev):
    """data.json plus data-detail.json. A set already in data.json (older files, tests) wins over the detail file."""
    raw = load_json(data_path)
    if raw is None:
        return None
    dp = detail_path(data_path)
    if os.path.exists(dp):
        for k, v in load_json(dp).items():
            raw.setdefault(k, v)
    return expand(raw, rev)


def save_site_data(data_path, data, fwd):
    """Write data.json (what the dashboard needs first) and data-detail.json (opposition, dismissals, partnerships)."""
    sh = shrink(data, fwd)
    detail = {k: sh.pop(k) for k in DETAIL_SETS if k in sh}
    write_json(data_path, sh)
    write_json(detail_path(data_path), detail)


def _margin(m):
    """'by 5 wickets' / 'by 23 runs' from the match row, or '' when it can't be worked out (draws, abandoned, gaps)."""
    res, first = m.get("Result"), m.get("Bat/Field First")
    us, them = m.get("Runs Scored"), m.get("Runs Conceded")
    wl, wt = m.get("Wickets Lost"), m.get("Wickets Taken")
    num = lambda *v: all(isinstance(x, (int, float)) for x in v)
    plural = lambda n, w: f"by {n} {w}" + ("" if n == 1 else "s")
    if res == "W" and first == "Bat" and num(us, them) and us > them:
        return plural(int(us - them), "run")
    if res == "W" and first == "Field" and num(wl) and wl < 10:
        return plural(int(10 - wl), "wicket")
    if res == "L" and first == "Field" and num(us, them) and them > us:
        return plural(int(them - us), "run")
    if res == "L" and first == "Bat" and num(wt) and wt < 10:
        return plural(int(10 - wt), "wicket")
    return ""


def write_new_results(data, report, days=7):
    """pipeline/new_results.json: one entry per newly added recent game, for the result alerts (pipeline/notify.py).
    Only games from the last week, so a backfill of old seasons doesn't send a flood of alerts."""
    today = date.fromisoformat(os.environ["PIPELINE_TODAY"]) if os.environ.get("PIPELINE_TODAY") else date.today()
    motm = {(r["Date"], r["Team"]): r.get("MOTM") for r in data.get("motm", [])}
    out = []
    for label in report.get("added", []):
        d, team = label.split(" ")[0], label.split(" ")[1]
        try:
            if (today - date.fromisoformat(d)).days > days:
                continue
        except ValueError:
            continue
        m = next((x for x in data["matches"] if x["Date"] == d and x["Team"] == team and label.endswith(" v " + x["Opponent"])), None)
        if not m:
            continue

        def sc(r, w, o):
            if not isinstance(r, (int, float)):
                return "?"
            return f"{r}{'' if w == 10 else '/' + str(w)}" + (f" ({o})" if o not in (None, "") else "")
        res = m.get("Result")
        word = {"W": "beat", "L": "lost to", "D": "drew with", "T": "tied with"}.get("T" if res == "D" and m.get("Runs Scored") == m.get("Runs Conceded") else res, "v")
        opp = m["Opponent"]
        ours = "Hessle " + sc(m.get("Runs Scored"), m.get("Wickets Lost"), m.get("Overs Batted"))
        theirs = opp + " " + sc(m.get("Runs Conceded"), m.get("Wickets Taken"), m.get("Overs Bowled"))
        out.append({
            "result": res or "",
            "team": team,
            "date": d,
            "icon": {"W": "\u2705", "L": "\u274c"}.get(res, "\u2796"),
            "headline": f"{team} XI {word} {opp}",
            "margin": _margin(m),
            "score": (theirs + " \u00b7 " + ours) if m.get("Bat/Field First") == "Field" else (ours + " \u00b7 " + theirs),
            "motm": motm.get((d, team)) or "",
        })
    write_json(os.path.join(HERE, "new_results.json"), out, compact=False)


def _hidden_rules(people):
    """(pattern, replacement, name) for each person who asked to be removed: their full name, as whole words, however the
    apostrophe is written. The replacement is kept to letters, numbers, spaces, dots and hyphens: it goes into page code."""
    out = []
    for i, p in enumerate(people or [], 1):
        name = " ".join((p.get("name") or "").split())
        if name:
            body = re.escape(name).replace(r"\ ", r"\s+").replace("'", r"(?:\\?'|\u2019|&#39;)")
            show = " ".join(re.sub(r"[^\w .-]", "", p.get("show_as") or "").split()) or f"Name withheld {i}"
            out.append((re.compile(r"(?<![\w])" + body + r"(?![\w])", re.I), show, name))
    return out


def _hidden_from_secret(text):
    """The HIDDEN_PEOPLE secret: one person a line, "Full Name = Player A" (without the "=" they become Name withheld 1, 2...)."""
    lines = [x.split("=", 1) for x in (text or "").splitlines() if x.strip()]
    return [{"name": x[0].strip(), "show_as": x[1].strip() if len(x) > 1 else ""} for x in lines]


def _load_hidden():
    try:
        with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "manual", "hidden_people.json"), encoding="utf-8") as f:
            people = json.load(f).get("people") or []
    except (OSError, ValueError):
        people = []
    return _hidden_rules(_hidden_from_secret(os.environ.get("HIDDEN_PEOPLE")) + people)


HIDDEN = _load_hidden()   # people who asked to be removed (pipeline/manual/PRIVACY.md)


def no_markup(obj):
    """A copy of obj with < and > taken out of every text, " made curly, and anyone who asked to be removed replaced. Names come
    from Play-Cricket, where any club's scorer can type them, and some older parts of the site show a name as it
    is: without these characters it can't become markup, or end the attribute it's in.
    Every file the pipeline publishes goes through here, so a hidden name is gone from all of them."""
    if isinstance(obj, str):
        s = obj.replace("<", "").replace(">", "").replace('"', "\u201d") if ("<" in obj or ">" in obj or '"' in obj) else obj
        for pat, rep, _ in HIDDEN:
            if pat.search(s):
                s = pat.sub(lambda _: rep, s)
        return s
    if isinstance(obj, dict):
        return {(no_markup(k) if isinstance(k, str) else k): no_markup(v) for k, v in obj.items()}   # some files are keyed by name
    if isinstance(obj, list):
        return [no_markup(v) for v in obj]
    return obj


def write_json(path, obj, compact=True):
    obj = no_markup(obj)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        if compact:
            json.dump(obj, f, separators=(",", ":"), ensure_ascii=False)
        else:
            json.dump(obj, f, indent=2, ensure_ascii=False)
    os.replace(tmp, path)


def expand(obj, rev):
    if isinstance(obj, dict):
        return {rev.get(k, k): expand(v, rev) for k, v in obj.items()}
    if isinstance(obj, list):
        return [expand(v, rev) for v in obj]
    return obj


def shrink(obj, fwd):
    if isinstance(obj, dict):
        return {fwd.get(k, k): shrink(v, fwd) for k, v in obj.items()}
    if isinstance(obj, list):
        return [shrink(v, fwd) for v in obj]
    return obj


def mkey(r):
    return (r["Date"], r["Team"], r["Opponent"])


# ---------------------------------------------------------------- checks
def blocking_checks(data):
    """Problems that must never be published. Mirrors the dashboard's Data Quality page. hold_bad_games() takes out the games
    this run brought in that have one; anything left over stops the publish."""
    errs = []
    keys = Counter(mkey(m) for m in data["matches"])
    errs += [f"duplicate match {k}" for k, n in keys.items() if n > 1]
    match_keys = set(keys)
    for ds in ("batting", "bowling", "fielding", "keeping"):
        orphans = {mkey(r) for r in data[ds]} - match_keys
        errs += [f"{ds} rows with no matching match: {k}" for k in sorted(orphans)]
    ab_keys = Counter((r["Date"], r["Team"]) for r in data.get("abandoned", []))
    errs += [f"abandoned game listed twice {k}" for k, n in ab_keys.items() if n > 1]
    errs += [f"game both played and abandoned {k}" for k in sorted(set(ab_keys) & {k[:2] for k in match_keys})]
    games = match_keys | {mkey(r) for r in data.get("abandoned", [])}
    orphans = {mkey(r) for r in data.get("appearances", [])} - games
    errs += [f"appearances with no matching game: {k}" for k in sorted(orphans)]
    for m in data["matches"]:
        for k in ("Overs Batted", "Overs Bowled"):
            v = m.get(k)
            if isinstance(v, (int, float)) and not valid_overs(v):
                errs.append(f"invalid overs {v} in {mkey(m)} {k}")
        if m.get("Result") not in ("W", "L", "D"):
            errs.append(f"unexpected result {m.get('Result')} in {mkey(m)}")
    return errs


def accepted_cards():
    """Games whose scorecard is right although it looks wrong, or that Play-Cricket can't put right: pipeline/manual/accepted_cards.csv."""
    try:
        with open(os.path.join(HERE, "manual", "accepted_cards.csv"), encoding="utf-8") as f:
            return {(r["Date"].strip(), r["XI"].strip()) for r in csv.DictReader(f) if r.get("Date") and r.get("XI")}
    except FileNotFoundError:
        return set()


def suspect_cards(data, before, touched):
    """{game: [why]} for the games this run added or changed whose scorecard can't be right, though every part of it can be read:
    more runs or wickets than the team's, or a card that has come back without the rows it had. (None of the 816 games up to
    2026 breaks the first three.)"""
    num = lambda v: v if isinstance(v, (int, float)) and not isinstance(v, bool) else 0
    def rows(d, ds):
        out = {}
        for r in d.get(ds, []):
            out.setdefault((r["Date"], r["Team"]), []).append(r)
        return out
    bat, bowl, had = rows(data, "batting"), rows(data, "bowling"), {ds: rows(before, ds) for ds in ("batting", "bowling")}
    out = {}
    for m in data["matches"]:
        k = (m["Date"], m["Team"])
        if k not in touched:
            continue
        why, total = [], lambda rs, c: sum(num(r.get(c)) for r in rs)
        for label, got, most in (("the batters' runs add up to", total(bat.get(k, []), "Runs"), m.get("Runs Scored")),
                                 ("the bowlers' runs add up to", total(bowl.get(k, []), "Runs"), m.get("Runs Conceded")),
                                 ("the bowlers' wickets add up to", total(bowl.get(k, []), "Wickets"), m.get("Wickets Taken"))):
            if isinstance(most, (int, float)) and got > most:
                why.append(f"{label} {got}, more than the team's {most}")
        for ds, now in (("batting", bat), ("bowling", bowl)):
            n, was = len(now.get(k, [])), len(had[ds].get(k, []))
            if n * 2 < was:
                why.append(f"the {ds} card has gone from {was} players to {n}")
        if why:
            out[k] = why
    return out


def hold_bad_games(data, before, state, state_before, report):
    """One mistyped scorecard mustn't hold up everyone else's results. Any game this run added or changed that fails the checks
    goes back to how it was on the site before (or isn't added yet), and is fetched again on every run until it's put right."""
    problems, touched = blocking_checks(data), {tuple(x.split(" ")[:2]) for x in report["added"] + report["amended"]}
    bad = {}
    for p in problems:
        g = re.search(r"'(\d{4}-\d\d-\d\d)', '([^']+)'", p)
        if g and g.groups() in touched:
            bad.setdefault(g.groups(), []).append(p)
    accepted = accepted_cards()
    for k, why in suspect_cards(data, before, touched).items():
        if k not in accepted:
            bad.setdefault(k, []).extend(why)
    for k, why in sorted(bad.items()):
        for ds in set(DATASETS) | {"motm"}:
            data[ds] = [r for r in data.get(ds, []) if (r["Date"], r["Team"]) != k] + [r for r in before.get(ds, []) if (r["Date"], r["Team"]) == k]
        label = next(x for x in report["added"] + report["amended"] if tuple(x.split(" ")[:2]) == k)
        for part in ("added", "amended"):
            report[part] = [x for x in report[part] if tuple(x.split(" ")[:2]) != k]
        for mid in [i for i, v in state["matches"].items() if tuple(v.get("key", [])[:2]) == k]:
            if mid in state_before:
                state["matches"][mid] = state_before[mid]
            else:
                del state["matches"][mid]
        say = "; ".join(re.sub(r" in \(.*?\)|: \(.*?\)| \('.*?'\)", "", p) for p in why)
        report["held"].append(f"{label}: {say}")
    return len(bad)


# ---------------------------------------------------------------- compare (dry run)
# Balls faced, fours and sixes: Play-Cricket often has none recorded for older games. A blank there (or a 0
# against a blank on the site) means "not recorded", not a difference: the site's figure stands, in the
# dry-run report and when publishing. Two different numbers are still a difference.
DETAIL = ("Balls", "4s", "6s")


def _blank(v):
    return v in ("-", None, "")


def same_detail(site_v, pc_v):
    return site_v == pc_v or _blank(pc_v) or (pc_v == 0 and _blank(site_v))


NOT_OUT = {"Not Out", "DNB", "Retired", "Retired Not Out", "Retired Hurt", "Did Not Bat", "Absent", "Absent Hurt"}
OVERS = ("Overs Batted", "Overs Bowled")


def _bat_key(rows):
    """One match's batting rows keyed by (name, n-th time that name appears). Hessle bat once per match, so the
    innings number is left out (it differs whenever the site and Play-Cricket disagree on who batted first);
    a different batting order doesn't pair a batter with the wrong person, and repeated names like 'Unsure'
    still line up."""
    seen, out = Counter(), {}
    for r in sorted(rows, key=lambda r: r.get("Pos") or 99):
        seen[r["Batter"]] += 1
        out[(r["Batter"], seen[r["Batter"]])] = r
    return out


def fix_totals(rows, report, label):
    """A Play-Cricket innings total can say fewer wickets than its own scorecard shows (opposition innings
    not fully entered). Use the scorecard's count when it's higher, and say so in the report."""
    m = rows["match"]
    taken = sum(r["Wickets"] for r in rows["bowling"] if isinstance(r.get("Wickets"), (int, float))) + \
        sum(1 for r in rows["fielding"] if r.get("Dismissal") == "Run Out")
    lost = sum(1 for r in rows["batting"] if r.get("Dismissal") not in NOT_OUT)
    for f, n in (("Wickets Taken", taken), ("Wickets Lost", lost)):
        if isinstance(m.get(f), (int, float)) and n > m[f] and n <= 10:
            report["warnings"].append(f"{label}: Play-Cricket total says {m[f]} {f.lower()}, but its scorecard shows {n} - using {n}")
            m[f] = n


def load_keep_site():
    """pipeline/manual/keep_site.csv: matches where the site's version is right and Play-Cricket's isn't."""
    path = os.path.join(HERE, "manual", "keep_site.csv")
    keep = {}
    if os.path.exists(path):
        with open(path, newline="", encoding="utf-8") as f:
            for row in csv.DictReader(f):
                d = (row.get("Date") or "").strip()
                team = {"1st XI": "1st", "2nd XI": "2nd", "3rd XI": "3rd"}.get((row.get("XI") or "").strip(), (row.get("XI") or "").strip())
                if d and team:
                    keep[(d, team)] = (row.get("Reason") or "").strip()
    return keep


def keep_site_detail(new, data):
    """Before a match is replaced, carry over balls/fours/sixes that Play-Cricket doesn't have."""
    k = mkey(new["match"])
    num = lambda v: isinstance(v, (int, float)) and not isinstance(v, bool)
    om = next((m for m in data["matches"] if (m["Date"], m["Team"]) == k[:2]), None)
    if om:
        for f in OVERS:   # no overs recorded on Play-Cricket: keep the site's
            if new["match"].get(f) in (None, 0, 0.0) and num(om.get(f)) and om[f]:
                new["match"][f] = om[f]
    old = _bat_key([r for r in data["batting"] if (r["Date"], r["Team"]) == k[:2]])
    kept = 0
    for key, r in _bat_key(new["batting"]).items():
        o = old.get(key)
        if not o or r.get("Dismissal") == "DNB" or o.get("Dismissal") == "DNB":
            continue
        changed = False
        for f in DETAIL:
            if r.get(f) != o.get(f) and same_detail(o.get(f), r.get(f)):
                r[f] = o.get(f); changed = True
        if not changed:
            continue
        kept += 1
        if all(r.get(f) == o.get(f) for f in DETAIL):
            for f in ("SR", "Boundary%", "BallsEstimated"):
                if f in o: r[f] = o[f]
        else:
            b, runs = r.get("Balls"), r.get("Runs")
            r["SR"] = "-" if not num(b) else (r2(runs / b * 100) if b and num(runs) else 0)
            r["Boundary%"] = r2((r["4s"] + r["6s"]) / b * 100) if num(b) and b and num(r.get("4s")) and num(r.get("6s")) else "0"
    return kept


FILTER_FIELDS = ("competition_type", "competition_name", "league_name", "match_type", "game_type")


def excluded_reason(m, cfg):
    """Why a Play-Cricket match (listing entry or full details) is left out, or None to include it."""
    f = cfg.get("match_filter") or {}
    ctype = (m.get("competition_type") or "").strip()
    if ctype and ctype.lower() in {t.lower() for t in f.get("exclude_competition_types", [])}:
        return f"competition type '{ctype}'"
    text = " | ".join(str(m.get(k)) for k in FILTER_FIELDS if m.get(k))
    for word in f.get("exclude_if_name_contains", []):
        if word.lower() in text.lower():
            return f"'{word}' in '{text}'"
    try:
        overs = int(float(m.get("no_of_overs") or 0))
    except (TypeError, ValueError):
        overs = 0
    if overs and overs in f.get("exclude_overs", []):
        return f"{overs}-over game"
    return None


def hessle_xi(m, cfg):
    """The Hessle XI ('1st', '2nd', '3rd') a Play-Cricket match (listing or details) is for, or None."""
    club = cfg["club_name_match"].lower()
    sides = [sd for sd in ("home", "away") if club in (m.get(f"{sd}_club_name") or "").lower()]
    return cfg["teams"].get((m.get(f"{sides[0]}_team_name") or "").strip()) if len(sides) == 1 else None


def site_names(data, aliases, state_players):
    """transform.Names for the players and opponents already on the site (shared by the pipeline and live scores)."""
    g = lambda k: data.get(k) or []
    players = {r.get("Batter") for r in g("batting")} | {r.get("Bowler") for r in g("bowling")} | \
        {r.get("Fielder") for r in g("fielding")} | {r.get("Keeper") for r in g("keeping")} | {r.get("Player") for r in g("appearances")}
    return Names({m["Opponent"] for m in g("matches")}, players, aliases, state_players)


def _preseason(t):
    """A table where no team has played: a coming season's, or a season an XI never got going in."""
    return bool((t or {}).get("rows")) and all(not r.get("P") for r in t["rows"])


def settled(last_updated, seen):
    """Play-Cricket's last_updated is a date with no time, so a scorecard put right later the same day looks unchanged.
    It's only settled once we've fetched it on a later day than that. No "seen" (saved before this was kept): settled."""
    try:
        return not seen or date.fromisoformat(seen) > datetime.strptime(last_updated or "", "%d/%m/%Y").date()
    except ValueError:
        return True


TABLE_DAYS = 10   # after an XI's latest league game, its table is fetched on every run: other games' results come in later


def due_tables(divisions, known, today):
    """{xi: (date, division)}: this run's league games, plus each XI whose latest league game was in the last TABLE_DAYS days."""
    since = (today - timedelta(days=TABLE_DAYS)).isoformat()
    return {**{xi: tuple(v) for xi, v in known.items() if v[0] >= since}, **divisions}


def upcoming_tables(client, cfg, league, report, data, today, league_dir, mem):
    """The coming season's tables, before any game is played: for this year and next, when newer than the season of
    Hessle's latest game. Hessle's divisions come from the league's division list (competitions) and each division's
    teams; once found they're kept in mem (state.json), so later runs fetch only the tables. Missing ones are looked for
    at most once a week. Tables go in history[season][xi], where the site already reads past seasons.
    Returns True when a saved table changed (so league.json is written)."""
    cur = max((m["Date"][:4] for m in data.get("matches") or []), default=today[:4])
    idx = load_json(os.path.join(league_dir, "index.json"), {"files": []})
    ids = []
    for f in idx.get("files") or []:
        lid = str((load_json(os.path.join(league_dir, f.get("file") or ""), {}) or {}).get("league_id") or "")
        if lid and lid not in ids and str(f.get("season")) == cur:
            ids.append(lid)
    xis = sorted(set(cfg["teams"].values()))
    known, checked = mem.setdefault("divisions", {}), mem.setdefault("checked", {})
    names_by = mem.setdefault("division_names", {})   # the league's own names ("Division 1 Holderness"), as the division list gives them
    changed = False
    for s in sorted({today[:4], str(int(today[:4]) + 1)}):
        if s <= cur:
            continue
        divs = known.setdefault(s, {})
        names = names_by.setdefault(s, {})
        last = checked.get(s)
        due = not last or (date.fromisoformat(today) - date.fromisoformat(last)).days >= 7
        if len(divs) < len(xis) and due and ids:
            checked[s] = today
            try:
                for lid in ids:
                    for comp in client.competitions(lid, s):
                        if len(divs) == len(xis):
                            break
                        for t in client.competition_teams(comp["id"]):
                            if cfg["club_name_match"].lower() in (t.get("club_name") or "").lower():
                                xi = cfg["teams"].get((t.get("team_name") or "").strip())
                                if xi and xi not in divs:
                                    divs[xi] = str(comp["id"])
                                    if comp.get("name"):
                                        names[xi] = str(comp["name"]).strip()
            except Exception as e:   # PlayCricketError or an answer of an unexpected shape: never stops the update
                report["warnings"].append(f"{s} league divisions: {e}")
        if divs and ids and any(xi not in names for xi in divs) and not mem.get("names_looked", {}).get(s):
            mem.setdefault("names_looked", {})[s] = today   # divisions found before their names were kept: look them up once
            try:
                for lid in ids:
                    for comp in client.competitions(lid, s):
                        for xi, div in divs.items():
                            if str(comp.get("id")) == div and comp.get("name"):
                                names[xi] = str(comp["name"]).strip()
            except Exception as e:
                report["warnings"].append(f"{s} league division names: {e}")
        if not divs:
            known.pop(s, None)
            report["league_history"].append(f"{s}: Play-Cricket has no divisions with Hessle in them yet")
            continue
        for xi, div in sorted(divs.items()):
            try:
                lt = client.league_table(div)
                parsed = parse_league(lt, xi) if lt else None
            except Exception as e:
                report["warnings"].append(f"{s} {xi} XI table: {e}"); continue
            if parsed and names.get(xi):
                parsed["division_name"] = names[xi]   # the division list's name is the league's own
            if not parsed or parsed["columns_missing"] or not any(r["isHessle"] for r in parsed["rows"]):
                report["league_history"].append(f"{s} {xi} XI: table for division {div} not usable yet")
                continue
            hist = league.setdefault("history", {}).setdefault(s, {})
            if hist.get(xi) != parsed:
                hist[xi] = parsed
                changed = True
            report["league_history"].append(f"{s} {xi} XI: next season's table ({parsed.get('division_name') or div}, {len(parsed['rows'])} teams)")
    return changed


def fill_division_names(league, league_dir, current):
    """Tables without a division name take it from the league files' index (each season's file knows its division):
    the current tables from this season's files, each past season from its own. Returns True when a name was added."""
    idx = load_json(os.path.join(league_dir, "index.json"), {"files": []})
    by = {(str(f.get("season")), f.get("xi")): (f.get("division_name") or "").strip() for f in idx.get("files") or []}
    changed = False
    for xi, t in (league.get("tables") or {}).items():
        if isinstance(t, dict) and not t.get("division_name") and by.get((str(current), xi)):
            t["division_name"] = by[(str(current), xi)]; changed = True
    for season, tabs in (league.get("history") or {}).items():
        for xi, t in (tabs or {}).items():
            if isinstance(t, dict) and not t.get("division_name") and by.get((str(season), xi)):
                t["division_name"] = by[(str(season), xi)]; changed = True
    return changed


def league_history(client, league, seasons, candidates, known_divs, report, current_year):
    """Final league tables for past seasons, fetched once each and kept in league.json under "history"
    (season -> XI -> table). The division comes from a league match's details when this run didn't already see one."""
    hist = league.setdefault("history", {})
    for (season, team) in sorted(candidates):
        if season >= current_year or (team in hist.get(season, {}) and not _preseason(hist[season][team])):
            continue                                  # the current season comes from the weekly table
        div = known_divs.get((season, team))
        for mid in candidates[(season, team)][:4]:    # otherwise look at a few of that season's matches
            if div:
                break
            try:
                md = client.match_detail(mid)
            except PlayCricketError as e:
                report["errors"].append(str(e)); md = None
            if md and md.get("competition_type") == "League" and md.get("competition_id"):
                div = md["competition_id"]
        if not div:
            report["league_history"].append(f"{season} {team} XI: no league division found")
            continue
        try:
            lt = client.league_table(div)
        except PlayCricketError as e:
            report["errors"].append(str(e)); continue
        if not lt:
            report["league_history"].append(f"{season} {team} XI: Play-Cricket has no table for division {div}")
            continue
        parsed = parse_league(lt, team)
        if parsed["columns_missing"] or not any(r["isHessle"] for r in parsed["rows"]):
            report["league_history"].append(f"{season} {team} XI: table for division {div} not usable (missing {parsed['columns_missing'] or 'Hessle'})")
            continue
        hist.setdefault(season, {})[team] = parsed
        report["league_history"].append(f"{season} {team} XI: saved ({parsed.get('division_name') or div}, {len(parsed['rows'])} teams)")


def remove_excluded(m, data, cfg, aliases, report, mode, why):
    """A match Play-Cricket shows as excluded (cup, T20, friendly) that's already on the site: remove it on publish."""
    try:
        d = datetime.strptime(m.get("match_date") or "", "%d/%m/%Y").date().isoformat()
    except ValueError:
        return False
    club = cfg["club_name_match"].lower()
    sides = [sd for sd in ("home", "away") if club in (m.get(f"{sd}_club_name") or "").lower()]
    if len(sides) != 1:
        return False
    team = cfg["teams"].get((m.get(f"{sides[0]}_team_name") or "").strip())
    other = "away" if sides[0] == "home" else "home"
    opp = norm_name(m.get(f"{other}_club_name"))
    opp = norm_name(next((v for k, v in aliases.get("opponents", {}).items() if norm_name(k) == opp), opp))
    hit = [x for x in data["matches"] if x["Date"] == d and x["Team"] == team and norm_name(x["Opponent"]) == opp]
    if not hit:
        return False
    label = f"{d} {team} XI v {hit[0]['Opponent']} ({why})"
    if mode != "publish":
        report["would_remove"].append(label)
        return True
    for ds in DATASETS + ("motm",):
        data[ds] = [r for r in data.get(ds, []) if not (r["Date"] == d and r["Team"] == team)]
    report["removed"].append(label)
    return True


def compare_match(new, data):
    """Return a list of differences between a converted match and what's on the site."""
    k = mkey(new["match"])
    old_m = [m for m in data["matches"] if (m["Date"], m["Team"]) == k[:2]]
    if not old_m:
        return None  # genuinely new
    diffs = []
    om = old_m[0]
    if om["Opponent"] != k[2]:
        diffs.append(f"opponent name: site '{om['Opponent']}' vs Play-Cricket '{k[2]}' (add an alias)")
    for f, v in new["match"].items():
        if f in ("Opponent",):
            continue
        ov = om.get(f)
        if f in OVERS and (v in (None, 0, 0.0) or f in new.get("filled", ())) and isinstance(ov, (int, float)):
            continue  # Play-Cricket has no innings length recorded (or we worked it out from the bowlers): the site's stands
        if isinstance(v, (int, float)) and isinstance(ov, (int, float)):
            if abs(v - ov) > 0.01:
                diffs.append(f"{f}: site {ov} vs PC {v}")
        elif v != ov:
            diffs.append(f"{f}: site {ov!r} vs PC {v!r}")
    okey = mkey(om)

    def rows(ds, src, opp):
        return [r for r in src if (r["Date"], r["Team"], r["Opponent"]) == (k[0], k[1], opp)]

    site_bat, pc_bat = rows("batting", data["batting"], okey[2]), new["batting"]
    order = lambda rs: [r["Batter"] for r in sorted(rs, key=lambda r: r.get("Pos") or 99) if r.get("Dismissal") != "DNB"]
    so, po = order(site_bat), order(pc_bat)
    both = [n for n in so if n in po and so.count(n) == 1 and po.count(n) == 1]   # compare the order of names both have
    s_rank, p_rank = [n for n in so if n in both], [n for n in po if n in both]
    if s_rank != p_rank:
        moved = [f"{n} {so.index(n) + 1}->{po.index(n) + 1}" for n in s_rank if so.index(n) != po.index(n)]
        diffs.append("batting order: " + ", ".join(moved[:8]) + (" ..." if len(moved) > 8 else ""))
    ob, nb = _bat_key(site_bat), _bat_key(pc_bat)
    for key in sorted(set(ob) | set(nb), key=lambda k: ((ob.get(k) or nb.get(k)).get("Pos") or 99, k[1])):
        a, b = ob.get(key), nb.get(key)
        pos = (b or a).get("Pos")
        if not a or not b:
            diffs.append(f"batting #{pos}: {'missing on site' if not a else 'missing from PC'} ({(b or a).get('Batter')})")
            continue
        for f in ("Dismissal", "Runs", "Balls", "4s", "6s"):
            if f == "Balls" and a.get("BallsEstimated"):
                continue
            av, bv = a.get(f), b.get(f)
            if av in ("-", None, "") and bv in ("-", None, ""):
                continue
            if f in DETAIL and same_detail(av, bv):
                continue
            if av != bv:
                diffs.append(f"batting #{pos} {b.get('Batter')}: {f} site {av!r} vs PC {bv!r}")
    ow = {r["Bowler"]: r for r in rows("bowling", data["bowling"], okey[2])}
    nw = {r["Bowler"]: r for r in new["bowling"]}
    for n in sorted(set(ow) | set(nw)):
        a, b = ow.get(n), nw.get(n)
        if not a or not b:
            diffs.append(f"bowling {n}: {'missing on site' if not a else 'missing from PC'}")
            continue
        for f in ("Overs", "Maidens", "Runs", "Wickets", "Wides", "No Balls"):
            if a.get(f) != b.get(f) and not (isinstance(a.get(f), (int, float)) and isinstance(b.get(f), (int, float)) and abs(a.get(f) - b.get(f)) < 0.01):
                diffs.append(f"bowling {n}: {f} site {a.get(f)!r} vs PC {b.get(f)!r}")
    site_apps = sorted(r["Player"] for r in rows("appearances", data.get("appearances", []), okey[2]))
    if site_apps != sorted(r["Player"] for r in new.get("appearances", [])):
        diffs.append("team sheet: appearances differ")
    for ds, who in (("fielding", "Fielder"), ("keeping", "Keeper")):
        oc = Counter((r[who], r["Dismissal"]) for r in rows(ds, data[ds], okey[2]))
        nc = Counter((r[who], r["Dismissal"]) for r in new[ds])
        for (p, dis) in sorted(set(oc) | set(nc), key=str):
            if oc[(p, dis)] != nc[(p, dis)]:
                diffs.append(f"{ds} {p} {dis}: site {oc[(p, dis)]} vs PC {nc[(p, dis)]}")
    return diffs


# ---------------------------------------------------------------- merge (publish)
def merge_match(new, data):
    """Replace every row for this match (by date + XI) with the converted rows."""
    k = mkey(new["match"])
    old = [m for m in data["matches"] if (m["Date"], m["Team"]) == k[:2]]
    was_off = [r for r in data.get("abandoned", []) if (r["Date"], r["Team"]) == k[:2]]   # marked abandoned first, a result since
    old_keys = {mkey(m) for m in old + was_off}
    for ds in DATASETS:
        data[ds] = [r for r in data[ds] if mkey(r) not in old_keys]
    data["matches"].append(new["match"])
    for ds in ("batting", "bowling", "fielding", "keeping", "appearances") + DETAIL_SETS:
        data.setdefault(ds, []).extend(new.get(ds, []))
    # keep MoTM pointing at the (possibly renamed) opponent
    for r in data.get("motm", []):
        if (r["Date"], r["Team"]) == k[:2]:
            r["Opponent"] = k[2]
    return "amended" if old else "added"


def merge_abandoned(new, data, dry=False):
    """An abandoned game and its team sheet. Returns "added", "amended" or None (already on the site as it is)."""
    a = new["abandoned"]
    same = lambda r: (r["Date"], r["Team"]) == (a["Date"], a["Team"])
    old_a = [r for r in data.get("abandoned", []) if same(r)]
    old_p = sorted(json.dumps(r, sort_keys=True) for r in data.get("appearances", []) if same(r))
    if old_a == [a] and old_p == sorted(json.dumps(r, sort_keys=True) for r in new["appearances"]):
        return None
    if not dry:
        data["abandoned"] = [r for r in data.get("abandoned", []) if not same(r)] + [a]
        data["appearances"] = [r for r in data.get("appearances", []) if not same(r)] + new["appearances"]
    return "amended" if old_a else "added"


def enrich_detail(new, data):
    """Add the full-scorecard detail (opposition batting/bowling, dismissals, fall of wickets, partnerships) for a match
    the site already has, without touching its Hessle rows. True if anything was added or changed."""
    k = mkey(new["match"])[:2]
    changed = False
    for ds in DETAIL_SETS:
        rows = new.get(ds, [])
        have = [r for r in data.setdefault(ds, []) if (r["Date"], r["Team"]) == k]
        if sorted(json.dumps(r, sort_keys=True) for r in have) == sorted(json.dumps(r, sort_keys=True) for r in rows):
            continue
        data[ds] = [r for r in data[ds] if (r["Date"], r["Team"]) != k] + rows
        changed = True
    return changed


def prune_partnerships(data, report):
    """Recheck the partnerships already on the site and remove any game's that can't be right (for example a fall of
    wickets that only listed some of the wickets). Runs every publish; returns how many games were cleaned."""
    num = lambda x: x if isinstance(x, (int, float)) and not isinstance(x, bool) else 0
    by = {}
    for p in data.get("partnerships", []):
        by.setdefault((p["Date"], p["Team"]), []).append(p)
    bad = set()
    for k, parts in by.items():
        m = next((x for x in data["matches"] if (x["Date"], x["Team"]) == k), None)
        if not m:
            bad.add(k); continue
        bat = [r for r in data["batting"] if (r["Date"], r["Team"]) == k and r.get("Dismissal") != "DNB"]
        runs_by = {r["Batter"]: num(r.get("Runs")) for r in bat}
        not_outs = {r["Batter"] for r in bat if r.get("Dismissal") in ("Not Out", "Retired Not Out")}
        why = partnership_problems(parts, m.get("Wickets Lost"), runs_by, not_outs, m.get("Runs Scored"))
        if why:
            bad.add(k)
            report["warnings"].append(f"{k[0]} {k[1]} XI v {m['Opponent']}: partnerships removed ({why[0]})")
    if bad:
        data["partnerships"] = [p for p in data["partnerships"] if (p["Date"], p["Team"]) not in bad]
    return len(bad)


def add_unbroken_stands(data):
    """When no wicket fell there's no fall of wickets to read, but the whole total is the opening pair's stand (200 unbroken
    v Brandesburton in 2020 was missing). Both batters have to be not out. Returns how many were added."""
    have, n = {(p["Date"], p["Team"]) for p in data.get("partnerships", [])}, 0
    for m in data["matches"]:
        k, total = (m["Date"], m["Team"]), m.get("Runs Scored")
        if k in have or m.get("Wickets Lost") != 0 or not isinstance(total, (int, float)) or total <= 0:
            continue
        bat = sorted((r for r in data["batting"] if (r["Date"], r["Team"]) == k and r.get("Dismissal") != "DNB"), key=lambda r: r.get("Pos") or 99)
        if len(bat) != 2 or any(r.get("Dismissal") != "Not Out" for r in bat):
            continue
        row = {"Date": m["Date"], "Team": m["Team"], "Opponent": m["Opponent"], "Wicket": 1, "Runs": total,
               "Batter1": bat[0]["Batter"], "Batter2": bat[1]["Batter"], "Unbroken": True}
        if not partnership_problems([row], 0, {r["Batter"]: r.get("Runs") or 0 for r in bat}, {r["Batter"] for r in bat}, total):
            data.setdefault("partnerships", []).append(row); n += 1
    return n


def fix_overs_in_the_maidens_column(data, report):
    """2nd XI v Roos, 10 July 2010: the scorer typed every bowler's overs as maidens, so the card read "307/5 in 0 overs" with
    44 maidens. Only when a whole attack has no overs and everyone has "maidens". Returns how many games were put right."""
    games, n = {}, 0
    for r in data["bowling"]:
        games.setdefault((r["Date"], r["Team"]), []).append(r)
    for k, rows in games.items():
        if len(rows) < 3 or any(r.get("Overs") for r in rows) or not all((r.get("Maidens") or 0) > 0 for r in rows):
            continue
        balls = sum(6 * r["Maidens"] for r in rows)
        for r in rows:
            o = r["Maidens"]
            r.update({"Overs": o, "Maidens": 0, "Balls": 6 * o, "Economy": round((r.get("Runs") or 0) / o, 2),
                      "Strike Rate": round(6 * o / r["Wickets"], 2) if r.get("Wickets") else 0, "Opp Overs": r.get("Opp Overs") or balls // 6})
        for m in data["matches"]:
            if (m["Date"], m["Team"]) == k and not m.get("Overs Bowled"):
                m["Overs Bowled"] = balls // 6
        report["warnings"].append(f"{k[0]} {k[1]} XI: overs had been typed in the maidens column - moved across")
        n += 1
    return n


def apply_manual(data, report):
    """MoTM and PotM aren't on Play-Cricket scorecards, so they come from two small CSVs."""
    motm_path = os.path.join(HERE, "manual", "motm.csv")
    if os.path.exists(motm_path):
        with open(motm_path, newline="", encoding="utf-8") as f:
            for row in csv.DictReader(f):
                d, team, player = (row.get("Date") or "").strip(), (row.get("Team") or "").strip(), (row.get("Player") or "").strip()
                if not d or not player:
                    continue
                team = {"1st XI": "1st", "2nd XI": "2nd"}.get(team, team)
                match = [m for m in data["matches"] if m["Date"] == d and m["Team"] == team]
                if not match:
                    report["warnings"].append(f"motm.csv: no {team} XI match on {d} (yet) for {player}")
                    continue
                data["motm"] = [r for r in data["motm"] if not (r["Date"] == d and r["Team"] == team)]
                data["motm"].append({"Date": d, "Opponent": match[0]["Opponent"], "Team": team, "MOTM": player, "Source": "Captain"})
    potm_path = os.path.join(HERE, "manual", "potm.csv")
    if os.path.exists(potm_path):
        months = defaultdict(list)
        for r in data.get("potm", []):
            months[r["player"]] += r["months"]
        with open(potm_path, newline="", encoding="utf-8") as f:
            for row in csv.DictReader(f):
                m, p = (row.get("Month") or "").strip(), (row.get("Player") or "").strip()
                if m and p and m not in months[p]:
                    for other in months:  # a manual entry replaces whoever had that month
                        if m in months[other]:
                            months[other].remove(m)
                    months[p].append(m)
        data["potm"] = sorted([{"player": p, "wins": len(ms), "months": ms} for p, ms in months.items() if ms], key=lambda r: (-len(r["months"]), r["player"]))
    sheet_only = {(r["Date"], r["Team"]) for r in data.get("appearances", [])}   # old team sheets: no scores to award on
    missing = [mkey(m) for m in data["matches"] if (m["Date"], m["Team"]) not in {(r["Date"], r["Team"]) for r in data["motm"]} | sheet_only]
    for k in missing:
        report["warnings"].append(f"no Man of the Match yet for {k[0]} {k[1]} XI v {k[2]} - add a line to pipeline/manual/motm.csv")


# ---------------------------------------------------------------- league tables
def parse_league(lt, team_label):
    heads = {k: (v or "").strip().lower() for k, v in (lt.get("headings") or {}).items()}

    def col(*names):
        for k, h in heads.items():
            if h in names:
                return k
        return None
    c = {"team": col("team"), "P": col("p", "played", "pld"), "W": col("w", "won"), "T": col("t", "tied", "tie"),
         "L": col("l", "lost"), "pts": col("pts", "points", "total"), "nrr": col("nrr", "net run rate")}
    rows = []
    for v in lt.get("values") or []:
        full = (v.get(c["team"]) or "").strip()
        club = full.split(" - ")[0].strip()
        n = lambda key: (float(v.get(c[key])) if c[key] and str(v.get(c[key])).strip() not in ("", "-") else 0)
        is_h = "hessle" in club.lower()
        row = {"pos": int(v.get("position") or len(rows) + 1),
               "team": (club + (f" {team_label} XI" if team_label != "1st" else "")) if is_h else club,
               "short": club.replace(" CC", "").strip(), "P": int(n("P")), "W": int(n("W")), "T": int(n("T")),
               "L": int(n("L")), "pts": int(n("pts")), "nrr": round(n("nrr"), 2), "isHessle": is_h, "rem": 0,
               # which of the club's teams this is ("3rd XI", "Sunday XI"): a club often has two in our divisions over the years
               "xi": full.split(" - ", 1)[1].strip() if " - " in full else ""}
        if str(v.get("team_id") or "").strip():
            row["tid"] = str(v.get("team_id")).strip()
        rows.append(row)
    missing = [k for k in ("team", "P", "W", "L", "pts") if not c[k]]
    return {"division_name": lt.get("division_name") or lt.get("name"), "columns_missing": missing, "rows": rows}


# ---------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--mode", default=os.environ.get("PIPELINE_MODE") or None)
    ap.add_argument("--fixtures", default=None, help="folder of saved API responses (offline test)")
    ap.add_argument("--seasons", default=None, help="comma-separated, default = current season")
    args = ap.parse_args()

    cfg = load_json(os.path.join(HERE, "config.json"))
    mode = (args.mode or cfg.get("mode") or "dry_run").lower()
    if mode not in ("dry_run", "publish"):
        sys.exit(f"unknown mode {mode}")
    site_id = os.environ.get("PLAY_CRICKET_SITE_ID") or cfg.get("site_id")
    seasons = []
    for part in (args.seasons or os.environ.get("PIPELINE_SEASONS") or str(date.today().year)).split(","):
        part = part.strip()
        if "-" in part:   # a range such as 2018-2026
            a, b = (int(x) for x in part.split("-", 1)); seasons += [str(y) for y in range(a, b + 1)]
        elif part:
            seasons.append(part)
    only_teams = {t.strip() for t in (os.environ.get("PIPELINE_ONLY_TEAMS") or "").split(",") if t.strip()}

    if not args.fixtures and not os.environ.get("PLAY_CRICKET_API_TOKEN"):
        sys.exit("PLAY_CRICKET_API_TOKEN is not set (GitHub: Settings > Secrets and variables > Actions > Secrets)")
    client = FixtureClient(args.fixtures) if args.fixtures else PlayCricketClient(os.environ.get("PLAY_CRICKET_API_TOKEN"), cfg.get("pause_seconds", 1.0))
    if not args.fixtures and not site_id:
        sys.exit("PLAY_CRICKET_SITE_ID is not set (GitHub: Settings > Secrets and variables > Actions > Variables)")

    data_path = os.path.join(ROOT, cfg["data_path"])
    league_path = os.path.join(ROOT, cfg["league_path"])
    state_path = os.path.join(HERE, "state.json")
    fwd = load_json(os.path.join(HERE, "key_map.json"))
    rev = {v: k for k, v in fwd.items()}
    data = load_site_data(data_path, rev)
    for ds in DATASETS:
        data.setdefault(ds, [])   # the full-scorecard sets are new: older data files don't have them yet
    state = load_json(state_path, {"last_run": None, "matches": {}, "players": {}})
    aliases = load_json(os.path.join(HERE, "aliases.json"), {"opponents": {}, "players": {}})
    aliases["players"] = {**{k: no_markup(v) for k, v in aliases.get("players", {}).items()}, **{name: show for _, show, name in HIDDEN}}   # removed people, by the name shown instead

    names = site_names(data, aliases, state.setdefault("players", {}))
    report = {"mode": mode, "added": [], "amended": [], "unchanged": [], "identical": [], "compared_ok": [], "compared_diff": {},
              "skipped": [], "held": [], "filtered": [], "removed": [], "would_remove": [], "kept": [], "league_history": [], "enriched": [], "warnings": [], "errors": [], "league": {}, "bonus": []}
    before, state_before = copy.deepcopy(data), copy.deepcopy(state["matches"])
    divisions, league_changed = {}, False
    keep_site = load_keep_site()

    site_keys = {(x["Date"], x["Team"]) for x in data["matches"] + data["abandoned"]}
    hist_candidates, hist_divs = {}, {}
    for season in seasons:
        try:
            listing = client.matches(site_id, season)
        except PlayCricketError as e:
            report["errors"].append(str(e))
            continue
        today = date.fromisoformat(os.environ['PIPELINE_TODAY']) if os.environ.get('PIPELINE_TODAY') else date.today()  # override for tests only
        for m in listing:
            if (m.get("status") or "New") == "Deleted" or (m.get("published") or "Yes") != "Yes":
                continue
            try:
                if datetime.strptime(m["match_date"], "%d/%m/%Y").date() > today:
                    continue
            except (KeyError, ValueError):
                continue
            # only fetch scorecards for the XIs the dashboard tracks (skip juniors, Sunday XI, etc.)
            hs = [sd for sd in ("home", "away") if cfg["club_name_match"].lower() in (m.get(f"{sd}_club_name") or "").lower()]
            if hs and not any((m.get(f"{sd}_team_name") or "").strip() in cfg["teams"] for sd in hs):
                continue
            if only_teams and not {cfg["teams"].get((m.get(f"{sd}_team_name") or "").strip()) for sd in hs} & only_teams:
                continue  # this run is limited to some XIs (e.g. the 3rd XI backfill), so leave the others alone
            mid = str(m.get("id"))
            xi = hessle_xi(m, cfg)
            if xi and not excluded_reason(m, cfg) and (not only_teams or xi in only_teams):
                hist_candidates.setdefault((season, xi), []).append(mid)
            why = excluded_reason(m, cfg)
            if why:
                report["filtered"].append(f"{m.get('match_date')} {m.get('home_team_name') or ''} v {m.get('away_team_name') or ''} ({m.get('home_club_name') or ''} v {m.get('away_club_name') or ''}): {why}")
                remove_excluded(m, data, cfg, aliases, report, mode, why)
                continue
            prev = state["matches"].get(mid)
            # skip a match only if Play-Cricket hasn't changed it AND it's really on the site (if data.json was
            # replaced by an older copy, the memory says "published" but the match is gone: fetch it again)
            on_site = prev and tuple(prev.get("key", [])[:2]) in site_keys
            if (mode == "publish" and prev and prev.get("last_updated") == m.get("last_updated") and prev.get("published") and on_site
                    and prev.get("dv") == DETAIL_VERSION and settled(m.get("last_updated"), prev.get("seen"))):
                report["unchanged"].append(mid)
                continue
            try:
                md = client.match_detail(mid)
            except PlayCricketError as e:
                report["errors"].append(str(e))
                continue
            if not md:
                continue
            why = excluded_reason(md, cfg)
            if why:
                report["filtered"].append(f"{md.get('match_date')} {md.get('home_club_name') or ''} v {md.get('away_club_name') or ''}: {why}")
                remove_excluded(md, data, cfg, aliases, report, mode, why)
                continue
            try:
                rows, issues = convert(md, names, cfg["club_name_match"], cfg["teams"])
            except Exception as e:   # something in this scorecard can't be read: leave it out and carry on with the others
                report["held"].append(f"{m.get('match_date')} {(m.get('home_club_name') or '')} v {(m.get('away_club_name') or '')} (match {mid}): the scorecard couldn't be read ({type(e).__name__})")
                continue
            if rows is None:
                report["skipped"] += issues
                continue
            report["warnings"] += issues
            if rows["match"] is None:   # abandoned: a fixture with its team sheet, never a result
                k = mkey(rows["abandoned"])
                label = f"{k[0]} {k[1]} XI v {k[2]} (abandoned)"
                status = merge_abandoned(rows, data, dry=(mode == "dry_run"))
                if mode == "dry_run":
                    (report["added"].append(label + " (new - not on the site yet)") if status == "added" else
                     report["compared_ok"].append(label) if status is None else report["compared_diff"].__setitem__(label, ["team sheet changed"]))
                else:
                    report[status or "identical"].append(label)
                    state["matches"][mid] = {"key": list(k), "last_updated": m.get("last_updated"), "published": True, "dv": DETAIL_VERSION, "seen": today.isoformat()}
                continue
            k = mkey(rows["match"])
            label = f"{k[0]} {k[1]} XI v {k[2]}"
            if (k[0], k[1]) in keep_site:
                report["kept"].append(f"{label}" + (f" - {keep_site[(k[0], k[1])]}" if keep_site[(k[0], k[1])] else ""))
                continue
            fix_totals(rows, report, label)
            if md.get("competition_type") == "League" and md.get("competition_id"):
                divisions[k[1]] = (k[0], md["competition_id"])  # latest league match per XI wins
                hist_divs[(k[0][:4], k[1])] = md["competition_id"]
            if rows["points"]:
                report["bonus"].append((label, rows["points"]))
            if mode == "dry_run":
                diffs = compare_match(rows, data)
                if diffs is None:
                    report["added"].append(label + " (new - not on the site yet)")
                elif diffs:
                    report["compared_diff"][label] = diffs
                else:
                    report["compared_ok"].append(label)
            elif compare_match(rows, data) == []:
                # same as the site already has: leave the scorecard untouched, just add any detail it doesn't have yet
                if enrich_detail(rows, data):
                    report["enriched"].append(label)
                else:
                    report["identical"].append(label)
                state["matches"][mid] = {"key": list(k), "last_updated": m.get("last_updated"), "published": True, "dv": DETAIL_VERSION, "seen": today.isoformat()}
            else:
                keep_site_detail(rows, data)        # balls/fours/sixes Play-Cricket doesn't have stay as they are
                report[merge_match(rows, data)].append(label)
                state["matches"][mid] = {"key": list(k), "last_updated": m.get("last_updated"), "published": True, "dv": DETAIL_VERSION, "seen": today.isoformat()}

    # league tables for each XI's current division
    league = load_json(league_path, {"tables": {}})
    known_tables = state.setdefault("table_divisions", {})
    for team, (when, div) in sorted((due_tables(divisions, known_tables, date.fromisoformat(os.environ["PIPELINE_TODAY"]) if os.environ.get("PIPELINE_TODAY") else date.today())
                                     if mode == "publish" else divisions).items()):
        newest = max((m["Date"] for m in data["matches"] if m["Team"] == team), default=when)
        if when[:4] < newest[:4]:   # an older-season backfill: keep the current table
            report["warnings"].append(f"{team} XI league table left as it is: this run's latest {team} XI league game is from {when[:4]}, older than {newest[:4]}")
            continue
        try:
            lt = client.league_table(div)
        except PlayCricketError as e:
            report["errors"].append(str(e))
            continue
        if lt:
            parsed = parse_league(lt, team)
            report["league"][team] = parsed
            if parsed["columns_missing"]:
                report["warnings"].append(f"{team} XI league table: couldn't find columns {parsed['columns_missing']} - left unchanged")
            else:
                old = league["tables"].get(team) or {}
                if not parsed.get("division_name") and (known_tables.get(team) or [0, 0])[1] == div:
                    parsed["division_name"] = old.get("division_name")   # filled in from the league files last time
                known_tables[team] = [when, div]
                if league["tables"].get(team) == parsed and league.get("history", {}).get(when[:4], {}).get(team) == parsed:
                    continue
                league_changed = True
                league["tables"][team] = parsed
                league.setdefault("history", {}).setdefault(when[:4], {})[team] = parsed
    if mode == "publish":
        this_year = (os.environ.get("PIPELINE_TODAY") or date.today().isoformat())[:4]
        league_history(client, league, seasons, hist_candidates, hist_divs, report, this_year)
        try:   # next season's tables: optional, never stops the update
            league_changed = upcoming_tables(client, cfg, league, report, data, os.environ.get("PIPELINE_TODAY") or date.today().isoformat(),
                                             os.path.join(ROOT, "docs", "league"), state.setdefault("upcoming_league", {})) or league_changed
        except Exception as e:
            report["warnings"].append(f"Next season's league tables not checked ({e})")
        try:   # division names the tables came without (the league's own names, from the league files)
            cur_season = max((m["Date"][:4] for m in data.get("matches") or []), default=this_year)
            league_changed = fill_division_names(league, os.path.join(ROOT, "docs", "league"), cur_season) or league_changed
        except Exception as e:
            report["warnings"].append(f"League division names not filled in ({e})")

    if report["errors"] and not (report["added"] or report["amended"] or report["compared_ok"] or report["compared_diff"]):
        write_report(report, names)
        sys.exit("Play-Cricket requests failed - nothing changed")

    if mode == "publish":
        # automatic awards first (match ratings, or Match Value frozen once given), then any captain overrides
        hold_bad_games(data, before, state, state_before, report)   # before the awards, so a bad card can't win one
        acfg = cfg["awards"]
        today = date.fromisoformat(os.environ["PIPELINE_TODAY"]) if os.environ.get("PIPELINE_TODAY") else None  # tests only
        fixed = fix_overs_in_the_maidens_column(data, report)   # before the awards, which rate the bowling
        report["pruned"] = prune_partnerships(data, report)
        fixed += add_unbroken_stands(data)
        n_awards = drop_placeholder_awards(data, report)
        if acfg.get("method") == "ratings":   # every award from the match ratings, as shown on the site
            n_awards += award_by_ratings(data, acfg, report, today=today)
        else:
            n_awards += award_match_of_the_match(data, acfg, report, today=today) + award_player_of_the_month(data, acfg, report, today=today) \
                + recheck_potm_for_teams(data, acfg, report)
        apply_manual(data, report)
        problems = blocking_checks(data)
        if problems:
            report["errors"] += problems
            write_report(report, names)
            sys.exit("Blocking data problems - nothing was published. See the report.")
        if report["added"] or report["amended"] or report["removed"] or report["enriched"] or report.get("pruned") or fixed or n_awards or os.environ.get("FORCE_WRITE"):
            save_site_data(data_path, data, fwd)
            write_new_results(data, report)
            write_meta(os.path.join(os.path.dirname(data_path), "data-meta.json"), data)
        try:   # the fantasy game's player form (ratings, recent games, record v each opponent): rebuilt every publish run
            from ratings import fantasy_form
            write_json(os.path.join(os.path.dirname(data_path), "fantasy-form.json"), fantasy_form(data))
        except Exception as e:   # never stops the update
            report["warnings"].append(f"fantasy-form.json not written ({e})")
        if league_changed or any(": saved" in x for x in report["league_history"]):
            league["updated"] = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
            write_json(league_path, league, compact=False)
        state["last_run"] = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        write_json(state_path, state, compact=False)
        write_if_changed(os.path.join(os.path.dirname(data_path), "pc-players.json"), pc_players(state, aliases))
    # Fantasy cricket: players, prices and points to Supabase (never blocks the dashboard update)
    try:
        from fantasy_sync import sync as fantasy_sync
        report["fantasy"] = fantasy_sync(data, mode, today=date.fromisoformat(os.environ["PIPELINE_TODAY"]) if os.environ.get("PIPELINE_TODAY") else None,
                                         review_path=os.path.join(os.path.dirname(data_path), "fantasy-player-stats.json") if mode == "publish" else None)
        if report["fantasy"].get("status") == "warning":
            report["warnings"].append(report["fantasy"]["note"])
    except Exception as e:
        report["warnings"].append(f"Fantasy sync could not run (dashboard update not affected): {e}")
    # Fixtures file (docs/fixtures.csv): typos, and games played on a date it doesn't list
    try:
        import fixtures
        fx_games, fx_problems = fixtures.load()
        report["warnings"] += fx_problems
        off = fixtures.check_against_results(data["matches"])
        if off:
            report["warnings"].append("Played on a date not in docs/fixtures.csv (rearranged? change the date in the file): " + ", ".join(off[-10:]))
    except Exception as e:
        report["warnings"].append(f"Couldn't read docs/fixtures.csv: {e}")
    write_report(report, names)
    if mode == "dry_run" and report["compared_diff"]:
        print("Dry run finished WITH differences - see the report before switching to publish.")


def write_report(report, names):
    with open(os.path.join(HERE, "held.txt"), "w", encoding="utf-8") as f:   # the workflow opens an issue from this; empty = nothing held
        f.write("".join(x + "\n" for x in report["held"]))
    L = [f"# Dashboard update - {report['mode'].replace('_', ' ')}", ""]
    fz = report.get("fantasy")
    if fz:
        if fz.get("status") in ("sent", "dry run"):
            L += [f"Fantasy ({fz['status']}): season {fz['season']}, {fz['players']} players ({fz.get('price_changes', 0)} with a price change since the start), {fz['point_rows']} player scores across {fz['gameweeks_scored']} gameweeks"
                  + (f"; now unavailable: {', '.join(fz['made_unavailable'])}" if fz.get("made_unavailable") else "")
                  + (f"; matches outside any gameweek: {', '.join(fz['skipped_dates'])}" if fz.get("skipped_dates") else ""), ""]
            if fz.get("new_players"):
                L += ["New fantasy players added automatically (check positions.csv): " + ", ".join(fz["new_players"]), ""]
        else:
            L += [f"Fantasy: {fz.get('note', fz.get('status'))}", ""]
    if report["mode"] == "dry_run":
        L += [f"- Matches identical to the site: **{len(report['compared_ok'])}**",
              f"- Matches with differences: **{len(report['compared_diff'])}**",
              f"- New matches not on the site yet: **{len(report['added'])}**", ""]
        for label, diffs in report["compared_diff"].items():
            L += [f"### {label}"] + [f"- {d}" for d in diffs[:40]] + [""]
        if report["added"]:
            by = Counter((x[:4], x.split(" ")[1]) for x in report["added"])
            L += ["## New matches (not on the site yet)", "",
                  "By season: " + ", ".join(f"{y} {t} XI {n}" for (y, t), n in sorted(by.items())), ""] + \
                 [f"- {x.replace(' (new - not on the site yet)', '')}" for x in report["added"][:300]] + [""]
    else:
        L += [f"- Added: **{len(report['added'])}**  ", f"- Amended: **{len(report['amended'])}**  ",
              f"- Unchanged since last run: {len(report['unchanged'])}",
              f"- Fetched but identical to the site: {len(report.get('identical', []))}",
              f"- Full scorecard detail added (opposition, dismissals, partnerships): {len(report.get('enriched', []))}",
              f"- Games whose partnerships failed the checks and were removed: {report.get('pruned', 0)}", ""]
        L += [f"- added {x}" for x in report["added"]] + [f"- amended {x}" for x in report["amended"]] + [""]
    if report.get("awards"):
        L += ["## Awards", ""] + [f"- {a}" for a in report["awards"]] + [""]
    for t, lt in report["league"].items():
        L.append(f"League table ({t} XI, {lt['division_name']}): {len(lt['rows'])} teams" + (f" - missing columns {lt['columns_missing']}" if lt["columns_missing"] else ""))
    if names.new_players:
        L += ["", "## Player names not seen before", "If any of these is an existing player under a different spelling, add it to `pipeline/aliases.json`:", ""] + [f"- {p}" for p in sorted(names.new_players)]
    if names.new_opponents:
        L += ["", "## Opponent names not matched", "Add these to the `opponents` section of `pipeline/aliases.json` if they're existing opponents:", ""] + [f"- {o}" for o in sorted(names.new_opponents)]
    for title, key in (("Errors (blocking)", "errors"), ("Held back until the scorecard is put right on Play-Cricket", "held"), ("Warnings", "warnings"), ("Skipped", "skipped"),
                       ("Not included (cup games, T20s, friendlies: see match_filter in config.json)", "filtered"),
                       ("Removed from the site (cup game, T20 or friendly)", "removed"),
                       ("Kept as on the site (pipeline/manual/keep_site.csv)", "kept"),
                       ("Past league tables", "league_history"),
                       ("Would be removed from the site on publish (cup game, T20 or friendly)", "would_remove")):
        if report[key]:
            L += ["", f"## {title}", ""] + [f"- {x}" for x in report[key][:200]]
    text = "\n".join(L) + "\n"
    with open(os.path.join(HERE, "last_report.md"), "w", encoding="utf-8") as f:
        f.write(text)
    summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary:
        with open(summary, "a", encoding="utf-8") as f:
            f.write(text)
    print(text)


if __name__ == "__main__":
    main()

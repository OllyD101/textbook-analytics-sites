"""Fantasy Cricket notifications, for anyone who tapped "Remind me" on the fantasy page.

    python pipeline/fantasy_notify.py --deadline   # "Gameweek 5 locks at 12:00": sent once, in the 3 hours before a deadline
    python pipeline/fantasy_notify.py --roundup    # "You scored 64, up to 3rd": sent once, when a gameweek's weekend is over
    python pipeline/fantasy_notify.py --test       # a sample of each, sent now to fantasy subscribers (nothing is recorded)

Set up (once): run alerts/fantasy_reminders.sql in Supabase. Uses the same secrets as result alerts
(SUPABASE_URL, SUPABASE_SERVICE_KEY, VAPID_PRIVATE_KEY, SITE_URL). Never raises: problems are printed.
Each notice is recorded in fantasy_notices, so the hourly schedule never sends the same one twice.
"""
import os
import sys
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from notify import _supabase, delivered, push_all  # noqa: E402

WINDOW = timedelta(hours=3, minutes=10)   # the schedule runs hourly; this catches the run that falls 2-3 hours before
FREE_TRANSFERS = 2


def _url(path=""):
    site = (os.environ.get("SITE_URL") or "").strip().rstrip("/")
    return (site + "/fantasy.html" + path) if site else "./fantasy.html" + path


def _sent(gw, kind):
    try:
        return bool(_supabase("GET", f"fantasy_notices?select=gw&gw=eq.{gw}&kind=eq.{kind}"))
    except Exception as e:
        print(f"Couldn't check fantasy_notices ({e}). Has alerts/fantasy_reminders.sql been run? Nothing sent.")
        return True


def _record(gw, kind):
    try:
        _supabase("POST", "fantasy_notices", {"gw": gw, "kind": kind})
    except Exception as e:
        print(f"Sent, but couldn't record it in fantasy_notices ({e})")


def _gw_number(gws, gw):
    season = next((g["season"] for g in gws if g["gw"] == gw), None)
    return sum(1 for g in gws if g["season"] == season and g["gw"] <= gw)


def _games_that_weekend(gw):
    """False only when the season's fixtures are known and none falls in this gameweek."""
    import fixtures
    sat = date.fromisoformat(gw)
    return sat.year not in fixtures.seasons() or any(fixtures.saturday_of(d) == sat for d in fixtures.game_days())


def _deadline_text(deadline):
    d = datetime.fromisoformat(deadline.replace("Z", "+00:00"))
    try:
        from zoneinfo import ZoneInfo
        d = d.astimezone(ZoneInfo("Europe/London"))
    except Exception:
        pass
    return d.strftime("%H:%M")   # UK time, e.g. 12:00


def deadline_message(gw_no, when, saved):
    """(title, body) for one subscriber. saved: True / False / None (not linked to a team) / "none" (never picked one)."""
    title = f"Fantasy: Gameweek {gw_no} locks at {when}"
    if saved is True:
        body = "Your team's saved. Last chance to make transfers or change your captain."
    elif saved == "none":
        body = "You haven't picked a team yet. Pick one before then to score this weekend."
    elif saved is False:
        body = f"No changes yet this week, so last week's team plays. You've {FREE_TRANSFERS} free transfers and can still change your captain."
    else:
        body = "Last chance for transfers and your captain."
    return title, body


def _all(path):
    """Every row of an answer: Supabase hands out at most 1,000 at a time. The path has to say its order."""
    out = []
    while True:
        got = _supabase("GET", f"{path}&limit=1000&offset={len(out)}") or []
        out += got
        if len(got) < 1000:
            return out


def deadline(now=None, test=False):
    now = now or datetime.now(timezone.utc)
    gws = _supabase("GET", "fantasy_gameweeks?select=gw,season,deadline&order=gw") or []
    nxt = next((g for g in gws if datetime.fromisoformat(g["deadline"].replace("Z", "+00:00")) > now), None)
    if not nxt:
        return print("No gameweek coming up: nothing to send.")
    left = datetime.fromisoformat(nxt["deadline"].replace("Z", "+00:00")) - now
    if not test and (left > WINDOW or _sent(nxt["gw"], "deadline")):
        return print(f"Next deadline {nxt['deadline']} is {left} away" + (" (already reminded)" if left <= WINDOW else "") + ": nothing to send.")
    if not test and not _games_that_weekend(nxt["gw"]):
        return print(f"No Hessle games in the week of {nxt['gw']}: nothing to send.")
    teams = _all(f"fantasy_entries?select=user_id,gw&gw=lte.{nxt['gw']}&gw=gte.{nxt['season']}-01-01&order=gw.desc,user_id")
    saved, ever = {r["user_id"] for r in teams if r["gw"] == nxt["gw"]}, {r["user_id"] for r in teams}
    no, when = _gw_number(gws, nxt["gw"]), _deadline_text(nxt["deadline"])

    def build(p):
        if not p.get("fantasy"):
            return None
        u = p.get("fantasy_user")
        return deadline_message(no, when, (u in saved if u in ever else "none") if u else None)
    msg = push_all("", "", _url(), tag="hessle-fantasy", build=build)
    print("Deadline reminder:", msg)
    if not test and delivered(msg):   # reached nobody: the next run tries again
        _record(nxt["gw"], "deadline")


def _ord(n):
    return f"{n}{'th' if 10 <= n % 100 <= 20 else {1: 'st', 2: 'nd', 3: 'rd'}.get(n % 10, 'th')}"


def _ranks(totals):
    """{user: position} with ties sharing a place (1, 2, 2, 4)."""
    order = sorted(totals.values(), reverse=True)
    return {u: order.index(t) + 1 for u, t in totals.items()}


def roundup_messages(scores, gw, gw_no, top_player):
    """scores: [{'user_id','gw','points'}] for the season so far. Returns (build(prefs), summary title/body)."""
    upto = defaultdict(float); before = defaultdict(float); this = {}
    for r in scores:
        if r["gw"] <= gw:
            upto[r["user_id"]] += r["points"] or 0
        if r["gw"] < gw:
            before[r["user_id"]] += r["points"] or 0
        if r["gw"] == gw:
            this[r["user_id"]] = r["points"] or 0
    now_r, was_r = _ranks(upto), _ranks({u: before.get(u, 0) for u in upto})
    avg = round(sum(this.values()) / len(this)) if this else 0
    best_u = max(this, key=this.get) if this else None
    cap = f" Best captain pick: {top_player[0]} ({top_player[1]} pts, {top_player[1] * 2} as captain)." if top_player else ""
    general = (f"Fantasy: Gameweek {gw_no} is in", f"Top score {this[best_u]}, average {avg}.{cap}" if best_u else f"Points are in.{cap}")

    def build(p):
        if not p.get("fantasy"):
            return None
        u = p.get("fantasy_user")
        if not u or u not in this:
            return general
        move = (was_r.get(u, now_r[u]) - now_r[u]) if before else 0
        where = f"You're {_ord(now_r[u])}" + (f", up {move}" if move > 0 else f", down {-move}" if move < 0 else "") + "."
        return (f"Fantasy: you scored {this[u]} in Gameweek {gw_no}", f"{where} Average {avg}.{cap}")
    return build, general


def roundup(today=None, test=False):
    import fantasy
    today = today or date.today()
    gws = _supabase("GET", "fantasy_gameweeks?select=gw,season,deadline&order=gw") or []
    done = [g for g in gws if datetime.fromisoformat(g["deadline"].replace("Z", "+00:00")) <= datetime.now(timezone.utc)
            and fantasy.weekend_over(g["gw"], today)]
    for g in reversed(done):
        if _supabase("GET", f"fantasy_points?select=player&gw=eq.{g['gw']}&limit=1"):
            break
    else:
        return print("No finished gameweek with points yet: nothing to send.")
    if not test and _sent(g["gw"], "roundup"):
        return print(f"Gameweek {g['gw']} round-up already sent.")
    scores = _all(f"fantasy_gw_scores?select=user_id,gw,points&season=eq.{g['season']}&order=gw,user_id")
    top = _supabase("GET", f"fantasy_points?select=player,points&gw=eq.{g['gw']}&order=points.desc&limit=1") or []
    build, _ = roundup_messages(scores, g["gw"], _gw_number(gws, g["gw"]), (top[0]["player"], top[0]["points"]) if top else None)
    msg = push_all("", "", _url("?view=points"), tag="hessle-fantasy", build=build)
    print("Round-up:", msg)
    if not test and delivered(msg):   # reached nobody: the next run tries again
        _record(g["gw"], "roundup")


def main():
    if not all((os.environ.get(k) or "").strip() for k in ("SUPABASE_URL", "SUPABASE_SERVICE_KEY", "VAPID_PRIVATE_KEY")):
        return print("Fantasy notifications aren't set up (Supabase or VAPID secrets missing): nothing sent.")
    args = set(sys.argv[1:])
    try:
        if "--deadline" in args or "--test" in args:
            deadline(test="--test" in args)
        if "--roundup" in args or "--test" in args:
            roundup(test="--test" in args)
    except Exception as e:
        print(f"Fantasy notifications: something went wrong ({e}). Nothing else is affected.")


if __name__ == "__main__":
    main()

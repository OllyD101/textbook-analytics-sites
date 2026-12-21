"""Writes the saved league files the League tests use: python3 tests/frontend/fixtures/make_league.py tests/frontend/fixtures/league"""
import json, os, sys
OUT = sys.argv[1]
def team(c, x="1st XI"): return f"{c} – {x}"
def inn(t, bat, bowl, x=5, o="45.0"):
    r = sum(b[2] or 0 for b in bat) + x
    w = sum(1 for b in bat if b[4] and b[4] not in ("not out", "did not bat"))
    return {"t": t, "r": r, "w": w, "o": o, "x": x, "bat": bat, "bowl": bowl}
def B(n, i, r, b, how="b", bw="X Bowler"): return [n, str(i), r, b, how, bw]
def W(n, i, o, m, r, w): return [n, str(i), o, m, r, w]
def side(t, base, runs, balls, hows):
    return [B(f"P{base+k}", base + k, runs[k], balls[k], hows[k]) for k in range(len(runs))]
def bowlers(base, figs): return [W(f"P{base+k}", base + k, *figs[k]) for k in range(len(figs))]

def game(gid, d, h, a, res, ih=None, ia=None, nosc=False):
    g = {"id": gid, "d": d, "h": h, "a": a, "res": res, "lu": "x", "inn": [i for i in (ih, ia) if i]}
    if nosc: g["nosc"] = 1
    return g

T1 = {"101": team("Hessle CC"), "102": team("Cottingham CC"), "103": team("Beverley Town CC"), "104": team("Driffield Town CC"),
      "105": team("Welton CC"), "106": team("Walkington CC"), "107": team("Kirkella CC")}
# players: Hessle 1000s, Cottingham 2000s, Beverley 3000s, Driffield 4000s, Welton 5000s, Walkington 6000s, Kirkella 7000s
def card(tb, pb, runs, balls, hows, ob, figs, o="45.0", x=5):
    return inn(tb, side(tb, pb, runs, balls, hows), bowlers(ob, figs), x=x, o=o)
H = ["b", "caught", "lbw", "not out"]
g26 = [
 game(1, "2026-09-12", "101", "103", "Hessle CC - 1st XI won by 5 wickets",
      card("103", 3000, [40, 30, 20, 0], [50, 40, 30, 1], ["b", "caught", "b", "b"], 1000, [["12", 5, 34, 3], ["12", 0, 39, 1]], x=3),
      card("101", 1000, [60, 30, 4], [70, 45, None], ["caught", "not out", "not out"], 3000, [["10", 1, 50, 1], ["8", 0, 40, 0]], o="40.2", x=0)),
 game(2, "2026-09-12", "102", "106", "Cottingham CC - 1st XI - Won",
      card("102", 2000, [120, 80, 36], [100, 90, 40], ["caught", "not out", "b"], 6000, [["10", 0, 120, 1], ["9.5", 0, 100, 1]], x=5),
      card("106", 6000, [50, 50, 50], [60, 60, 60], ["b", "b", "b"], 2000, [["12", 2, 70, 2], ["12", 1, 80, 1]], x=8)),
 game(3, "2026-09-05", "105", "104", "Driffield Town CC - 1st XI won by 6 wickets",
      card("105", 5000, [100, 70], [110, 80], ["b", "caught"], 4000, [["15", 3, 80, 2]], x=6),
      card("104", 4000, [90, 87], [100, None], ["not out", "not out"], 5000, [["15", 1, 90, 0]], o="38.4", x=0)),
 game(4, "2026-09-05", "107", "101", "Match tied",
      card("107", 7000, [70, 30], [80, 30], ["b", "b"], 1000, [["10", 1, 50, 2]], x=0),
      card("101", 1000, [80, 20], [90, 25], ["b", "lbw"], 7000, [["10", 0, 50, 2]], x=0)),
 game(5, "2026-08-29", "101", "102", "Abandoned", nosc=True),
 game(6, "2026-08-22", "103", "101", "Match drawn",
      card("103", 3000, [100, 50], [120, 60], ["b", "not out"], 1000, [["20", 2, 60, 1]], x=4),
      card("101", 1000, [30, 20], [40, 30], ["b", "not out"], 3000, [["20", 4, 40, 1]], o="40.0", x=1)),
 game(7, "2026-08-15", "101", "104", "Hessle CC - 1st XI won by 20 runs",
      card("101", 1000, [90, 50, 10], [80, 60, 12], ["caught", "b", "not out"], 4000, [["12", 0, 70, 2], ["10", 1, 79, 0]], x=6),
      card("104", 4000, [60, 60, 26], [70, 70, 30], ["b", "b", "caught"], 1000, [["12", 2, 60, 2], ["11", 1, 50, 1]], x=0)),
 game(8, "2026-08-08", "106", "101", "Hessle CC - 1st XI won by 3 wickets",
      card("106", 6000, [70, 40], [80, 45], ["b", "b"], 1000, [["15", 3, 50, 2]], x=10),   # 120 total
      card("101", 1000, [60, 61], [60, 61], ["not out", "not out"], 6000, [["15", 0, 70, 0]], o="30.0", x=0)),
 game(9, "2026-08-01", "102", "107", "Kirkella CC - 1st XI - Conceded", nosc=True),
 game(10, "2026-07-25", "105", "101", "Welton CC - 1st XI won by 10 runs",
      card("105", 5000, [100, 50], [110, 50], ["b", "b"], 1000, [["20", 2, 80, 1]], x=0),
      card("101", 1000, [70, 70], [80, None], ["b", "b"], 5000, [["20", 1, 70, 2]], x=0)),
 game(11, "2026-07-18", "103", "102", "Result to follow",
      card("103", 3000, [10], [20], ["b"], 2000, [["5", 0, 10, 1]], x=0)),
]
# game 12: totals don't add up (batting 100 + extras 0, total says 150)
bad = card("106", 6000, [100], [90], ["b"], 7000, [["10", 0, 100, 1]], x=0); bad["r"] = 150
g26.append(game(12, "2026-07-11", "106", "107", "Walkington CC - 1st XI won by 1 run", bad))
f26 = {"season": "2026", "xi": "1st", "league_id": 1, "division_id": 134459, "division_name": "Premier Division", "updated": "x", "teams": T1, "games": g26}
g25 = [
 game(21, "2025-08-30", "101", "102", "Hessle CC - 1st XI won by 2 wickets",
      card("102", 2000, [50, 40], [55, 50], ["b", "b"], 1000, [["10", 1, 45, 2]], x=0),
      card("101", 1000, [45, 50], [50, 60], ["not out", "b"], 2000, [["10", 0, 95, 1]], x=0)),
 game(22, "2025-08-23", "103", "105", "Beverley Town CC - 1st XI won by 4 runs",
      card("103", 3000, [80], [90], ["b"], 5000, [["10", 0, 80, 1]], x=0),
      card("105", 5000, [76], [100], ["b"], 3000, [["10", 0, 76, 1]], x=0)),
]
f25 = dict(f26, season="2025", division_name="Division One", division_id=1, games=g25)
T2 = {"206": team("Kirkella CC", "Sunday XI"), "205": team("Humbleton CC"), "201": team("Hessle CC", "2nd XI"), "202": team("Hull Strikers CC", "2nd XI"), "203": team("Hull Strikers CC", "3rd XI"), "204": team("Kirkella CC", "2nd XI")}
g2 = [
 game(31, "2026-09-12", "202", "203", "Hull Strikers CC - 3rd XI won by 2 runs",
      card("202", 8000, [100], [100], ["b"], 9000, [["10", 0, 100, 1]], x=0),
      card("203", 9000, [98], [100], ["b"], 8000, [["10", 0, 98, 1]], x=0)),
 game(32, "2026-09-05", "201", "204", "Hessle CC - 2nd XI won by 30 runs"),
 game(33, "2026-08-29", "205", "201", "Humbleton CC - 1st XI won by 4 wickets"),   # a club's 1st XI in Hessle's 2nd XI division
 game(34, "2026-08-22", "206", "204", "Kirkella CC - Sunday XI - Won",   # two Kirkella sides; the winner is named in full
      card("204", 9500, [149], [150], ["b"], 9600, [["10", 0, 149, 1]], x=0),
      card("206", 9600, [150], [140], ["not out"], 9500, [["10", 0, 150, 0]], o="38.1", x=0)),
 game(35, "2026-08-15", "202", "201", "Hull Strikers CC - 2nd XI - Won",   # scores don't support a margin (a reduced-overs result)
      card("202", 8000, [100], [100], ["b"], 9700, [["10", 0, 100, 1]], x=0),
      card("201", 9700, [120], [100], ["b"], 8000, [["10", 0, 120, 1]], x=0)),
]
f2 = dict(f26, xi="2nd", division_id=134467, division_name="Division Two", teams=T2, games=g2)
files = {"2026-1st.json": f26, "2025-1st.json": f25, "2026-2nd.json": f2}
for n, f in files.items():
    json.dump(f, open(os.path.join(OUT, n), "w"), ensure_ascii=False, indent=0)
idx = {"updated": "x", "files": [{"season": f["season"], "xi": f["xi"], "file": n, "division_id": f["division_id"], "division_name": f["division_name"], "games": len(f["games"])} for n, f in files.items()]}
idx["files"].sort(key=lambda x: (-int(x["season"]), x["xi"]))
json.dump(idx, open(os.path.join(OUT, "index.json"), "w"), indent=0)

"""Result alerts: after a publish, send the new results to everyone following the club's ntfy topic.

Set up (once):
  GitHub > Settings > Secrets and variables > Actions > Variables: add NTFY_TOPIC (e.g. hessle-cc-results)
  and SITE_URL (the dashboard's address). Followers install the free ntfy app (or open ntfy.sh/<topic>
  in a browser) and subscribe to the same topic; the dashboard's "Result alerts" button links there.
Nothing is sent when NTFY_TOPIC isn't set or there are no new games.
"""
import json
import os
import sys
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))


def main():
    topic = (os.environ.get("NTFY_TOPIC") or "").strip()
    path = os.path.join(HERE, "new_results.json")
    if not topic or not os.path.exists(path):
        print("Result alerts: no topic set or nothing new - nothing sent.")
        return
    with open(path, encoding="utf-8") as f:
        lines = json.load(f)
    if not lines:
        print("Result alerts: no new games - nothing sent.")
        return
    title = "Hessle CC result" + ("s" if len(lines) > 1 else "")
    req = urllib.request.Request("https://ntfy.sh/" + topic, data="\n".join(lines).encode("utf-8"), method="POST")
    req.add_header("Title", title)
    req.add_header("Tags", "cricket_game")
    site = (os.environ.get("SITE_URL") or "").strip()
    if site:
        req.add_header("Click", site)
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            print(f"Result alerts: sent {len(lines)} result(s) to ntfy topic '{topic}' (HTTP {r.status}).")
    except Exception as e:   # an alert failing must never fail the update
        print(f"Result alerts: couldn't send ({e}).", file=sys.stderr)


if __name__ == "__main__":
    main()

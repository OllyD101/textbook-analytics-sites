"""Takes people off the site who asked to be removed (pipeline/manual/PRIVACY.md).

Who they are comes from the GitHub secret HIDDEN_PEOPLE, one a line: "Full Name = Player A". Never a file here: this
project is public. Every file the site publishes is rewritten, the page sources with it, and the pipeline's own lists,
so the next update agrees. Their photo goes too. Then everything is read again: if a name is left, this fails.
It never prints a name, because these logs are public.

    python pipeline/hide_people.py            # do it
    python pipeline/hide_people.py --check    # only say whether anyone is still there
"""
import hashlib
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from run import HIDDEN  # noqa: E402

TEXT = (".json", ".html", ".js", ".css", ".csv", ".ics", ".md", ".sql", ".webmanifest", ".xml", ".txt", ".svg")
WHERE = ("docs", os.path.join("frontend", "src"), "pipeline", "fantasy")


def files(root):
    for top in WHERE:
        for d, dirs, names in os.walk(os.path.join(root, top)):
            dirs[:] = [x for x in dirs if x not in ("vendor", "__pycache__", "node_modules")]
            for n in sorted(names):
                if n.endswith(TEXT) and n != "hidden_people.json":
                    yield os.path.join(d, n)


def _read(path):
    with open(path, encoding="utf-8", newline="") as f:
        return f.read()


def _write(path, text):
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8", newline="") as f:
        f.write(text)
    os.replace(tmp, path)


def remove_photos(root, rules):
    """The picture and its line in the list: replacing only the name would leave the photo up under the new one."""
    index, gone = os.path.join(root, "docs", "players", "index.json"), 0
    if not os.path.exists(index):
        return 0
    data = json.loads(_read(index))
    for name in [n for n in data.get("players", {}) if any(r[0].fullmatch(n) for r in rules)]:
        photo = os.path.join(root, "docs", "players", os.path.basename(data["players"].pop(name)))
        if os.path.exists(photo):
            os.remove(photo)
        gone += 1
    if gone:
        _write(index, json.dumps(data, indent=0, ensure_ascii=False) + "\n")
    return gone


def restamp(root):
    """docs/app.js changed, so it gets a new version, as frontend/build.mjs would give it: phones keep a version for good."""
    app, page = (os.path.join(root, "docs", f) for f in ("app.js", "index.html"))
    if not os.path.exists(app):
        return
    text = _read(app)
    old, body = re.match(r'if\(MORE\.v!=="(\w+)"', text), text.split("\n", 1)[1][:-1]
    new = hashlib.sha256(body.encode("utf-8")).hexdigest()[:10]
    if old and old[1] != new:
        _write(app, text.replace(old[1], new, 1))
        _write(page, _read(page).replace(old[1], new))


def sweep(root, rules):
    """[(files changed, photos removed) for each person]"""
    out = []
    for rule in rules:
        photos, changed = remove_photos(root, [rule]), 0
        for path in files(root):
            text = _read(path)
            new = rule[0].sub(lambda _: rule[1], text)
            if new != text:
                _write(path, new)
                changed += 1
        out.append((changed, photos))
    restamp(root)
    return out


def left(root, rules):
    """[(person's number, file)] for every published file that still has the name, in its text or its own file name."""
    found = []
    for i, (pat, _, name) in enumerate(rules, 1):
        slug = re.compile(r"(?<![a-z])" + re.sub(r"[^a-z]+", "-", name.lower()).strip("-") + r"(?![a-z])")
        for path in files(root):
            if pat.search(_read(path)):
                found.append((i, os.path.relpath(path, root)))
        for n in os.listdir(os.path.join(root, "docs", "players")) if os.path.isdir(os.path.join(root, "docs", "players")) else []:
            if slug.search(n.lower()):
                found.append((i, "a photo"))
    return found


def never_seen(root, rules):
    """[person's number] for anyone who isn't on the site under their name or the label shown instead: nearly always a slip in
    the spelling, which would otherwise look the same as a name already taken off."""
    text = "".join(_read(p) for p in files(root) if p.endswith(".json"))
    return [i for i, (pat, label, _) in enumerate(rules, 1) if not pat.search(text) and label not in text]


def main():
    root = os.path.dirname(HERE)
    if not HIDDEN:
        print("Nobody has asked to be removed."); return 0
    if "--check" not in sys.argv:
        for i, (changed, photos) in enumerate(sweep(root, HIDDEN), 1):
            print(f"Person {i}: replaced in {changed} file(s)" + (", photo removed" if photos else "") + ("." if changed or photos else " (already gone)."))
    unknown = never_seen(root, HIDDEN)
    for i in unknown:
        print(f"PROBLEM: person {i} isn't on the site under that name or the label given. Check the spelling in HIDDEN_PEOPLE (or take the line out).")
    still = left(root, HIDDEN)
    for i, path in still:
        print(f"PROBLEM: person {i} is still in {path}")
    if not still and not unknown:
        print("Checked every published file: none of them is named.")
    return 1 if still or unknown else 0


if __name__ == "__main__":
    sys.exit(main())

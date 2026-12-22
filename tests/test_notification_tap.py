"""docs/sw.js, the code that shows notifications: tapping one goes to its page even when the site is already open,
and Android's status bar gets a one-colour icon (a full-colour picture shows there as a white blob).

    python3 -m pytest tests/test_notification_tap.py -q
"""
import json
import os
import subprocess

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SW = os.path.join(ROOT, "docs", "sw.js")

RUN = r"""
const fs = require('fs');
const h = {}, log = [];
global.self = { addEventListener: (k, f) => { h[k] = f; }, registration: { scope: 'https://site.test/',
  showNotification: (t, o) => { log.push(['show', t, o]); return Promise.resolve(); } }, skipWaiting() {} };
global.caches = { open: () => Promise.resolve({ add: () => Promise.resolve() }), keys: () => Promise.resolve([]) };
const open = JSON.parse(process.argv[2]);
global.clients = { matchAll: () => Promise.resolve(open.map(u => ({ url: u,
    focus() { log.push(['focus', u]); return Promise.resolve(this); },
    navigate(to) { log.push(['navigate', u, to]); return Promise.resolve({ url: to, focus() { log.push(['focus', to]); return Promise.resolve(this); } }); } }))),
  openWindow: u => { log.push(['open', u]); return Promise.resolve(); } };
eval(fs.readFileSync(process.argv[1], 'utf8'));
let waits = [];
const ev = d => ({ waitUntil: p => waits.push(p), data: { json: () => d } });
h.push(ev({ title: 't', body: 'b', url: 'https://site.test/?opponent=Kirk%20Ella' }));
h.notificationclick({ notification: { close() {}, data: { url: 'https://site.test/?opponent=Kirk%20Ella' } }, waitUntil: p => waits.push(p) });
Promise.all(waits).then(() => console.log(JSON.stringify(log)));
"""


def _tap(open_urls):
    out = subprocess.run(["node", "-e", RUN, SW, json.dumps(open_urls)], capture_output=True, text=True, check=True)
    return json.loads(out.stdout)


def test_tapping_goes_to_the_page_when_the_site_is_already_open():
    log = _tap(["https://site.test/?page=league"])
    assert ["navigate", "https://site.test/?page=league", "https://site.test/?opponent=Kirk%20Ella"] in log
    assert ["focus", "https://site.test/?opponent=Kirk%20Ella"] in log
    assert not any(x[0] == "open" for x in log)


def test_tapping_opens_the_site_when_it_is_not_open():
    log = _tap([])
    assert ["open", "https://site.test/?opponent=Kirk%20Ella"] in log


def test_the_status_bar_icon_is_one_colour_on_a_clear_background():
    log = _tap([])
    badge = next(x[2]["badge"] for x in log if x[0] == "show")
    assert badge != next(x[2]["icon"] for x in log if x[0] == "show")
    im = Image.open(os.path.join(ROOT, "docs", badge)).convert("RGBA")
    px = [p for p in im.getdata() if p[3] > 0]
    assert im.getpixel((0, 0))[3] == 0 and px                       # see-through corners, something drawn
    assert {p[:3] for p in px if p[3] > 200} == {(255, 255, 255)}  # and only white

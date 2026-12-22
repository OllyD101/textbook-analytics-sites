"""docs/sw.js, the code that shows notifications: tapping one goes to its page even when the site is already open,
and Android's status bar gets a one-colour icon (a full-colour picture shows there as a white blob).

    python3 -m pytest tests/test_notification_tap.py -q
"""
import json
import os
import struct
import subprocess
import zlib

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


def _rgba(path):
    """(width, rows of (r, g, b, a)) for an 8-bit RGBA PNG, with nothing beyond the standard library."""
    data = open(path, "rb").read()
    pos, idat, w = 8, b"", 0
    while pos < len(data):
        n, kind = struct.unpack(">I4s", data[pos:pos + 8])
        chunk = data[pos + 8:pos + 8 + n]
        if kind == b"IHDR":
            w, h, depth, colour = struct.unpack(">IIBB", chunk[:10])
            assert (depth, colour) == (8, 6), "expected 8-bit RGBA"
        elif kind == b"IDAT":
            idat += chunk
        pos += 12 + n
    raw, stride, rows, prev = zlib.decompress(idat), w * 4, [], bytearray(w * 4)
    for y in range(h):
        f, line = raw[y * (stride + 1)], bytearray(raw[y * (stride + 1) + 1:(y + 1) * (stride + 1)])
        for i in range(stride):
            a, b = (line[i - 4] if i >= 4 else 0), prev[i]
            c = prev[i - 4] if i >= 4 else 0
            pr = (a if abs(b - c) <= abs(a - c) and abs(b - c) <= abs(a + b - 2 * c) else b if abs(a - c) <= abs(a + b - 2 * c) else c)
            line[i] = (line[i] + (0, a, b, (a + b) // 2, pr)[f]) & 255
        rows.append([tuple(line[i:i + 4]) for i in range(0, stride, 4)])
        prev = line
    return w, rows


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
    _, rows = _rgba(os.path.join(ROOT, "docs", badge))
    px = [p for r in rows for p in r if p[3] > 0]
    assert rows[0][0][3] == 0 and px                                # see-through corners, something drawn
    assert {p[:3] for p in px if p[3] > 200} == {(255, 255, 255)}  # and only white

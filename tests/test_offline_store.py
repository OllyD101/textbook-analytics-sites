"""docs/sw.js, the offline store: one copy of each file however it was linked, a cap on how many it keeps, and old
stores from earlier versions cleared.

    python3 -m pytest tests/test_offline_store.py -q
"""
import json
import os
import subprocess

SW = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "docs", "sw.js")

RUN = r"""
const fs = require('fs');
const h = {}, stores = new Map();
class Store { constructor() { this.m = new Map(); }
  put(req, res) { this.m.delete(typeof req === 'string' ? req : req.url); this.m.set(typeof req === 'string' ? req : req.url, res); return Promise.resolve(); }
  match(req) { return Promise.resolve(this.m.get(typeof req === 'string' ? req : req.url)); }
  keys() { return Promise.resolve([...this.m.keys()].map(url => ({ url }))); }
  delete(req) { return Promise.resolve(this.m.delete(typeof req === 'string' ? req : req.url)); }
  add() { return Promise.resolve(); } }
global.caches = { open: n => { if (!stores.has(n)) stores.set(n, new Store()); return Promise.resolve(stores.get(n)); },
  keys: () => Promise.resolve([...stores.keys()]), delete: n => Promise.resolve(stores.delete(n)), match: () => Promise.resolve(undefined) };
global.self = { addEventListener: (k, f) => { h[k] = f; }, location: { origin: 'https://site.test' }, skipWaiting() {}, clients: { claim: () => Promise.resolve(), get: () => Promise.resolve(null) } };
global.Request = class { constructor(url) { this.url = url; } };
global.setTimeout = (f, ms) => { setImmediate(f); };   // no waiting
global.fetch = req => Promise.resolve({ ok: true, clone() { return this; }, arrayBuffer: () => Promise.resolve(new ArrayBuffer(1)) });
eval(fs.readFileSync(process.argv[1], 'utf8'));
stores.set('hessle-v2', new Store());   // an old store from before
const go = async () => {
  const waits = []; h.activate({ waitUntil: p => waits.push(p) }); await Promise.all(waits);
  const urls = JSON.parse(process.argv[2]);
  for (const u of urls) { let p; h.fetch({ request: { url: u, method: 'GET', mode: u.endsWith('.json') ? 'cors' : 'navigate' }, respondWith: x => p = x, waitUntil() {} }); await p; await new Promise(r => setTimeout(r, 0)); }
  await new Promise(r => setTimeout(r, 20));
  const out = {}; for (const [n, s] of stores) out[n] = [...s.m.keys()];
  console.log(JSON.stringify(out));
};
go();
"""


def _run(urls):
    out = subprocess.run(["node", "-e", RUN, SW, json.dumps(urls)], capture_output=True, text=True, check=True)
    return json.loads(out.stdout)


def test_one_copy_of_the_page_however_it_was_linked():
    stores = _run([f"https://site.test/index.html?page=match&d=2026-0{i}-01" for i in range(1, 8)] + ["https://site.test/data.json?v=3"])
    assert "hessle-v2" not in stores
    (name, keys), = stores.items()
    assert sorted(keys) == ["https://site.test/data.json", "https://site.test/index.html"]


def test_the_store_has_a_cap():
    stores = _run(["https://site.test/index.html"] + [f"https://site.test/league/{i}.json" for i in range(700)])
    (name, keys), = stores.items()
    assert len(keys) <= 400 and "https://site.test/league/699.json" in keys
    assert "https://site.test/index.html" in keys          # the page itself is never the one thrown out

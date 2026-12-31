// Hessle CC (dashboard and fantasy): opens the site from the copy saved on the phone, and shows result alerts.
//  - The stats page itself: the saved copy straight away, then a check for a newer one.
//    It comes in two parts (docs/app.js?v=...), saved together.
//  - Its data files: the newest, unless the signal is slow. After WAIT the saved copy is used and the check carries on.
//    When a check finds something newer than what was shown, the page is told (frontend/src/256-result-alerts.js).
//  - Fonts and icons hardly ever change: the saved copy, checked a little later.
//  - Everything else (live scores, photos, Fantasy, Cards): the network first, the saved copy with no signal.
// Nothing from Supabase (teams, points, the league) is ever saved: that's always live.
const CACHE = 'hessle-v4';   // a new name clears the old store
const MAX_FILES = 400;       // about twice what the site has; past it the oldest go first (never the CORE files)
const WAIT = 700;            // milliseconds
const DATA = ['data.json', 'data-detail.json', 'league.json', 'players/index.json'];
const CORE = ['index.html', 'fantasy.html', 'logo.png', 'manifest.webmanifest', 'dashboard.webmanifest', 'icons/icon-192.png', 'icons/apple-touch-icon.png', 'fonts/fonts.css', 'fonts/inter-latin-wght-normal.woff2', 'fonts/barlow-condensed-latin-800-normal.woff2', 'data.json', 'league.json', 'players/index.json'];
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(CORE.map(f => first(c, f).catch(() => {}))).then(() => c.match(new URL('index.html', self.location.origin + '/').href)).then(page => page && page.text().then(t => withApp(c, t)))).catch(() => {}));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;   // live data and other sites: straight to the network
  const file = url.pathname.replace(/^\//, '') || 'index.html';
  if (file === 'index.html') return savedFirst(e, url, 0);
  if (file === 'app.js') return e.respondWith(caches.open(CACHE).then(c => c.match(url.href)).then(hit => hit || fetch(req).then(res => {   // one per build, so never out of date
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(new Request(url.href), copy)); }
    return res;
  })));
  if (DATA.includes(file)) return savedFirst(e, url, WAIT);
  if (/^(fonts|vendor|icons|crests)\/|^logo\.png$/.test(file)) return e.respondWith(caches.open(CACHE).then(c => c.match(url.origin + url.pathname)).then(hit => {
    if (hit) { e.waitUntil(sleep(6000).then(() => fetch(url.href)).then(res => save(url, res)).catch(() => {})); return hit; }
    return fetch(req).then(res => save(url, res));
  }));
  e.respondWith(
    fetch(req).then(res => save(url, res))
      .catch(() => caches.open(CACHE).then(c => c.match(url.origin + url.pathname)).then(hit => hit || (req.mode === 'navigate' ? caches.match(/fantasy/.test(url.pathname) ? 'fantasy.html' : 'index.html') : Response.error())))
  );
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
function save(url, res) {
  if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => keep(c, url, copy)); }
  return res;
}
// For some minutes after an update some of GitHub's servers still give the old files: never swap a newer copy for one of those
function older(res, hit) {
  const at = r => Date.parse(r.headers.get('last-modified') || '');
  return !!hit && at(res) < at(hit);
}
async function first(c, f) {
  const href = new URL(f, self.location.origin + '/').href, res = await fetch(href, { cache: 'no-cache' });
  if (res.ok && !older(res, await c.match(href))) await c.put(new Request(href), res);
}
// The saved copy, if the network hasn't answered within `wait`. Tells the page if what it was shown turns out to be old.
function savedFirst(e, url, wait) {
  const at = new URL(url.pathname === '/' ? '/index.html' : url.pathname, url.origin);
  const saved = caches.open(CACHE).then(c => c.match(at.href)), ask = () => fetch(at.href, { cache: 'no-cache' });
  const newest = wait ? ask() : saved.then(hit => hit ? sleep(1500).then(ask) : ask());   // the page's own check lets its data go first
  let usedSaved = false;
  const use = hit => { usedSaved = true; return hit.clone(); };
  e.respondWith(saved.then(hit => {
    if (!hit) return newest.then(res => res.clone());
    const net = newest.then(res => res.ok && !older(res, hit) ? res.clone() : use(hit)).catch(() => use(hit));
    return wait ? Promise.race([net, sleep(wait).then(() => use(hit))]) : use(hit);
  }));
  e.waitUntil(Promise.all([saved, newest]).then(async ([hit, res]) => {
    if (!res.ok || older(res, hit)) return;
    const now = await res.clone().arrayBuffer(), before = hit && usedSaved ? await hit.clone().arrayBuffer() : null;
    const c = await caches.open(CACHE);
    if (at.pathname === '/index.html') await withApp(c, new TextDecoder().decode(now));   // its second part first, so the two always match
    if (!await keep(c, at, res) || !before || same(before, now)) return;
    const page = await self.clients.get(e.resultingClientId || e.clientId);
    if (page) page.postMessage({ type: 'newer', file: at.pathname });
  }).catch(() => {}));
}
// Saves the app.js that a copy of the page asks for, and lets go of all but the last two
async function withApp(c, page) {
  const v = (page.match(/MORE=\{v:"(\w+)"/) || [])[1]; if (!v) return;
  const href = new URL('app.js?v=' + v, self.location.origin + '/').href;
  if (!await c.match(href)) { const res = await fetch(href); if (!res.ok || !(await res.clone().text()).includes(v)) throw new Error('app.js is from another update'); await c.put(new Request(href), res); }
  const old = (await c.keys()).filter(k => /\/app\.js\?/.test(k.url) && k.url !== href);
  await Promise.all(old.slice(0, -1).map(k => c.delete(k)));
}
function same(a, b) {
  if (a.byteLength !== b.byteLength) return false;
  const x = new Uint8Array(a), y = new Uint8Array(b);
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
  return true;
}

// One copy per file (but app.js), whatever was after the "?" (index.html?page=match&d=... is still index.html); oldest out past the cap
function keep(c, url, res) {
  return c.put(new Request(url.origin + url.pathname), res).then(() => c.keys()).then(keys => {
    const extra = keys.length - MAX_FILES;
    return extra > 0 ? Promise.all(keys.filter(k => !CORE.some(f => k.url.endsWith('/' + f))).slice(0, extra).map(k => c.delete(k))) : null;
  }).then(() => true, () => false);   // false: not saved (the phone is full, say), so opening it again would show nothing new
}

// Result alerts: the automation sends one after new results are published (pipeline/notify.py)
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Hessle CC', {
    body: d.body || 'New results are on the site.',
    icon: 'icons/icon-192.png', badge: 'icons/badge-96.png',   // Android's status bar wants one colour on clear
    tag: d.tag || 'hessle-results', renotify: true,
    data: { url: d.url || './' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    // the site already open: take it to this notification's page (a scorecard, their scouting report), then bring it forward
    const c = list.find(c => c.url.split('?')[0] === url.split('?')[0]);
    if (!c) return clients.openWindow(url);
    if (c.url === url || !('navigate' in c)) return c.focus();
    return c.navigate(url).then(w => (w || c).focus()).catch(() => clients.openWindow(url));
  }));
});

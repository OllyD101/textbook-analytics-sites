// Hessle CC (dashboard and fantasy): lets the pages open with a poor signal, and shows result alerts.
// Pages and files from this site: try the network first (so updates show straight away), fall back to the last
// copy saved on the phone. Nothing from Supabase (teams, points, the league) is ever cached: that's always live.
const CACHE = 'hessle-v3';   // a new name clears the old store (it kept a copy of the page for every link opened)
const MAX_FILES = 400;       // about twice what the site has; past it the oldest go first (never the CORE files)
const CORE = ['index.html', 'fantasy.html', 'logo.png', 'manifest.webmanifest', 'dashboard.webmanifest', 'icons/icon-192.png', 'icons/apple-touch-icon.png', 'fonts/fonts.css', 'vendor/chart-4.4.1.umd.js'];
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(CORE.map(f => c.add(f).catch(() => {})))).catch(() => {}));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;   // live data and other sites: straight to the network
  e.respondWith(
    fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => keep(c, url, copy)); }
      return res;
    }).catch(() => caches.open(CACHE).then(c => c.match(url.origin + url.pathname)).then(hit => hit || (req.mode === 'navigate' ? caches.match(/fantasy/.test(url.pathname) ? 'fantasy.html' : 'index.html') : Response.error())))
  );
});

// One copy per file, whatever was after the "?" (index.html?page=match&d=... is still index.html); oldest out past the cap
function keep(c, url, res) {
  return c.put(new Request(url.origin + url.pathname), res).then(() => c.keys()).then(keys => {
    const extra = keys.length - MAX_FILES;
    return extra > 0 ? Promise.all(keys.filter(k => !CORE.some(f => k.url.endsWith('/' + f))).slice(0, extra).map(k => c.delete(k))) : null;
  }).catch(() => {});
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

// Hessle CC (dashboard and fantasy): lets the pages open with a poor signal, and shows result alerts.
// Pages and files from this site: try the network first (so updates show straight away), fall back to the last
// copy saved on the phone. Nothing from Supabase (teams, points, the league) is ever cached: that's always live.
const CACHE = 'hessle-v2';
const CORE = ['index.html', 'fantasy.html', 'logo.png', 'manifest.webmanifest', 'dashboard.webmanifest', 'icons/icon-192.png', 'icons/apple-touch-icon.png'];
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
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || (req.mode === 'navigate' ? caches.match(/fantasy/.test(url.pathname) ? 'fantasy.html' : 'index.html') : Response.error())))
  );
});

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

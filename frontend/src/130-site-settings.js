// ════ Site settings ════
var SITE_CONFIG = {
  // Visitor counts (GoatCounter, free, no cookies). Make an account at goatcounter.com, then put your code here,
  // e.g. 'hesslecc' for hesslecc.goatcounter.com. Blank = nothing is counted.
  goatcounter: 'textbookanalytics',
  // Result alerts: the public half of the notification key pair (the private half is the GitHub secret VAPID_PRIVATE_KEY)
  vapidKey: 'BPrz_EhtZspc9epU4prXWdFg54UyrRwfxBf1nT9U5L85PybXpHeVKLLfr5j4Dmpb7yJ4OJ8kLDzgh7pcn_VbLcA',
  // The club's Supabase project (same public details as fantasy.html): fantasy standings and the alerts sign-up list
  supabaseUrl: 'https://jsnjgqhkicsyjvwvazah.supabase.co',
  supabaseKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpzbmpncWhraWNzeWp2d3ZhemFoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTIyNzI2MTcsImV4cCI6MjEwNzg0ODYxN30.R4BNMVn4yseMHcdL40FvaKTtAGvjo3f9pymjNUU5sMU'
};

// ── Visitor counts: one count per page (and tab) viewed
(function() {
  var code = (SITE_CONFIG.goatcounter || '').trim(); if (!code) return;
  // only the real address counts: not Netlify previews, local copies or testing
  if (!/(^|\.)textbookanalytics\.co\.uk$/.test(location.hostname)) return;
  window.goatcounter = { no_onload: true };
  var sc = document.createElement('script'); sc.async = true; sc.src = 'https://gc.zgo.at/count.js';
  sc.setAttribute('data-goatcounter', 'https://' + code + '.goatcounter.com/count');
  var count = function(path) { try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: path, title: document.title }); } catch (e) {} };
  sc.onload = function() { var a = document.querySelector('.page.active'); count('/' + (a ? a.id.replace('page-', '') : 'overview')); };
  document.head.appendChild(sc);
  var _sp3 = showPage;
  showPage = function(name) { var r = _sp3.apply(this, arguments); count('/' + name); return r; };
  var _st3 = showTab;
  showTab = function(page, tab) { var r = _st3.apply(this, arguments); count('/' + page + '/' + tab); return r; };
})();

// ── Overview: fantasy league in season (April to September), live from the fantasy game's database


// ── Player photos: docs/players/<name>.webp, listed in docs/players/index.json ({"players": {"James Adams": "james-adams.webp"}}).
// Anyone without a photo gets their initials instead.
var PLAYER_PHOTOS = {};
function photoFor(name) { var f = PLAYER_PHOTOS[name]; return f ? 'players/' + f : null; }
// ── Profile badge: the player's photo, else their initials

// the round badge used in the Match Centre and on the Form page
function _mcAv(name) {
  var src = photoFor(name);
  return src ? '<span class="mc2-av mc2-photo"><img src="' + src + '" alt="" loading="lazy"></span>' : '<span class="mc2-av" aria-hidden="true">' + _esc(_mcIni(name)) + '</span>';
}

// ── Result alerts link and "new since your last visit" on the latest results
function addResultExtras() {
  var card = document.querySelector('#latest-results-card .lr-card'); if (!card) return;
  var head = card.querySelector('.lr-record');
  if (head && !head.querySelector('.lr-alerts')) { head.insertAdjacentHTML('afterbegin', '<button type="button" class="lr-alerts" onclick="openAlertSettings()">&#128276; Alert me</button> <button type="button" class="lr-cal" onclick="openCalendar()">&#128197; Fixtures calendar</button> &middot; '); updateAlertButton(); }
  var seen = null; try { seen = localStorage.getItem('hessle.lastSeenResult'); } catch (e) {}
  var newest = '';
  card.querySelectorAll('.lr-row').forEach(function(r) {
    var d = r.dataset.date; if (d > newest) newest = d;
    if (seen && d > seen && !r.querySelector('.lr-new')) r.querySelector('.lr-top').insertAdjacentHTML('beforeend', '<span class="lr-new">New</span>');
  });
  try { if (newest && (!seen || newest > seen)) localStorage.setItem('hessle.lastSeenResult', newest); } catch (e) {}
}
(function() {
  var _rlr = renderLatestResults;
  renderLatestResults = function() { var r = _rlr.apply(this, arguments); try { addResultExtras(); } catch (e) {} return r; };
})();

// ── Result alerts: one tap. The browser asks to allow notifications, and the phone or computer is added to the
// list the automation sends new results to (Supabase push_subscriptions, via push_subscribe / push_unsubscribe).
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', function() { navigator.serviceWorker.register('sw.js').catch(function() {}); });
}
function _isIOS() { return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
function _isInstalled() { return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; }
function _alertsPossible() { return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; }
function _b64ToBytes(b64) {
  var pad = '='.repeat((4 - b64.length % 4) % 4), raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  var out = new Uint8Array(raw.length); for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i); return out;
}
function _alertsRpc(fn, body) {
  return fetch(SITE_CONFIG.supabaseUrl + '/rest/v1/rpc/' + fn, { method: 'POST',
    headers: { apikey: SITE_CONFIG.supabaseKey, Authorization: 'Bearer ' + SITE_CONFIG.supabaseKey, 'Content-Type': 'application/json' },
    body: JSON.stringify(body) }).then(function(r) { if (!r.ok) throw new Error('HTTP ' + r.status); });
}
function siteToast(msg, ms) {
  var t = document.getElementById('siteToast');
  if (!t) { t = document.createElement('div'); t.id = 'siteToast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.innerHTML = msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(function() { t.classList.remove('on'); }, ms || 5000);
}
function _withTimeout(promise, ms, step) {
  return Promise.race([promise, new Promise(function(_, rej) { setTimeout(function() { rej(new Error(step + ' took too long')); }, ms); })]);
}
// The worker that receives alerts, active and ready: register (or reuse) it and wait for it to switch on, up to 15s
async function _alertWorker() {
  var reg = await _withTimeout(navigator.serviceWorker.register('sw.js'), 15000, 'Setting up');
  if (reg.active) return reg;
  var w = reg.installing || reg.waiting;
  if (w) await _withTimeout(new Promise(function(res) {
    if (w.state === 'activated') return res();
    w.addEventListener('statechange', function() { if (w.state === 'activated') res(); });
  }), 15000, 'Switching on');
  if (!reg.active) throw new Error('Switching on did not finish');
  return reg;
}
async function _alertSub() {
  if (!_alertsPossible()) return null;
  var reg = await navigator.serviceWorker.getRegistration(); return reg ? reg.pushManager.getSubscription() : null;
}
function _alertsSaved(v) {
  try { if (v === undefined) return localStorage.getItem('hessle.alertsSaved') === '1'; localStorage.setItem('hessle.alertsSaved', v ? '1' : '0'); } catch (e) { return false; }
}
async function updateAlertButton() {
  var b = document.querySelector('.lr-alerts'); if (!b) return;
  var on = false; try { on = !!(await _withTimeout(_alertSub(), 5000, 'Checking')) && Notification.permission === 'granted' && _alertsSaved(); } catch (e) {}
  b.classList.toggle('on', on);
  var ico = b.querySelector('svg');   // the home page's drawn bell stays; elsewhere the emoji
  b.innerHTML = (ico ? ico.outerHTML : '&#128276; ') + (on ? 'Alerts on' : 'Alert me');
  b.title = on ? 'Notifications are on. Tap to choose what you get, or turn them off.' : 'Get notifications for results, live streams and live scores';
  _drawAlertSettings();
}
async function toggleResultAlerts(btn) {
  if (_isIOS() && !_isInstalled()) {
    siteToast('<b>On iPhone:</b> tap the Share button, then <b>Add to Home Screen</b>. Open Hessle CC from your home screen and tap Alert me again.', 9000); return;
  }
  if (!_alertsPossible()) { siteToast('This browser can’t show notifications. Try Chrome, Edge or Safari.'); return; }
  btn.disabled = true;
  var step = 'Checking';
  try {
    var existing = await _withTimeout(_alertSub(), 8000, 'Checking');
    if (existing && Notification.permission === 'granted' && _alertsSaved()) {
      step = 'Turning off';
      var fp = _alertPrefs();
      if (fp.fantasy && localStorage.getItem('hessle.fantasyReminders') === '1') {   // keep the fantasy game's reminders on this phone
        await _withTimeout(_alertsRpc('push_set_prefs', { p_endpoint: existing.endpoint, p_prefs: { xis: [], results: false, stream: false, breaks: false, milestones: false, wickets: false, overs: false, fantasy: true, fantasy_user: fp.fantasy_user } }), 10000, step).catch(function() {});
      } else {
        await _withTimeout(_alertsRpc('push_unsubscribe', { p_endpoint: existing.endpoint }), 10000, step).catch(function() {});
        await existing.unsubscribe().catch(function() {});
      }
      _alertsSaved(false);
      siteToast('Result alerts turned off.');
      return;
    }
    step = 'Asking permission';
    var perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    if (perm !== 'granted') { siteToast('Notifications are blocked. On iPhone: Settings › Notifications › Hessle CC › Allow Notifications. Elsewhere: the site settings in your browser.', 9000); return; }
    step = 'Setting up';
    var reg = await _alertWorker();
    step = 'Getting this phone’s alert address';
    var sub = existing || await reg.pushManager.getSubscription() ||
      await _withTimeout(reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: _b64ToBytes(SITE_CONFIG.vapidKey) }), 20000, step);
    var j = sub.toJSON();
    step = 'Saving';
    await _withTimeout(_alertsRpc('push_subscribe', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth }), 15000, step);
    _alertsSaved(true);
    await _alertsRpc('push_set_prefs', { p_endpoint: j.endpoint, p_prefs: _alertPrefs() }).catch(function() {});
    siteToast('Done. Notifications are on: change what you get any time from the bell.');
  } catch (e) {
    console.warn('alerts', step, e);
    siteToast('Sorry, alerts couldn’t be switched on. <small style="display:block;opacity:.75;margin-top:4px">Stopped at: ' + _esc(step) + ' (' + _esc((e && (e.name && e.name !== 'Error' ? e.name + ': ' : '') + (e.message || e)) || 'unknown') + ')</small>', 12000);
  } finally { btn.disabled = false; updateAlertButton(); }
}


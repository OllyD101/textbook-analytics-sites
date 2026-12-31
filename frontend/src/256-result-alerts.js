// ── Result alerts link and "new since your last visit" on the latest results

// ── Result alerts: one tap. The browser asks to allow notifications, and the phone or computer is added to the
// list the automation sends new results to (Supabase push_subscriptions, via push_subscribe / push_unsubscribe).
// The page opened from the copy saved on the phone (docs/sw.js) and there's something newer. If nobody has touched anything yet,
// open the new one; otherwise offer it, so nothing moves under a finger. Never by itself twice in five minutes, and not offered in the two
// minutes after the newest was opened.
var _newer = { timer: null, touched: false };
['pointerdown', 'keydown', 'wheel'].forEach(function(k) { addEventListener(k, function() { _newer.touched = true; }, { once: true, passive: true, capture: true }); });
function newerFound() {
  clearTimeout(_newer.timer);
  _newer.timer = setTimeout(function() {      // the page and its data arrive separately: wait for the last
    var last = 0; try { last = +sessionStorage.getItem('newerAt') || 0; } catch (e) { last = Date.now(); }
    if (!_newer.touched && window.scrollY < 10 && Date.now() - last > 300000) { try { sessionStorage.setItem('newerAt', Date.now()); } catch (e) {} return location.reload(); }
    var b = document.getElementById('newerBar'); if (b && Date.now() - last > 120000) b.hidden = false;
  }, 900);
}
function newerShow() { try { sessionStorage.setItem('newerAt', Date.now()); } catch (e) {} location.reload(); }
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', function(e) { if (e.data && e.data.type === 'newer') newerFound(); });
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
    headers: { apikey: SITE_CONFIG.supabaseKey, 'Content-Type': 'application/json' },
    body: JSON.stringify(body) }).then(function(r) { if (!r.ok) throw new Error('HTTP ' + r.status); });
}
// Once a month, a phone with notifications on tells the list it's still in use: sign-ups unused for 12 months are
// cleared out (privacy.html; the daily health check does it), and this keeps active ones off that list.
function _alertsStillHere(sub) {
  try {
    var last = +(localStorage.getItem('hessle.alertsSeen') || 0);
    if (Date.now() - last < 30 * 864e5) return;
    var j = sub.toJSON(); if (!j || !j.endpoint || !j.keys) return;
    _alertsRpc('push_subscribe', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth })
      .then(function() { try { localStorage.setItem('hessle.alertsSeen', String(Date.now())); } catch (e) {} }).catch(function() {});
  } catch (e) {}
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
  var bs = document.querySelectorAll('.lr-alerts'); if (!bs.length) return;   // the home page's and the Watch page's
  var on = false, sub = null; try { sub = await _withTimeout(_alertSub(), 5000, 'Checking'); on = !!sub && Notification.permission === 'granted' && _alertsSaved(); } catch (e) {}
  if (on) _alertsStillHere(sub);
  bs.forEach(function(b) {
    b.classList.toggle('on', on);
    var ico = b.querySelector('svg');   // the drawn bell stays; elsewhere the emoji
    b.innerHTML = (ico ? ico.outerHTML : '&#128276; ') + (on ? 'Alerts on' : 'Alert me');
    b.title = on ? 'Notifications are on. Tap to choose what you get, or turn them off.' : 'Get notifications on match day, for live scores and for results';
  });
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


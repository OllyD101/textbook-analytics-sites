// ── a nudge to add the site to the home screen: phones only, not once installed, from the second visit,
// gone by itself after 20 seconds, and at most three times (or never again once closed or installed)
var _a2hsEvt = null, _a2hsVisits = 0;
try { _a2hsVisits = (parseInt(localStorage.getItem('hessle-visits'), 10) || 0) + 1; localStorage.setItem('hessle-visits', String(_a2hsVisits)); } catch (e) {}
window.addEventListener('beforeinstallprompt', function(e) { e.preventDefault(); _a2hsEvt = e; });
setTimeout(function() {
  var shown = 0;
  try { if (localStorage.getItem('hessle-a2hs')) return; shown = parseInt(localStorage.getItem('hessle-a2hs-shown'), 10) || 0; } catch (e) { return; }
  if (_a2hsVisits < 2 || shown >= 3) return;
  if (!window.matchMedia || !matchMedia('(max-width: 640px)').matches || (typeof _isInstalled === 'function' && _isInstalled())) return;
  var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  var how = _a2hsEvt ? 'Install it like an app for one-tap access on match days.' : ios ? 'Tap <b>Share</b> <svg class="a2-share" aria-hidden="true" viewBox="0 0 24 24"><path d="M12 15V3M8 7l4-4 4 4M5 11v9h14v-9"/></svg> then <b>Add to Home Screen</b>.' : 'Open your browser menu and choose <b>Add to Home screen</b>.';
  var el = document.createElement('div'); el.className = 'a2hs';
  el.innerHTML = '<img src="' + ((document.querySelector('.header img') || {}).src || 'logo.png') + '" alt=""><div class="a2-t"><b>Keep Hessle CC on your phone</b><span>' + how + '</span></div>' + (_a2hsEvt ? '<button class="a2-go">Install</button>' : '') + '<button class="a2-x" aria-label="Dismiss">✕</button>';
  document.body.appendChild(el);
  try { localStorage.setItem('hessle-a2hs-shown', String(shown + 1)); } catch (e) {}
  var done = function() { el.remove(); try { localStorage.setItem('hessle-a2hs', '1'); } catch (e) {} };
  setTimeout(function() { if (el.isConnected) el.remove(); }, 20000);
  el.querySelector('.a2-x').onclick = done;
  var go = el.querySelector('.a2-go'); if (go) go.onclick = function() { _a2hsEvt.prompt(); done(); };
}, 12000);




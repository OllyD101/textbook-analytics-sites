// ════ The site's code comes in two parts ════
// index.html has what Home needs (the list is in frontend/build.mjs). docs/app.js has the rest and follows straight after, so a first
// visit on a weak signal isn't waiting for pages nobody has opened. Until it's here, a tap or a page change waits, then happens.
var MORE = { v: '__APP__', ready: false, wait: [], tap: null, tries: 0 };
function whenAll(fn) { if (MORE.ready) fn(); else MORE.wait.push(fn); }
function moreReady() {   // the last line of app.js
  MORE.ready = true; document.documentElement.classList.remove('more-wait');
  MORE.wait.splice(0).forEach(function(fn) { try { fn(); } catch (e) { console.error('when ready:', e); } });
  var t = MORE.tap, a = document.activeElement; MORE.tap = null;
  if (a && a.matches('input[type=search],input[type=text],input:not([type])')) { a.dispatchEvent(new FocusEvent('focus')); a.dispatchEvent(new FocusEvent('focusin', { bubbles: true })); if (a.value) a.dispatchEvent(new Event('input', { bubbles: true })); }
  if (t && document.contains(t)) t.click();
}
// index.html and app.js are from different updates (the phone kept one of them): get both again, once
function moreStale() {
  try { if (Date.now() - (+sessionStorage.getItem('moreStale') || 0) < 60000) return; sessionStorage.setItem('moreStale', Date.now()); } catch (e) { return; }
  var drop = window.caches ? caches.keys().then(function(ks) { return Promise.all(ks.map(function(k) { return caches.open(k).then(function(c) { return c.keys().then(function(rs) { return Promise.all(rs.filter(function(r) { return /\/(index\.html|app\.js.*)$/.test(r.url); }).map(function(r) { return c.delete(r); })); }); }); })); }) : Promise.resolve();
  drop.catch(function() {}).then(function() { return fetch(location.pathname, { cache: 'reload' }); }).catch(function() {}).then(function() { location.reload(); });
}
// Called once the match data is in, so the two don't share a weak signal; straight away for a link to another page
function moreLoad() {
  if (MORE.asked) return; MORE.asked = true;
  var s = document.createElement('script'); s.src = 'app.js?v=' + MORE.v; document.head.appendChild(s);
  s.onerror = function() { if (++MORE.tries < 7) setTimeout(function() { MORE.asked = false; moreLoad(); }, 1500 * MORE.tries); };   // no signal: try again a few times
}
if (location.search || location.hash) moreLoad(); else setTimeout(moreLoad, 8000);
(function() {
  var hold = function(e) {
    if (MORE.ready || !e.isTrusted || (e.target.closest && e.target.closest('#newerBar'))) return;
    var t = e.target.closest && e.target.closest('button,summary,select,label,[onclick],[role=button],[data-mc],a'); if (!t && e.type === 'click') return;
    if (e.type === 'click' && t.matches('a') && !t.onclick && !/^(#|javascript)/.test(t.getAttribute('href') || '#')) return;   // a plain link to another page
    if (e.type === 'keydown' && (e.key !== 'Enter' || !e.target.matches('input'))) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.type === 'click') MORE.tap = t; else { var f = e.target; whenAll(function() { f.dispatchEvent(e.type === 'submit' ? new Event('submit', { bubbles: true, cancelable: true }) : new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); }); }
    document.documentElement.classList.add('more-wait');   // a thin moving line at the top says it was heard
  };
  // typing goes in the box as usual; moreReady then tells the page about it
  ['input', 'focus', 'focusin'].forEach(function(k) { document.addEventListener(k, function(e) { if (!MORE.ready && e.isTrusted && e.target.matches && e.target.matches('input')) e.stopImmediatePropagation(); }, true); });
  ['click', 'submit', 'keydown'].forEach(function(k) { document.addEventListener(k, hold, true); });
})();


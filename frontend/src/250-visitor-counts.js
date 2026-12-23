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



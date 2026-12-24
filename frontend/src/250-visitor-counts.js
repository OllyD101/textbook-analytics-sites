// ── Visitor counts: one count per page (and tab) viewed
(function() {
  var code = (SITE_CONFIG.goatcounter || '').trim(); if (!code) return;
  // only the real address counts: not Netlify previews, local copies or testing
  if (!/(^|\.)textbookanalytics\.co\.uk$/.test(location.hostname)) return;
  window.goatcounter = { no_onload: true };
  var sc = document.createElement('script'); sc.async = true; sc.src = 'https://gc.zgo.at/count.js';
  sc.setAttribute('data-goatcounter', 'https://' + code + '.goatcounter.com/count');
  var count = function(path) { try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: path, title: 'Hessle CC Stats' }); } catch (e) {} };
  sc.onload = function() { var a = document.querySelector('.page.active'); count('/' + (a ? a.id.replace('page-', '') : 'overview')); };
  document.head.appendChild(sc);
  onPageShown(function(name) { count('/' + name); });
  onTabShown(function(page, tab) { count('/' + page + '/' + tab); });
})();

// ── Overview: fantasy league in season (April to September), live from the fantasy game's database



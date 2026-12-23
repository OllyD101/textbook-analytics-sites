// ── the Years / Team filters fold into one chip on phones
(function() {
  var f = document.querySelector('.filters'); if (!f) return;
  var b = document.createElement('button'); b.type = 'button'; b.className = 'fl-chip'; b.setAttribute('aria-expanded', 'false');
  f.insertBefore(b, f.firstChild);
  function sync() {
    var y = document.getElementById('mselYearText'), t = document.getElementById('mselTeamText');
    b.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 6h16M7 12h10M10 18h4"/></svg><span>' + _esc((y ? y.textContent : 'All years') + ' · ' + (t ? t.textContent : 'All XIs')) + '</span><svg class="fl-caret" aria-hidden="true" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>';
  }
  sync();
  ['mselYearText', 'mselTeamText'].forEach(function(id) { var e = document.getElementById(id); if (e) new MutationObserver(sync).observe(e, { childList: true, characterData: true, subtree: true }); });
  b.onclick = function() { var o = f.classList.toggle('fl-open'); b.setAttribute('aria-expanded', o ? 'true' : 'false'); };
})();

// ── page intros show one line on phones; tap to read the rest
function _pgHeadMore() {
  if (!window.matchMedia || !matchMedia('(max-width: 640px)').matches) return;
  document.querySelectorAll('.page.active .pg-head p').forEach(function(p) {
    if (p.dataset.more || !p.offsetWidth) return;
    p.dataset.more = 1; p.classList.add('pg-clamp');
    if (p.scrollHeight <= p.clientHeight + 2) { p.classList.remove('pg-clamp'); return; }
    p.addEventListener('click', function() { p.classList.toggle('pg-open'); });
  });
}
(function() { var _spM = showPage; showPage = function() { var r = _spM.apply(this, arguments); setTimeout(_pgHeadMore, 30); return r; }; })();

// ── jump links along the top of a player profile




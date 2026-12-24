function renderMethodologyMeta() {
  var el = document.getElementById('meth-updated');
  if (!el) return;
  var matches = CRICKET_DATA.matches;
  if (!matches.length) return;
  var latest = matches.reduce(function(a, b) { return a.Date > b.Date ? a : b; });
  var d = new Date(latest.Date + 'T12:00:00');
  var formatted = _shortDate(latest.Date);
  el.textContent = 'Up to date to ' + formatted + ': ' + matches.length + ' results and ' + clubPlayers().length + ' players.';
  var gt = document.getElementById('meth-gap-table'); if (gt) gt.innerHTML = gapTable();
  var rpwEl = document.getElementById('meth-rpw');
  if (rpwEl && typeof getWarRPW === 'function') rpwEl.textContent = Math.round(getWarRPW());
}



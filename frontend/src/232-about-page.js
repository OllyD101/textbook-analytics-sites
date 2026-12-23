function renderMethodologyMeta() {
  var el = document.getElementById('meth-updated');
  if (!el) return;
  var matches = CRICKET_DATA.matches;
  if (!matches.length) return;
  var latest = matches.reduce(function(a, b) { return a.Date > b.Date ? a : b; });
  var d = new Date(latest.Date + 'T12:00:00');
  var formatted = _shortDate(latest.Date);
  el.textContent = 'Data current through ' + formatted + ' \u2014 ' + matches.length + ' matches, ' +
    CRICKET_DATA.batting.length + ' batting innings on record.';
  var rpwEl = document.getElementById('meth-rpw');
  if (rpwEl && typeof getWarRPW === 'function') rpwEl.textContent = Math.round(getWarRPW());
}



// ============================================================
// OVERVIEW
// ============================================================
// ============================================================
// ON THIS DAY — a past match/milestone from today's calendar date
// ============================================================
function openOnThisDayMatch(date, opponent, team) {
  // The match scorecard panel lives physically inside the Matches page, so
  // it stays invisible if opened while on a different page — navigate there
  // first, then open the detail once that page is actually showing.
  openMatchDetail(date, opponent, team);
}

// ============================================================
// LAST UPDATED STAMP + LATEST RESULTS
// ============================================================
var _MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
var _DAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
function _isoDay(iso) { var p = iso.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
function _shortDate(iso, withDay) {
  var d = _isoDay(iso);
  return (withDay ? _DAYS[d.getDay()] + ' ' : '') + ('0' + d.getDate()).slice(-2) + ' ' + _MONTHS[d.getMonth()] + ' ' + String(d.getFullYear()).slice(2);
}
function sdOrd(n) { var t = ['th', 'st', 'nd', 'rd'], v = n % 100; return t[(v - 20) % 10] || t[v] || t[0]; }
function _esc(v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
// A value as one argument in inline click code: onclick="goToPlayer(' + _jsArg(name) + ')". _esc alone isn't enough
// there, because the browser turns &#39; back into ' before the code runs; JSON quotes it, then _esc makes it safe in "...".
function _jsArg(v) { return _esc(JSON.stringify(v == null ? '' : String(v))); }
// Live-score rows come from the database: no markup, and curly quotes for straight ones (O'Neill still reads right)
function _liveClean(v) {
  if (typeof v === 'string') return v.replace(/[<>]/g, '').replace(/'/g, '\u2019').replace(/"/g, '\u201d');
  if (Array.isArray(v)) return v.map(_liveClean);
  if (v && typeof v === 'object') { var o = {}; Object.keys(v).forEach(function(k) { o[k] = k === 'site' && typeof v[k] === 'string' ? v[k].replace(/[<>]/g, '') : _liveClean(v[k]); }); return o; }
  return v;
}
function _latestMatchDate() {
  return CRICKET_DATA.matches.reduce(function(a, m) { return m.Date > a ? m.Date : a; }, '');
}

function renderDataStamp() {
  var els = document.querySelectorAll('.hb-stamp'), title = '';
  if (!els.length || !CRICKET_DATA) return;
  var latest = [window._dataMeta && window._dataMeta.latest_match, _latestMatchDate()].filter(Boolean).sort().pop();
  var parts = [];
  var up = window._dataMeta && window._dataMeta.updated ? new Date(window._dataMeta.updated) : null;
  if (up && !isNaN(up)) {
    var now = new Date(), day = function(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
    var diff = Math.round((day(now) - day(up)) / 86400000);
    var time = up.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Europe/London' }).replace(' ', '');
    var when = diff === 0 ? 'today, ' + time : diff === 1 ? 'yesterday, ' + time : ('0' + up.getDate()).slice(-2) + ' ' + _MONTHS[up.getMonth()] + ' ' + String(up.getFullYear()).slice(2);
    parts.push('Updated <b>' + when + '</b>');
    title = 'Data last changed ' + up.toLocaleString('en-GB', { timeZone: 'Europe/London' });
  }
  if (latest) parts.push('<span class="ds-res">Results to <b>' + _shortDate(latest) + '</b></span>');
  els.forEach(function(el) { el.innerHTML = parts.join('<span class="ds-res"> &middot; </span>'); el.title = title; });
}









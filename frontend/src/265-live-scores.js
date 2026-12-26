// ════ Live scores (Supabase live_scores, saved about once a minute on match days by pipeline/livescore.py) ════
var LIVE_SCORES = [], _lsTimer = null;
function _todayStartIso() { var d = new Date(); d.setHours(0, 0, 0, 0); return d.toISOString(); }
// The wait before looking again, or 0 to stop. A game going on, or a request that failed: a minute. Nothing yet, but it's
// the time of year and day when a game could start: five minutes. Everything finished, or out of season: stop.
function _liveWait(games, failed) {
  if (failed || games.some(function(g) { return g.status !== 'result'; })) return 60000;
  var u = _lgUK(), m = +u.date.slice(5, 7), h = +u.hm.slice(0, 2);
  return !games.length && m >= 4 && m <= 9 && h >= 10 && h < 20 ? 300000 : 0;
}
var _lsFails = 0;
async function loadLiveScores() {
  if (!SITE_CONFIG.supabaseUrl || !SITE_CONFIG.supabaseKey) return;
  clearTimeout(_lsTimer);
  var ok = false;
  try {
    var r = await fetch(SITE_CONFIG.supabaseUrl + '/rest/v1/live_scores?select=data,updated_at&updated_at=gte.' + encodeURIComponent(_todayStartIso()) + '&game_key=not.like.' + encodeURIComponent('L|*') + '&order=game_key.asc',
      { headers: { apikey: SITE_CONFIG.supabaseKey }, cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    var rows = await r.json();
    LIVE_SCORES = rows.map(function(x) { return _liveClean(x.data); }).sort(function(a, b) { return XI_ORDER.indexOf(a.team) - XI_ORDER.indexOf(b.team); });
    ok = true;
  } catch (e) {}
  _lsFails = ok ? 0 : _lsFails + 1;
  if (ok) renderLiveScores();
  // look again later (when the page is on screen): a weak signal, or opening the site before the start, used to end it for good
  var wait = _liveWait(LIVE_SCORES, !ok) * (_lsFails > 5 ? 5 : 1);   // still failing after five minutes: ease off
  clearTimeout(_lsTimer);
  if (wait) _lsTimer = setTimeout(function() { if (!document.hidden) loadLiveScores(); else document.addEventListener('visibilitychange', function f() { if (!document.hidden) { document.removeEventListener('visibilitychange', f); loadLiveScores(); } }); }, wait);
}
function _ago(iso) {
  var m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  return m < 1 ? 'just now' : m === 1 ? '1 min ago' : m < 60 ? m + ' mins ago' : Math.floor(m / 60) + 'h ' + (m % 60) + 'm ago';
}
// Play-Cricket's "Hessle CC - 1st XI - Won" as "Hessle won"; anything else as it is (pipeline/livescore.py result_words does the same)
function resultWords(t) {
  var m = /^(.+?) - .+ - (Won|Conceded)$/.exec(String(t || '').trim());
  return m ? (/hessle/i.test(m[1]) ? 'Hessle' : m[1]) + ' ' + m[2].toLowerCase() : String(t || '');
}
function _lsCard(g) {
  var st = { live: ['LIVE', 'ls-live'], 'innings break': ['Innings break', 'ls-break'], result: ['Result', 'ls-done'], 'not started': ['Starts soon', 'ls-soon'] }[g.status] || [g.status, ''];
  var inns = (g.innings || []).map(function(i, n) {
    var cur = n === g.innings.length - 1 && g.status === 'live';
    return '<span class="t' + (i.us ? ' us' : '') + '">' + _esc(i.side) + '</span><span class="n' + (cur ? ' cur' : '') + '">' + i.runs + (i.wkts >= 10 ? '' : '/' + i.wkts) + '<small>(' + _esc(i.overs) + (g.max_overs ? '/' + g.max_overs : '') + ' ov)</small></span>';
  }).join('');
  var last = (g.innings || [])[g.innings.length - 1], lines = [];
  if (g.status === 'live' && last && last.batters && last.batters.length) lines.push(last.batters.map(function(b) { return _esc(b.name) + ' ' + b.runs + '*' + (b.balls != null ? ' (' + b.balls + ')' : ''); }).join(' &middot; '));
  if (g.chase && g.status === 'live') lines.push('<b>' + _esc(g.chase.batting) + ' need ' + g.chase.need + (g.chase.balls_left != null ? ' from ' + g.chase.balls_left + ' balls' : '') + '</b>');
  if (g.status === 'innings break' && g.innings[0]) lines.push('<b>' + _esc(g.innings[0].us ? g.opponent : 'Hessle') + ' need ' + (g.innings[0].runs + 1) + ' to win</b>');
  if (g.status === 'result' && g.result) lines.push('<b>' + _esc(resultWords(g.result)) + '</b>');
  if (!inns && g.status === 'not started') lines.push('Score will appear here once play starts.');
  var vid = STREAMS && STREAMS.live && STREAMS.live.live && STREAMS.live.team === g.team;
  return '<div class="ls-card ' + (g.status === 'result' && !/^hessle won/i.test(resultWords(g.result)) ? '' : st[1]) + '"><div class="lr-top"><span class="badge badge-' + xiClass(g.team) + '">' + g.team + '</span><span>v ' + _esc(g.opponent) + ' &middot; ' + (g.home ? 'Home' : 'Away') + '</span>' +
    '<span class="ls-st">' + (g.status === 'live' ? '<span class="live-dot" aria-hidden="true"></span>' : '') + st[0] + '</span></div>' +
    (inns ? '<div class="lr-sc">' + inns + '</div>' : '') + (g.wc && (g.status === 'live' || g.status === 'innings break') && typeof wcBar === 'function' ? wcBar('Hessle', g.wc.us, g.opponent || 'Opponents', g.wc.them, true, false) : '') + lines.map(function(l) { return '<div class="ls-line">' + l + '</div>'; }).join('') +
    '<div class="ls-foot">Updated ' + _ago(g.updated) + (vid ? ' &middot; <a href="#" onclick="showPage(\'watch\');return false">Watching live &rarr;</a>' : '') +
    (g.status !== 'result' ? '<button type="button" class="ls-follow" onclick="openAlertSettings(' + _jsArg(g.team) + ')">&#128276; Follow</button>' : '') + '</div></div>';
}
function renderLiveScores() {
  var html = LIVE_SCORES.length ? '<section class="ov-block ls-wrap" aria-label="Today’s scores"><div class="lr-head"><span class="lr-title">Today’s scores</span><span class="lr-record">From the scorers’ app, refreshed every minute</span></div><div class="lr-grid">' + LIVE_SCORES.map(_lsCard).join('') + '</div></section>' : '';
  ['ov-scores', 'watch-scores'].forEach(function(id) { var el = document.getElementById(id); if (el) el.innerHTML = html; });
  var wp = document.getElementById('page-watch');
  if (wp && wp.classList.contains('active') && typeof renderWatch === 'function') renderWatch();   // Watch decides between Hessle Live and the old live card / score cards
}
whenAll(function() { setTimeout(loadLiveScores, 1500); });


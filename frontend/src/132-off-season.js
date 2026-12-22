// ════ The old pop-up scorecard gets a "Watch the stream" button ════
(function() {
  var _omd = openMatchDetail;
  openMatchDetail = function(date, opponent, team) {
    var r = _omd.apply(this, arguments);
    try {
      var v = streamFor(date, team), res = document.querySelector('.mc-result');
      if (v && res && !document.querySelector('.mc-watch')) {
        res.insertAdjacentHTML('afterend', '<button type="button" class="mc-watch">&#9654; Watch the stream of this game</button>');
        document.querySelector('.mc-watch').addEventListener('click', function() { openStream(v.id, _streamLabel(v)); });
      }
    } catch (e) {}
    return r;
  };
})();

// ════ Live scores (Supabase live_scores, saved every few minutes on match days by pipeline/livescore.py) ════
var LIVE_SCORES = [], _lsTimer = null;
function _todayStartIso() { var d = new Date(); d.setHours(0, 0, 0, 0); return d.toISOString(); }
async function loadLiveScores() {
  if (!SITE_CONFIG.supabaseUrl || !SITE_CONFIG.supabaseKey) return;
  try {
    var r = await fetch(SITE_CONFIG.supabaseUrl + '/rest/v1/live_scores?select=data,updated_at&updated_at=gte.' + encodeURIComponent(_todayStartIso()) + '&game_key=not.like.' + encodeURIComponent('L|*') + '&order=game_key.asc',
      { headers: { apikey: SITE_CONFIG.supabaseKey, Authorization: 'Bearer ' + SITE_CONFIG.supabaseKey }, cache: 'no-store' });
    if (!r.ok) return;
    var rows = await r.json();
    LIVE_SCORES = rows.map(function(x) { return _liveClean(x.data); }).sort(function(a, b) { return XI_ORDER.indexOf(a.team) - XI_ORDER.indexOf(b.team); });
  } catch (e) { return; }
  renderLiveScores();
  // keep refreshing every minute while any of today's games is still going (and the page is on screen)
  clearTimeout(_lsTimer);
  if (LIVE_SCORES.some(function(g) { return g.status !== 'result'; })) _lsTimer = setTimeout(function() { if (!document.hidden) loadLiveScores(); else document.addEventListener('visibilitychange', function f() { if (!document.hidden) { document.removeEventListener('visibilitychange', f); loadLiveScores(); } }); }, 60000);
}
function _ago(iso) {
  var m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  return m < 1 ? 'just now' : m === 1 ? '1 min ago' : m < 60 ? m + ' mins ago' : Math.floor(m / 60) + 'h ' + (m % 60) + 'm ago';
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
  if (g.status === 'result' && g.result) lines.push('<b>' + _esc(g.result) + '</b>');
  if (!inns && g.status === 'not started') lines.push('Score will appear here once play starts.');
  var vid = STREAMS && STREAMS.live && STREAMS.live.live && STREAMS.live.team === g.team;
  return '<div class="ls-card ' + st[1] + '"><div class="lr-top"><span class="badge badge-' + xiClass(g.team) + '">' + g.team + '</span><span>v ' + _esc(g.opponent) + ' &middot; ' + (g.home ? 'Home' : 'Away') + '</span>' +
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
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function() { setTimeout(loadLiveScores, 1500); }); else setTimeout(loadLiveScores, 1500);


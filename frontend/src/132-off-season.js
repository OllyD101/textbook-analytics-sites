// ════ Off-season: the most entertaining streamed games instead of the newest ════
// Off-season = no Hessle game in the last 21 days. Each streamed game is scored on how close it was, how many runs
// were scored and any hundreds or five-fors, and the top four are shown with the reason they were picked.
function _offSeason() {
  var last = CRICKET_DATA.matches.reduce(function(a, m) { return /^[WLDT]$/.test(m.Result || '') && m.Date > a ? m.Date : a; }, '');
  return !!last && (Date.now() - new Date(last + 'T12:00:00').getTime()) / 864e5 > 21;
}
function _watchBest(n) {
  var out = [];
  STREAMS.videos.forEach(function(v) {
    var m = v.date && v.team ? CRICKET_DATA.matches.find(function(x) { return x.Date === v.date && x.Team === v.team && x.Opponent === v.opponent; }) : null;
    if (!m || !/^[WLDT]$/.test(m.Result || '') || typeof m['Runs Scored'] !== 'number' || typeof m['Runs Conceded'] !== 'number') return;
    var mg = _mcMargin(m), k = parseInt((mg.match(/\d+/) || [0])[0], 10), byRuns = /run/.test(mg), agg = m['Runs Scored'] + m['Runs Conceded'];
    var tons = CRICKET_DATA.batting.filter(function(r) { return r.Date === m.Date && r.Team === m.Team && typeof r.Runs === 'number' && r.Runs >= 100; });
    var fives = CRICKET_DATA.bowling.filter(function(r) { return r.Date === m.Date && r.Team === m.Team && (r.Wickets || 0) >= 5; });
    var close = m.Result === 'T' ? 8 : !mg ? 0 : byRuns ? (k <= 10 ? 9 : k <= 25 ? 4 : 0) : (k <= 2 ? 9 : k <= 4 ? 3 : 0);
    var s = close + agg / 80 + tons.length * 3 + fives.length * 3 + (m.Result === 'W' ? 1 : 0), why = [];
    if (m.Result === 'T') why.push('A tie');
    else if (close) why.push((m.Result === 'W' ? 'Won ' : m.Result === 'L' ? 'Lost ' : '') + mg);
    if (tons.length) why.push(tons.length === 2 ? 'Twin hundreds' : tons.length > 2 ? tons.length + ' hundreds' : tons[0].Batter + '\u2019s ' + tons[0].Runs);
    if (fives.length) why.push(fives[0].Bowler + '\u2019s ' + fives[0].Wickets + '-' + fives[0].Runs);
    if (agg >= 450) why.push(agg + '-run game');
    out.push({ v: v, s: s, why: why.slice(0, 2).join(' \u00b7 ') });
  });
  return out.sort(function(a, b) { return b.s - a.s || (a.v.date < b.v.date ? 1 : -1); }).slice(0, n);
}
// ════ Overview: the Watch section (live stream when a home game is on, then the newest replays; the best games in the off-season) ════
function renderOvWatch() {
  var el = document.getElementById('ov-watch'); if (!el) return;
  if (!STREAMS.ready) { el.style.display = 'none'; return; }
  var lv = STREAMS.live, live = lv && lv.live && lv.id, vids = STREAMS.videos.slice(0, 4), best = null;
  if (!live) { try { if (_offSeason()) { best = _watchBest(4); if (best.length >= 2) vids = best.map(function(b) { return b.v; }); else best = null; } } catch (e) { best = null; } }
  if (!live && !vids.length) { el.style.display = 'none'; return; }
  var label = live ? (lv.team && lv.opponent ? lv.team + ' XI v ' + lv.opponent : (lv.title || 'Hessle CC')) : '';
  el.style.display = '';
  el.innerHTML = '<div class="table-header"><span class="table-title" id="ovWatchH">' + (live ? '<span class="live-dot" aria-hidden="true"></span>Watch live <span class="live-what">' + _esc(label) + '</span>' : 'Watch') + '</span>' +
      '<a href="#" class="ov-more" onclick="showPage(\'watch\');return false">All ' + (STREAMS.videos.length > 4 ? STREAMS.videos.length + ' ' : '') + 'streams &rarr;</a></div>' +
    (live ? '<div class="ov-wlive">' + _ytFrame(lv.id, label, false) + '</div>' : '<p class="ov-wnote">' + (best ? 'No cricket till the spring, so here are the best games we streamed: the closest finishes and the biggest performances.' : 'Home games are streamed live on YouTube. Catch up on the latest ones here.') + '</p>') +
    (vids.length ? (live ? '<div class="ov-wsub">Recent replays</div>' : '') + '<div class="wt-grid ov-wgrid">' + (best ? best.map(function(b) { return _wtCard(b.v, b.why); }) : vids.map(function(v) { return _wtCard(v); })).join('') + '</div>' : '');
}
(function() {
  // replay chips follow the latest results whenever they're drawn; the scorecard gets a "Watch the stream" button
  var _rlr2 = renderLatestResults;
  renderLatestResults = function() { var r = _rlr2.apply(this, arguments); try { addReplayChips(); } catch (e) {} return r; };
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
    LIVE_SCORES = rows.map(function(x) { return x.data; }).sort(function(a, b) { return XI_ORDER.indexOf(a.team) - XI_ORDER.indexOf(b.team); });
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
    (g.status !== 'result' ? '<button type="button" class="ls-follow" onclick="openAlertSettings(\'' + g.team + '\')">&#128276; Follow</button>' : '') + '</div></div>';
}
function renderLiveScores() {
  var html = LIVE_SCORES.length ? '<section class="ov-block ls-wrap" aria-label="Today’s scores"><div class="lr-head"><span class="lr-title">Today’s scores</span><span class="lr-record">From the scorers’ app, refreshed every minute</span></div><div class="lr-grid">' + LIVE_SCORES.map(_lsCard).join('') + '</div></section>' : '';
  ['ov-scores', 'watch-scores'].forEach(function(id) { var el = document.getElementById(id); if (el) el.innerHTML = html; });
  var wp = document.getElementById('page-watch');
  if (wp && wp.classList.contains('active') && typeof renderWatch === 'function') renderWatch();   // Watch decides between Hessle Live and the old live card / score cards
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function() { setTimeout(loadLiveScores, 1500); }); else setTimeout(loadLiveScores, 1500);


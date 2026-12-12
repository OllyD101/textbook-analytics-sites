// ════ YouTube streams: live now, replays, the player ════
// docs/videos.json (every stream, matched to its game) and docs/live.json (is the channel live?) come from
// pipeline/youtube.py. Both are optional: with neither, nothing stream-related shows.
var STREAMS = { videos: [], live: { live: false }, byGame: {}, ready: false };
function _loadStreams() {
  Promise.all([
    fetch('./videos.json', { cache: 'no-cache' }).then(function(r) { return r.ok ? r.json() : { videos: [] }; }).catch(function() { return { videos: [] }; }),
    fetch('./live.json', { cache: 'no-store' }).then(function(r) { return r.ok ? r.json() : { live: false }; }).catch(function() { return { live: false }; })
  ]).then(function(res) {
    STREAMS.videos = (res[0] && res[0].videos) || [];
    STREAMS.channel = res[0] && res[0].channel;
    var lv = res[1] || {};
    // a "live" flag older than 10 hours is stale (the checker stops in the evening): ignore it
    if (lv.live && lv.since && (Date.now() - Date.parse(lv.since)) > 10 * 3600 * 1000) lv = { live: false };
    STREAMS.live = lv;
    STREAMS.byGame = {};
    STREAMS.videos.forEach(function(v) { if (v.date && v.team) { var k = v.date + '|' + v.team; (STREAMS.byGame[k] = STREAMS.byGame[k] || []).push(v); } });
    STREAMS.ready = true;
    try { syncWatchLive(); } catch (e) {}
    try { renderLiveCard(); renderOvWatch(); addReplayChips(); var a = document.querySelector('.page.active'); if (a && a.id === 'page-watch') renderWatch(); } catch (e) {}
  });
}
// ── Phone bar: the Watch button pulses with a LIVE tag while a home game is streaming; live.json is re-checked every 2 minutes
function syncWatchLive() {
  var b = document.querySelector('#tabbar .tb-ctr'); if (!b) return;
  var on = !!(STREAMS.live && STREAMS.live.live);
  b.classList.toggle('live', on);
  b.setAttribute('aria-label', on ? 'Watch: live now' : 'Watch');
}
setInterval(function() {
  if (document.hidden || !STREAMS.ready) return;
  fetch('./live.json', { cache: 'no-store' }).then(function(r) { return r.ok ? r.json() : { live: false }; }).catch(function() { return null; }).then(function(lv) {
    if (!lv) return;
    if (lv.live && lv.since && (Date.now() - Date.parse(lv.since)) > 10 * 3600 * 1000) lv = { live: false };
    var changed = !!lv.live !== !!(STREAMS.live && STREAMS.live.live) || (lv.video_id || lv.id) !== (STREAMS.live && (STREAMS.live.video_id || STREAMS.live.id));
    STREAMS.live = lv; syncWatchLive();
    if (changed) { try { renderLiveCard(); renderOvWatch(); var a = document.querySelector('.page.active'); if (a && a.id === 'page-watch') renderWatch(); } catch (e) {} }
  });
}, 120000);
function streamFor(date, team) { var l = STREAMS.byGame[date + '|' + team]; return l && l[0]; }
function _ytEmbed(id, autoplay) { return 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) + '?rel=0&modestbranding=1&playsinline=1' + (autoplay ? '&autoplay=1' : ''); }
function _ytFrame(id, title, autoplay) {
  return '<div class="yt-frame"><iframe src="' + _ytEmbed(id, autoplay) + '" title="' + _esc(title || 'Hessle CC stream') + '" loading="lazy" ' +
    'allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>';
}
function _streamLabel(v) {
  if (v.team && v.opponent) return v.team + ' XI v ' + v.opponent;
  var t = (v.title || '').replace(/^Hessle\s+(CC|Cricket Club)\s+/i, ''); return t || 'Hessle CC stream';
}
function openStream(id, label) {
  var o = document.getElementById('ytOverlay');
  if (!o) {
    document.body.insertAdjacentHTML('beforeend', '<div id="ytOverlay" class="yt-overlay" role="dialog" aria-modal="true" aria-label="Stream"><div class="yt-box"><div class="yt-head"><b id="ytTitle"></b><button type="button" class="yt-close" aria-label="Close" onclick="closeStream()">&times;</button></div><div id="ytBody"></div><a id="ytOut" class="ov-more" target="_blank" rel="noopener">Open on YouTube &rarr;</a></div></div>');
    o = document.getElementById('ytOverlay');
    o.addEventListener('click', function(e) { if (e.target === o) closeStream(); });
    document.addEventListener('keydown', function(e) { if (e.key === 'Escape' && o.classList.contains('on')) closeStream(); });
  }
  document.getElementById('ytTitle').textContent = label || 'Hessle CC stream';
  document.getElementById('ytBody').innerHTML = _ytFrame(id, label, true);
  document.getElementById('ytOut').href = 'https://www.youtube.com/watch?v=' + encodeURIComponent(id);
  o.classList.add('on'); document.body.style.overflow = 'hidden';
}
function closeStream() { var o = document.getElementById('ytOverlay'); if (!o) return; o.classList.remove('on'); document.getElementById('ytBody').innerHTML = ''; document.body.style.overflow = ''; }
function renderLiveCard() {
  var el = document.getElementById('ov-live'); if (!el) return;
  var ow = document.getElementById('ov-watch'); if (ow && !ow.closest('[hidden]')) { el.innerHTML = ''; return; }   // only when the old Watch section is on show
  var lv = STREAMS.live;
  if (!lv || !lv.live || !lv.id) { el.innerHTML = ''; return; }
  var label = lv.team && lv.opponent ? lv.team + ' XI v ' + lv.opponent : (lv.title || 'Hessle CC');
  el.innerHTML = '<section class="table-card ov-block live-card" aria-label="Live stream"><div class="table-header"><span class="table-title"><span class="live-dot" aria-hidden="true"></span>LIVE <span class="live-what">' + _esc(label) + '</span></span>' +
    '<a href="#" class="ov-more" onclick="showPage(\'watch\');return false">Watch page &rarr;</a></div>' + _ytFrame(lv.id, label, false) + '</section>';
}
function addReplayChips() {
  if (!STREAMS.ready) return;
  document.querySelectorAll('#latest-results-card .lr-row').forEach(function(r) {
    var v = streamFor(r.dataset.date, r.dataset.team); if (!v || r.querySelector('.lr-watch')) return;
    var top = r.querySelector('.lr-top'); if (!top) return;
    top.insertAdjacentHTML('beforeend', '<button type="button" class="lr-watch" aria-label="Watch the stream of this game">&#9654; Replay</button>');
    top.querySelector('.lr-watch').addEventListener('click', function(e) { e.stopPropagation(); openStream(v.id, _streamLabel(v)); });
  });
}
var _watchXI = 'all', _watchShown = 24;
function renderWatch() {
  var lv = STREAMS.live, live = document.getElementById('watch-live'), grid = document.getElementById('watch-grid');
  if (!grid) return;
  if (STREAMS.channel) document.getElementById('wt-channel').href = 'https://www.youtube.com/channel/' + encodeURIComponent(STREAMS.channel);
  var hl = typeof hlRender === 'function' && hlRender();   // Hessle Live owns the top of the page on a game day (its stream is in there)
  var on = lv && lv.live && lv.id, what = on ? (lv.team && lv.opponent ? lv.team + ' XI v ' + lv.opponent : (lv.title || '')) : '';
  // like #hl-stream: only rebuilt when what it shows changes, so the minute-by-minute refresh never restarts the video
  var sig = hl && !(on && !hlGames().some(hlStreamFor)) ? 'hl' : on ? 'live|' + lv.id + '|' + what + '|' + (lv.title || '') : 'off';
  if (live.getAttribute('data-sig') !== sig) {
    live.setAttribute('data-sig', sig);
    live.innerHTML = sig === 'hl' ? '' : on
      ? '<section class="table-card live-card"><div class="table-header"><span class="table-title"><span class="live-dot" aria-hidden="true"></span>LIVE <span class="live-what">' + _esc(what) + '</span></span></div>' + _ytFrame(lv.id, lv.title, false) + '</section>'
      : '<div class="wt-off"><b>Nothing live right now.</b> When a home game is being streamed it plays here, and anyone with result alerts on gets a "Live now" notification.</div>';
  }
  if (hl) { var ws = document.getElementById('watch-scores'); if (ws) ws.innerHTML = ''; }
  var vids = STREAMS.videos.slice();
  var xis = XI_ORDER.filter(function(x) { return vids.some(function(v) { return v.team === x; }); });
  document.querySelector('.wt-xis').innerHTML = ['all'].concat(xis).map(function(x) {
    return '<button type="button" class="tab' + (x === _watchXI ? ' active' : '') + '" onclick="_watchXI=\'' + x + '\';_watchShown=24;renderWatch()">' + (x === 'all' ? 'All' : x + ' XI') + '</button>';
  }).join('');
  if (_watchXI !== 'all') vids = vids.filter(function(v) { return v.team === _watchXI; });
  if (!vids.length) { grid.innerHTML = '<p class="ov-empty">No streams yet. They’ll appear here after the first streamed game.</p>'; document.getElementById('watch-more').innerHTML = ''; return; }
  grid.innerHTML = vids.slice(0, _watchShown).map(function(v) { return _wtCard(v); }).join('');
  document.getElementById('watch-more').innerHTML = vids.length > _watchShown ? '<button type="button" class="wt-morebtn" onclick="_watchShown+=24;renderWatch()">Show more (' + (vids.length - _watchShown) + ')</button>' : '';
}
function _wtCard(v, why) {
    var m = v.date && v.team ? CRICKET_DATA.matches.find(function(x) { return x.Date === v.date && x.Team === v.team && x.Opponent === v.opponent; }) : null;
    var res = m ? (m.Result === 'W' ? '<span class="wt-res w">Won</span>' : m.Result === 'L' ? '<span class="wt-res l">Lost</span>' : '<span class="wt-res">' + ({ D: 'Drawn', T: 'Tied', A: 'Abandoned', C: 'Cancelled' }[m.Result] || _esc(m.Result || '')) + '</span>') : '';
    var when = v.date ? _shortDate(v.date) : (v.start || v.published || '').slice(0, 10) ? _shortDate((v.start || v.published).slice(0, 10)) : '';
    return '<button type="button" class="wt-card" onclick="openStream(' + _esc(JSON.stringify(v.id)) + ',' + _esc(JSON.stringify(_streamLabel(v))) + ')">' +
      '<span class="wt-thumb"><img src="https://i.ytimg.com/vi/' + encodeURIComponent(v.id) + '/mqdefault.jpg" alt="" loading="lazy" width="320" height="180"><span class="wt-play" aria-hidden="true">&#9654;</span></span>' +
      '<span class="wt-meta">' + (v.team ? '<span class="badge badge-' + xiClass(v.team) + '">' + v.team + '</span>' : '') + res + '<span class="wt-when">' + _esc(when) + '</span></span>' +
      '<span class="wt-title">' + _esc(_streamLabel(v)) + '</span>' +
      (m && typeof m['Runs Scored'] === 'number' ? '<span class="wt-score">Hessle ' + m['Runs Scored'] + (m['Wickets Lost'] === 10 ? '' : '/' + m['Wickets Lost']) + ' · ' + _esc(m.Opponent) + ' ' + m['Runs Conceded'] + (m['Wickets Taken'] === 10 ? '' : '/' + m['Wickets Taken']) + '</span>' : '') +
      (why ? '<span class="wt-why">' + _esc(why) + '</span>' : '') +
    '</button>';
}

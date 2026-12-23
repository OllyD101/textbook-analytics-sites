// ════ League live scores: every game in Hessle's divisions on match days (Supabase live_scores, keys "L|<id>", saved
// every few minutes by pipeline/league_live.py). Shown on Watch › Around the league and at the top of League › Results. ════
var LG_LIVE = [], _lglTimer = null, _lglAt = 0, LGL = { xi: '' };
// UK date and time (start times and match days are the league's, whatever the viewer's own time zone)
function _lgUK() {
  var p = {}; try { new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).forEach(function(x) { p[x.type] = x.value; }); } catch (e) {}
  if (!p.year) { var d = new Date(); p = { year: String(d.getFullYear()), month: ('0' + (d.getMonth() + 1)).slice(-2), day: ('0' + d.getDate()).slice(-2), hour: ('0' + d.getHours()).slice(-2), minute: ('0' + d.getMinutes()).slice(-2) }; }
  return { date: p.year + '-' + p.month + '-' + p.day, hm: p.hour + ':' + p.minute };
}
function _lgToday() { return _lgUK().date; }
// is anything on screen using them? (they're the biggest live request, so no refreshing behind other pages)
function _lglOn() { var p = document.querySelector('.page.active'), d = document.getElementById('lgc'); return !document.hidden && ((p && (p.id === 'page-watch' || p.id === 'page-league')) || !!(d && d.open)); }
function lgLiveCatchUp() { if (_lglOn() && Date.now() - _lglAt > 60000 && LG_LIVE.some(function(g) { return g.status !== 'result'; })) loadLeagueLive(); }   // on opening Watch or League
async function loadLeagueLive() {
  if (!SITE_CONFIG.supabaseUrl || !SITE_CONFIG.supabaseKey) return;
  _lglAt = Date.now();
  try {
    var r = await fetch(SITE_CONFIG.supabaseUrl + '/rest/v1/live_scores?select=data,updated_at&updated_at=gte.' + encodeURIComponent(_todayStartIso()) + '&game_key=like.' + encodeURIComponent('L|*') + '&order=game_key.asc',
      { headers: { apikey: SITE_CONFIG.supabaseKey, Authorization: 'Bearer ' + SITE_CONFIG.supabaseKey }, cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    var today = _lgToday();
    LG_LIVE = (await r.json()).map(function(x) { return _liveClean(x.data); }).filter(function(g) { return g && g.date === today && g.teams && g.key; });
  } catch (e) { if (LG_LIVE.length) { clearTimeout(_lglTimer); _lglTimer = setTimeout(loadLeagueLive, 60000); } return; }   // a failed check: try again next minute
  renderLeagueLive();
  clearTimeout(_lglTimer);   // every minute while a game is unfinished and Watch, League or a live scorecard is on screen
  if (LG_LIVE.some(function(g) { return g.status !== 'result'; })) _lglTimer = setTimeout(function again() { if (!_lglOn()) { _lglTimer = setTimeout(again, 60000); return; } loadLeagueLive(); }, 60000);
}
var _LGL_ORDER = { live: 0, 'innings break': 1, 'not started': 2, result: 3 };
function lgLiveGames(xi) {
  return LG_LIVE.filter(function(g) { return !xi || g.xi === xi; }).sort(function(a, b) {
    var ha = lgIsHessle(a.teams[a.h]) || lgIsHessle(a.teams[a.a]), hb = lgIsHessle(b.teams[b.h]) || lgIsHessle(b.teams[b.a]);
    return (hb - ha) || ((_LGL_ORDER[a.status] || 0) - (_LGL_ORDER[b.status] || 0)) || ((a.start || '') < (b.start || '') ? -1 : 1);
  });
}
function _lgLiveG(g) { return Object.assign({}, g, { d: g.date }); }   // the league files' game shape, for the shared card and sheet
function _lgOv(b) { return Math.floor(b / 6) + (b % 6 ? '.' + (b % 6) : ''); }
// The status line: "Beverley need 117 from 18.2 overs", "Innings break", the result, or the start time
function lgLiveLine(g) {
  var T = g.teams, sh = function(id) { return _esc(lgShort(T[id] || '', T)); };
  if (g.status === 'result') return _lgResLine(_lgLiveG(g), { teams: T }, lgResult(_lgLiveG(g), T));
  if (g.status === 'innings break') return 'Innings break' + (g.inn[0] && g.inn[0].r != null ? ' · ' + sh(g.inn[0].t === g.h ? g.a : g.h) + ' need ' + (g.inn[0].r + 1) + ' to win' : '');
  if (g.status === 'live') {
    if (g.chase) return sh(g.chase.batting) + ' need <b>' + g.chase.need + '</b>' + (g.chase.balls_left != null ? ' from ' + _lgOv(g.chase.balls_left) + ' overs' : '');
    var cur = g.inn[g.inn.length - 1]; return cur ? sh(cur.t) + ' batting · ' + _esc(String(cur.o || '0').replace(/\.0$/, '')) + ' overs' : 'Under way';
  }
  var hm = _lgUK().hm;
  return g.start && hm < g.start ? 'Starts ' + _esc(g.start) : 'No live score: this game isn’t being scored live on Play-Cricket';
}
var _LGL_TAG = '<span class="lgl-live"><span aria-hidden="true"></span>LIVE</span>';
function _lgLiveTag(g) { return g.status === 'live' || g.status === 'innings break' ? _LGL_TAG : g.status === 'result' ? '<span class="lgl-fin">FINISHED</span>' : ''; }
function _lgLiveCard(g) {
  var T = g.teams, G = _lgLiveG(g), r = g.status === 'result' ? lgResult(G, T) : { win: null };
  var first = (g.inn || [])[0], order = first && first.t === g.a ? ['a', 'h'] : ['h', 'a'];
  var bat = (g.status === 'live' && g.inn.length) ? g.inn[g.inn.length - 1].t : '';
  var me = lgIsHessle(T[g.h]) || lgIsHessle(T[g.a]), card = (g.inn || []).length > 0;
  var row = function(s) {
    var n = T[g[s]] || '', nm = _esc(lgShort(n, T));
    return '<div class="lgr-t">' + _lgBadge(n) + '<span class="lgr-n">' + (r.win === s ? '<b>' + nm + '</b>' : nm) + (bat === g[s] ? '<span class="lgl-bat" title="Batting"><span class="sr-only">batting</span></span>' : '') + '</span><b class="lgr-s">' + (card ? _lgScore(G, s) : '') + '</b></div>';
  };
  var k = String(g.key).replace(/[^A-Za-z0-9|]/g, '');
  return '<div class="lgr-g lgl-g' + (me ? ' me' : '') + (card ? ' tap' : '') + '"' + (card ? ' onclick="lgOpenLiveCard(\'' + k + '\',this.querySelector(\'.lgr-sc\'))"' : '') + '>' + row(order[0]) + row(order[1]) +
    (typeof wcLeagueBar === 'function' ? wcLeagueBar(g) : '') +
    '<div class="lgr-f"><span>' + _lgLiveTag(g) + lgLiveLine(g) + '</span>' + (card ? '<button type="button" class="lgr-sc" onclick="event.stopPropagation();lgOpenLiveCard(\'' + k + '\',this)">Scorecard</button>' : '') + '</div>' +
    (g.status !== 'result' && g.updated && card ? '<div class="lgl-ago">Updated ' + _ago(g.updated) + '</div>' : '') + '</div>';
}
function lgOpenLiveCard(key, btn) {
  var g = LG_LIVE.filter(function(q) { return q.key === key; })[0]; if (!g) return;
  var d0 = document.getElementById('lgc'), d = _lgcDialog(); d.setAttribute('aria-label', 'Scorecard');
  if (!(d0 && d0.open)) { _LGC.from = btn || document.activeElement; _LGC.fromKey = key; }
  _LGC.g = _lgLiveG(g); _LGC.f = { teams: g.teams, division_name: g.div, season: String(g.date).slice(0, 4) }; _LGC.live = g; _LGC.back = null;
  _LGC.i = Math.max(0, (g.inn || []).length - 1);   // open on the innings in play
  _lgcDraw();
  if (!d.open) { try { d.showModal(); } catch (e) { d.setAttribute('open', ''); } }
  var x = d.querySelector('.lgc-x'); if (x) x.focus();
}
// Watch › Around the league: the chosen XI's division, without Hessle's own game (it's shown above)
function _lgWatchHTML() {
  if (!LG_LIVE.length) return '';
  var xis = XI_ORDER.filter(function(x) { return LG_LIVE.some(function(g) { return g.xi === x; }); });
  if (xis.indexOf(LGL.xi) === -1) LGL.xi = xis[0];
  var gs = lgLiveGames(LGL.xi), others = gs.filter(function(g) { return !(lgIsHessle(g.teams[g.h]) || lgIsHessle(g.teams[g.a])); });
  var div = (gs[0] && gs[0].div) || '';
  return '<section class="lgl-watch" aria-label="Around the league"><div class="lgl-head"><h2>Around the league</h2><button type="button" class="lgx-all" onclick="lgLiveToResults()">All results</button></div>' +
    '<div class="lgx-xis" role="group" aria-label="Division">' + xis.map(function(x) { var n = LG_LIVE.filter(function(g) { return g.xi === x && !(lgIsHessle(g.teams[g.h]) || lgIsHessle(g.teams[g.a])); }).length; return '<button type="button" class="' + (x === LGL.xi ? 'on' : '') + '" aria-pressed="' + (x === LGL.xi) + '" onclick="LGL.xi=\'' + x + '\';renderLeagueLive()">' + x + ' XI · ' + n + '</button>'; }).join('') + '</div>' +
    '<p class="lgl-div">' + _esc(div) + (div ? ' · ' : '') + others.length + ' other game' + (others.length === 1 ? '' : 's') + ' today</p>' +
    (others.length ? others.map(_lgLiveCard).join('') : '<div class="lgx-empty"><p>No other games in this division today.</p></div>') +
    (typeof _lgProjHTML === 'function' ? _lgProjHTML(LGL.xi) : '') + '</section>';
}
function lgLiveToResults() { LG.y = String(new Date().getFullYear()); LG.m = LGL.xi || LG.m; LG.club = ''; LG.picked = true; showPage('league'); lgSetTab('results'); window.scrollTo(0, 0); }
// League › Results: today's games for the chosen XI (and club), above the rest
function _lgResultsLiveHTML() {
  if (LG.t !== 'results' || String(LG.y) !== String(new Date().getFullYear())) return '';
  var gs = lgLiveGames(LG.m).filter(function(g) { return !LG.club || [g.h, g.a].some(function(id) { return _crestKey(lgClubOf(g.teams[id])) === LG.club; }); });
  if (!gs.length) return '';
  var live = gs.some(function(g) { return g.status === 'live' || g.status === 'innings break'; });
  return '<h3 class="lgr-day lgl-today">Today · ' + _esc(_lgDay(_lgToday())) + (live ? ' ' + _LGL_TAG : '') + '</h3>' + gs.map(_lgLiveCard).join('');
}
function renderLeagueLive() {
  var fa = document.activeElement, fk = fa && fa.closest && fa.closest('#watch-league, #lg-live') ? fa.getAttribute('onclick') : '';   // the minute's refresh keeps keyboard focus
  var w = document.getElementById('watch-league'); if (w) w.innerHTML = _lgWatchHTML();
  var r = document.getElementById('lg-live'); if (r) r.innerHTML = _lgResultsLiveHTML();
  if (fk) { var nb = [].slice.call(document.querySelectorAll('#watch-league [onclick], #lg-live [onclick]')).filter(function(x) { return x.getAttribute('onclick') === fk; })[0]; if (nb) nb.focus(); }
  var d = document.getElementById('lgc');   // an open live scorecard moves with the score
  if (d && d.open && _LGC.live) {
    var g = LG_LIVE.filter(function(q) { return q.key === _LGC.live.key; })[0];
    if (g) {   // redrawn in place: the reader's scroll position and focus stay where they were
      var sh = d.querySelector('.lgc-sheet'), top = sh ? sh.scrollTop : 0, af = document.activeElement, fs = '';
      if (af && d.contains(af)) { var all = [].slice.call(d.querySelectorAll('button')); fs = all.indexOf(af); }
      var i = _LGC.i; _LGC.g = _lgLiveG(g); _LGC.live = g; _LGC.i = i; _lgcDraw();
      var ns = d.querySelector('.lgc-sheet'); if (ns) ns.scrollTop = top;
      if (fs !== '' && fs >= 0) { var nb2 = d.querySelectorAll('button')[fs]; if (nb2) nb2.focus({ preventScroll: true }); }
    }
  }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function() { setTimeout(loadLeagueLive, 1800); }); else setTimeout(loadLeagueLive, 1800);
onPageShown(function() { lgLiveCatchUp(); });

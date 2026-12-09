// ════ League tables: all three XIs side by side; open one for results against each side and its finishes over the years ════
var LG = { y: '', xi: '', m: '1st' };
function _lgXIs() { return ['1st', '2nd'].concat(Object.keys(LEAGUE_TABLES).sort(function(a, b) { return ((XI_ORDER.indexOf(a) + 1) || 99) - ((XI_ORDER.indexOf(b) + 1) || 99); })); }
function _lgCur() { return _lgXIs().reduce(function(a, x) { var y = leagueCurrentYear(x); return y > a ? y : a; }, ''); }
function _lgRows(xi, y) {
  if (y && y !== leagueCurrentYear(xi)) { var t = (LEAGUE_HISTORY[y] || {})[xi]; return t && t.rows ? t.rows : []; }
  return (xi === '1st' ? LEAGUE_TABLE : xi === '2nd' ? LEAGUE_TABLE_2ND : LEAGUE_TABLES[xi]) || [];
}
function _lgLive(xi, y) { return !y || y === leagueCurrentYear(xi); }   // zones only for the current season (past rules varied)
function _lgPromo(xi) { return xi === '1st' ? PROMO_SPOTS : PROMO_SPOTS_2ND; }
function _lgZone(xi, y, pos, n) { if (!_lgLive(xi, y)) return ''; if (pos <= _lgPromo(xi)) return 'up'; if (xi === '1st' && pos > n - RELG_SPOTS) return 'down'; return ''; }
function _lgName(r) { return r.isHessle ? 'Hessle' : (r.short || r.team); }
function _lgCrest(r) { return '<span class="lg-cr">' + (r.isHessle ? '<span class="crest"><img src="logo.png" alt=""></span>' : (crestHTML(r.team) || '<span class="lg-nocr"></span>')) + '</span>'; }
function _lgOrd(n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
function _lgNrr(v) { return v == null ? '–' : (v >= 0 ? '+' : '') + Number(v).toFixed(2); }
function _lgPts(g) { return g + ' pt' + (g === 1 ? '' : 's'); }
function _lgSub(xi, rows) {
  var h = rows.find(function(r) { return r.isHessle; }); if (!h) return '';
  var i = rows.indexOf(h), n = rows.length, p = h.pos;
  if (p === 1) return rows[1] ? 'Top of the table · ' + _lgPts(h.pts - rows[1].pts) + ' clear' : 'Top of the table';
  if (p <= _lgPromo(xi) && rows[_lgPromo(xi)]) return 'Promotion place · ' + _lgPts(h.pts - rows[_lgPromo(xi)].pts) + ' clear of ' + _lgOrd(_lgPromo(xi) + 1);
  var s = _lgPts(rows[i - 1].pts - h.pts) + ' behind ' + _lgOrd(p - 1);
  if (xi === '1st') s += ' · ' + (rows[0].pts - h.pts) + ' off the top';
  else if (rows[i + 1]) s += ' · ' + (h.pts - rows[i + 1].pts) + ' clear of ' + _lgOrd(p + 1);
  return s;
}
function _lgPPG(rows) { return rows.some(function(r, i) { return i && r.pts > rows[i - 1].pts; }); }
function _lgKey(n) { return String(n || '').toLowerCase().replace(/sutton-on-hull/, 'sutton').replace(/\s+cc$/, '').replace(/[^a-z0-9]/g, ''); }
function _lgH2H(xi, y) {   // this XI's results that season, by opponent
  var o = {};
  CRICKET_DATA.matches.filter(function(m) { return m.Team === xi && String(m.Date).slice(0, 4) === y; }).sort(function(a, b) { return a.Date < b.Date ? -1 : 1; })
    .forEach(function(m) { (o[_lgKey(m.Opponent)] = o[_lgKey(m.Opponent)] || []).push(m); });
  return o;
}
function _lgChips(ms) {
  if (!ms || !ms.length) return '<span class="lg-none">–</span>';
  return '<span class="lg-chips">' + ms.map(function(m) {
    var r = m.Result === 'W' ? 'W' : m.Result === 'L' ? 'L' : 'D';
    return '<button type="button" class="lg-chip ' + r + '" title="' + _esc(_shortDate(m.Date) + ' · ' + m['Home/Away'] + ' · ' + _mcMargin(m)) + '" onclick="event.stopPropagation();openMatchCentre(\'' + m.Date + '\',\'' + m.Team + '\',\'' + _stQ(m.Opponent) + '\')">' + r + '</button>';
  }).join('') + '</span>';
}
function _lgLines(xi, y, r, n, compact) {
  if (!_lgLive(xi, y)) return '';
  if (r.pos === _lgPromo(xi) + 1) return '<div class="lg-line up"><span></span>' + (compact ? 'PROMOTION' : 'PROMOTION PLACES ABOVE') + '<span></span></div>';
  if (xi === '1st' && r.pos === n - RELG_SPOTS + 1) return '<div class="lg-line down"><span></span>RELEGATION<span></span></div>';
  return '';
}
function lgSetY(y) { LG.y = y; renderLg(); }
function lgOpen(xi) { LG.xi = xi; LG.m = xi; try { updateURL({ lgxi: xi }); } catch (e) {} renderLg(); window.scrollTo(0, 0); }
function lgBack() { LG.xi = ''; try { updateURL({ lgxi: null }); } catch (e) {} renderLg(); window.scrollTo(0, 0); }
function lgPick(xi) { LG.m = xi; renderLg(); }
function _lgYears() {
  var ys = {}; _lgXIs().forEach(function(x) { var c = leagueCurrentYear(x); if (c) ys[c] = 1; });
  Object.keys(LEAGUE_HISTORY).forEach(function(y) { ys[y] = 1; });
  return Object.keys(ys).sort().reverse();
}
function _lgYearCtl() {
  var ys = _lgYears(), y = LG.y, top = ys.slice(0, 3);
  return '<div class="lg-years"><div class="st-seg">' + top.map(function(v) { return '<button type="button" class="' + (v === y ? 'on' : '') + '" onclick="lgSetY(\'' + v + '\')">' + v + '</button>'; }).join('') + '</div>' +
    (ys.length > 3 ? '<select class="st-sel" aria-label="Earlier seasons" onchange="lgSetY(this.value)"><option value="">Earlier</option>' + ys.slice(3).map(function(v) { return '<option' + (v === y ? ' selected' : '') + '>' + v + '</option>'; }).join('') + '</select>' : '') + '</div>';
}
function renderLg() {
  var el = document.getElementById('lg'); if (!el) return;
  if (!LG.y) LG.y = _lgCur();
  if (!LG.xi && !renderLg.done) { renderLg.done = 1; var q = (typeof getURLParam === 'function') && getURLParam('lgxi'); if (q && _lgXIs().indexOf(q) !== -1) LG.xi = q; }
  if (LG.xi) return _lgDetail(el);
  var y = LG.y, xis = _lgXIs().filter(function(x) { return _lgRows(x, y).length; });
  if (xis.indexOf(LG.m) === -1) LG.m = xis[0];
  var cards = '<div class="lg-cards">' + xis.map(function(x) {
    var rows = _lgRows(x, y), h = rows.find(function(r) { return r.isHessle; }) || {};
    return '<button type="button" class="lg-pick' + (x === LG.m ? ' on' : '') + '" onclick="lgPick(\'' + x + '\')"><span class="st-xi x' + x + '">' + x + ' XI</span><b class="st-big">' + (h.pos ? _lgOrd(h.pos) : '–') + '</b><small>of ' + rows.length + (h.pts != null ? ' · ' + h.pts + ' pts' : '') + '</small></button>';
  }).join('') + '</div>';
  var cols = xis.map(function(x) {
    var rows = _lgRows(x, y), n = rows.length, h = rows.find(function(r) { return r.isHessle; }) || {};
    var body = rows.map(function(r) {
      var z = _lgZone(x, y, r.pos, n);
      return _lgLines(x, y, r, n, true) + '<div class="lg-r' + (r.isHessle ? ' me' : '') + '"><b class="lg-pos ' + z + '">' + r.pos + '</b><span class="lg-team">' + _lgCrest(r) + '<span>' + _esc(_lgName(r)) + '</span></span><span>' + r.P + '</span><span>' + r.W + '</span><span>' + r.L + '</span><b class="lg-pts">' + r.pts + '</b></div>';
    }).join('');
    return '<section class="lg-col' + (x === LG.m ? ' on' : '') + '"><button type="button" class="lg-top" onclick="lgOpen(\'' + x + '\')"><span class="lg-top-l"><span class="st-xi x' + x + '">' + x.toUpperCase() + ' XI</span><span class="lg-big"><b class="st-big">' + (h.pos ? _lgOrd(h.pos) : '–') + '</b><small>of ' + n + '</small></span></span>' +
      '<span class="lg-top-r"><b class="st-big">' + (h.pts != null ? h.pts : '–') + '</b><small>points</small></span></button>' +
      '<div class="lg-sub' + (h.pos && h.pos <= _lgPromo(x) && _lgLive(x, y) ? ' up' : '') + '">' + _lgSub(x, rows) + '</div>' +
      '<div class="lg-r lg-h"><span>#</span><span>Team</span><span>P</span><span>W</span><span>L</span><span>Pts</span></div>' + body +
      (_lgPPG(rows) ? '<div class="lg-note">Ranked on points per game: sides played different numbers of games.</div>' : '') +
      '<div class="lg-foot">' + _stLink('Full table, results and history', 'lgOpen(\'' + x + '\')') + '</div></section>';
  }).join('');
  var live = xis.some(function(x) { return _lgLive(x, y); });
  el.innerHTML = '<div class="lg-head"><p>' + (live ? _esc(leagueSeasonLabel('1st').replace(/^Final Standing/, 'Final standings').replace(/^Standing/, 'Standings')) : 'Final standings, ' + y) + ' · all ' + _stWord(xis.length).toLowerCase() + ' XIs</p>' + _lgYearCtl() + '</div>' + cards + '<div class="lg-grid">' + cols + '</div>';
}
function _lgHistory(xi) {
  var ys = Object.keys(LEAGUE_HISTORY).sort(), pts = [];
  ys.forEach(function(y) { var t = LEAGUE_HISTORY[y][xi], h = t && t.rows && t.rows.find(function(r) { return r.isHessle; }); pts.push(h ? { y: y, p: h.pos, n: t.rows.length } : { y: y }); });
  var have = pts.filter(function(p) { return p.p; }); if (!have.length) return '';
  var mx = Math.max.apply(null, have.map(function(p) { return p.n; }));
  var bars = pts.map(function(p) {
    if (!p.p) return '<div class="lg-hb"><small>' + p.y.slice(2) + '</small></div>';
    var cls = p.p <= 2 ? 'up' : (xi === '1st' && p.p > p.n - 2) ? 'down' : p.y === LG.y ? 'cur' : '';
    return '<button type="button" class="lg-hb" title="' + _lgOrd(p.p) + ' of ' + p.n + ' in ' + p.y + '" onclick="lgSetY(\'' + p.y + '\')"><span>' + p.p + '</span><i class="' + cls + '" style="height:' + Math.round((p.n - p.p + 1) / mx * 140) + 'px"></i><small>' + p.y.slice(2) + '</small></button>';
  }).join('');
  var best = have.slice().sort(function(a, b) { return a.p - b.p || b.y - a.y; })[0];
  return '<section class="st-card"><h3>Where we finished, ' + pts[0].y + '–' + pts[pts.length - 1].y + '</h3><div class="lg-hist">' + bars + '</div><div class="lg-key"><span><i class="up"></i>Top two</span>' + (xi === '1st' ? '<span><i class="down"></i>Bottom two</span>' : '') + '<span>Taller = higher finish · tap a season</span></div>' +
    '<div class="lg-best"><span class="st-logo"><img src="logo.png" alt=""></span><span><small>Best finish</small><b>' + _lgOrd(best.p) + ' of ' + best.n + ' in ' + best.y + '</b></span></div></section>';
}
function _lgDetail(el) {
  var xi = LG.xi, y = LG.y, rows = _lgRows(xi, y), n = rows.length;
  if (!n) { y = LG.y = leagueCurrentYear(xi); rows = _lgRows(xi, y); n = rows.length; }
  var h = rows.find(function(r) { return r.isHessle; }) || {}, i = rows.indexOf(h), hh = _lgH2H(xi, y), mx = rows.length ? rows[0].pts : 1;
  rows.forEach(function(r) { if (r.pts > mx) mx = r.pts; });
  var tabs = '<div class="lg-tabs">' + _lgXIs().map(function(x) { var r = _lgRows(x, y).find(function(q) { return q.isHessle; }); return '<button type="button" class="' + (x === xi ? 'on' : '') + '" onclick="lgOpen(\'' + x + '\')">' + x + ' XI' + (r ? ' <span>· ' + _lgOrd(r.pos) + '</span>' : '') + '</button>'; }).join('') + '</div>';
  var title, sub = '';
  if (h.pos === 1) title = 'Champions, ' + _stWord(rows[1] ? h.pts - rows[1].pts : 0).toLowerCase() + ' points clear';
  else if (h.pos && h.pos <= _lgPromo(xi) && _lgLive(xi, y)) title = _lgOrd(h.pos) + ' of ' + n + ', a promotion place';
  else if (h.pos) { var g = rows[i - 1].pts - h.pts; title = _lgOrd(h.pos) + ' of ' + n + ', ' + _stWord(g).toLowerCase() + ' point' + (g === 1 ? '' : 's') + ' off ' + (h.pos - 1 === 3 ? 'the podium' : _lgOrd(h.pos - 1)); }
  else title = 'No table for this season';
  var beat = [], lost = [];
  rows.slice(0, Math.max(i, 0)).forEach(function(r) { var ms = hh[_lgKey(r.team)]; if (!ms || !ms.length) return; if (ms.every(function(m) { return m.Result === 'W'; })) beat.push(r); if (ms.every(function(m) { return m.Result === 'L'; })) lost.push(r); });
  var names = function(a) { return a.map(function(r) { return _esc(_lgName(r)); }).join(a.length > 2 ? ', ' : ' and ').replace(/, ([^,]*)$/, ' and $1'); };
  var places = function(a) { return a.map(function(r) { return _lgOrd(r.pos); }).join(a.length > 2 ? ', ' : ' and ').replace(/, ([^,]*)$/, ' and $1'); };
  if (beat.length) sub += 'Won every game against ' + names(beat) + ', ' + (beat.length > 1 ? 'the sides in ' : 'who finished ') + places(beat) + '. ';
  if (lost.length) sub += names(lost) + (lost.length > 1 ? ' won' : ' won') + ' every game against us. ';
  if (!sub && h.W != null) sub = h.W + ' won, ' + h.L + ' lost' + (h.T ? ', ' + h.T + ' tied' : '') + '. ';
  var nrrRank = rows.filter(function(r) { return (r.nrr || 0) > (h.nrr || 0); }).length + 1;
  var gapK = h.pos > 1 ? _stKpi('Behind ' + _lgOrd(h.pos - 1), _lgPts(rows[i - 1].pts - h.pts), _esc(_lgName(rows[i - 1]))) : (rows[1] ? _stKpi('Clear at the top', _lgPts(h.pts - rows[1].pts), 'over ' + _esc(_lgName(rows[1]))) : '');
  var hero = '<section class="st-hero lg-hero"><div class="st-hero-l"><div class="st-eye">' + xi.toUpperCase() + ' XI · ' + (_lgLive(xi, y) ? _esc(leagueSeasonLabel(xi).replace(/^Final Standing, /, 'Final standings ')).toUpperCase() : 'FINAL STANDINGS ' + y) + '</div><h2>' + title + '</h2><p>' + sub + '</p></div>' +
    (h.pos ? '<div class="st-hero-r"><div class="st-kpis k3">' + _stKpi('Points', h.pts, h.W + ' won · ' + h.L + ' lost') + _stKpi('Net run rate', _lgNrr(h.nrr), _lgOrd(nrrRank) + ' best in the league') + gapK + '</div></div>' : '') + '</section>';
  var trs = rows.map(function(r) {
    var z = _lgZone(xi, y, r.pos, n);
    return _lgLines(xi, y, r, n, false) + '<div class="lg-r lg-full' + (r.isHessle ? ' me' : '') + '"><b class="lg-pos ' + z + '">' + r.pos + '</b><span class="lg-team">' + _lgCrest(r) + '<span><b>' + _esc(r.isHessle ? 'Hessle ' + xi + ' XI' : _lgName(r)) + '</b><small>' + r.W + 'W ' + r.L + 'L · NRR ' + _lgNrr(r.nrr) + '</small></span></span>' +
      '<span class="lg-d">' + r.P + '</span><span class="lg-d">' + r.W + '</span><span class="lg-d mu">' + (r.T || 0) + '</span><span class="lg-d">' + r.L + '</span><span class="lg-bar lg-d"><i style="width:' + (r.pts / mx * 100).toFixed(1) + '%"></i></span>' +
      '<b class="lg-pts">' + r.pts + '</b><span class="lg-d lg-nrr ' + ((r.nrr || 0) >= 0 ? 'pos' : 'neg') + '">' + _lgNrr(r.nrr) + '</span><span class="lg-h2h">' + (r.isHessle ? '<small class="lg-us">us</small>' : _lgChips(hh[_lgKey(r.team)])) + '</span></div>';
  }).join('');
  var table = '<section class="st-card lg-tbl"><h3>' + (_lgLive(xi, y) && !/^Final/.test(leagueSeasonLabel(xi)) ? 'Table' : 'Final table') + ' <small>Tap a result to open the match</small></h3><div class="lg-r lg-full lg-h"><span>#</span><span>Team</span><span class="lg-d">P</span><span class="lg-d">W</span><span class="lg-d">T</span><span class="lg-d">L</span><span class="lg-d"></span><span>Pts</span><span class="lg-d">NRR</span><span>Our results</span></div>' + trs +
    (_lgPPG(rows) ? '<div class="lg-note">Ranked on points per game: sides played different numbers of games.</div>' : '') + '</section>';
  el.innerHTML = '<div class="lg-head"><button type="button" class="lg-back" onclick="lgBack()">' + _stIco('<path d="M15 6l-6 6 6 6"/>', 16) + 'All three tables</button>' + _lgYearCtl() + '</div>' + tabs + hero +
    '<div class="lg-split">' + table + '<div>' + _lgHistory(xi) + '</div></div>';
}



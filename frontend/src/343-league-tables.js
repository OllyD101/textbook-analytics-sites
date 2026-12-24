// ════ League tables: all three XIs side by side; open one for results against each side and its finishes over the years ════
var LG = { y: '', xi: '', m: '1st', t: 'tables', req: 0, club: '' };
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
function _lgLines(xi, y, r, n, compact) {
  if (!_lgLive(xi, y)) return '';
  if (r.pos === _lgPromo(xi) + 1) return '<div class="lg-line up"><span></span>' + (compact ? 'PROMOTION' : 'PROMOTION PLACES ABOVE') + '<span></span></div>';
  if (xi === '1st' && r.pos === n - RELG_SPOTS + 1) return '<div class="lg-line down"><span></span>RELEGATION<span></span></div>';
  return '';
}
function lgSetY(y) { LG.y = y; LG.picked = true; LG.club = ''; LG.lim = 0; LG.q = ''; if (!LG.xi) _lgURL(); renderLg(); }
function lgOpen(xi) { LG.xi = xi; LG.m = xi; try { updateURL({ lgxi: xi }); } catch (e) {} renderLg(); window.scrollTo(0, 0); }
function lgBack() { LG.xi = ''; try { updateURL({ lgxi: null }); } catch (e) {} renderLg(); window.scrollTo(0, 0); }
function lgPick(xi) { LG.m = xi; LG.club = ''; LG.lim = 0; LG.q = ''; _lgURL(); renderLg(); }
function _lgYears() {
  var ys = {}; _lgXIs().forEach(function(x) { var c = leagueCurrentYear(x); if (c) ys[c] = 1; });
  Object.keys(LEAGUE_HISTORY).forEach(function(y) { ys[y] = 1; });
  return Object.keys(ys).sort().reverse();
}
function renderLg() {
  var el = document.getElementById('lg'); if (!el) return;
  if (!LG.y) LG.y = _lgStartY();
  if (!renderLg.done) {
    renderLg.done = 1;
    var q = getURLParam('lgxi'), t = getURLParam('lgt'), s = getURLParam('lgs'), x = getURLParam('lgx');
    if (['tables', 'results', 'leaders', 'preview'].indexOf(t) !== -1) LG.t = t;
    if (s && _lgYears().indexOf(s) !== -1) { LG.y = s; LG.picked = true; }
    if (x && _lgXIs().indexOf(x) !== -1) LG.m = x;
    if (q && _lgXIs().indexOf(q) !== -1) LG.xi = q;
  }
  if (LG.xi) return _lgFinishes(el);
  if (LG.t === 'preview' && !lgPreviewYear()) LG.t = 'tables';
  var y = LG.y, xis = _lgXIs().filter(function(x) { return _lgRows(x, y).length; });
  if (xis.indexOf(LG.m) === -1) LG.m = xis[0] || '1st';
  var req = ++LG.req;
  el.innerHTML = _lgHeader(xis) + '<div class="lgx-wrap"><div class="lgx-main"><div id="lg-live">' + (typeof _lgResultsLiveHTML === 'function' ? _lgResultsLiveHTML() : '') + '</div><div id="lg-body" role="tabpanel" aria-labelledby="lgtab-' + LG.t + '"></div></div><aside id="lg-side" aria-label="Latest results"></aside></div>';
  var yr = el.querySelector('.lgx-years'), on = yr && yr.querySelector('.on');
  if (on) yr.scrollLeft = Math.max(0, on.offsetLeft - yr.offsetLeft - (yr.clientWidth - on.offsetWidth) / 2);
  var body = document.getElementById('lg-body');
  if (LG.t === 'preview') _lgPreview(body, req);
  else if (LG.t === 'results' && typeof _lgResults === 'function') _lgResults(body, req);
  else if (LG.t === 'leaders' && typeof _lgLeaders === 'function') _lgLeaders(body, req);
  else _lgTables(body, req);
  if (LG.t !== 'tables' && LG.t !== 'preview') _lgSide(req);
}
// A season whose table has a team on fewer than three games has barely begun: the page opens on the one before
function _lgEarly(y) {   // by the 1st XI's table (or the first XI that has one); the middle team's games, so one withdrawn side doesn't hold it back
  var xi = _lgXIs().filter(function(x) { return _lgRows(x, y).length; })[0]; if (!xi) return false;
  var ps = _lgRows(xi, y).map(function(q) { return q.P || 0; }).sort(function(a, b) { return a - b; });
  return ps[Math.floor(ps.length / 2)] < 3;
}
function _lgFinished(y) { return _lgXIs().some(function(x) { return _lgRows(x, y).length && !_lgPre(x, y); }); }   // a season with games played
function _lgPre(xi, y) { var r = _lgRows(xi, y); return !!r.length && r.every(function(q) { return !q.P; }); }
function _lgStartY() {
  var ys = _lgYears(), s = ys[0]; LG.fb = '';
  if (s && ys[1] && _lgEarly(s)) { LG.fb = s; return ys[1]; }
  return s || _lgCur();
}
function _lgNote() {
  var fb = LG.fb; if (!fb || LG.picked || LG.y === fb) return '';
  var none = _lgXIs().every(function(x) { return !_lgRows(x, fb).length || _lgPre(x, fb); });
  return '<div class="lgx-note"><span>' + (none ? 'No ' + fb + ' results yet' : 'The ' + fb + ' season has only just begun') + ', so this shows ' + LG.y + '.</span><button type="button" onclick="lgSetY(\'' + fb + '\')">See ' + fb + '</button></div>';
}
function _lgURL() { try { updateURL({ lgt: LG.t, lgs: LG.y, lgx: LG.m, lgxi: null }); } catch (e) {} }
function lgSetTab(t) { LG.t = t; LG.xi = ''; _lgURL(); renderLg(); try { syncTabbar('league'); } catch (e) {} }
function _lgDiv(xi, y) { var t = _lgLive(xi, y) ? { division_name: LEAGUE_DIVS[xi] } : (LEAGUE_HISTORY[y] || {})[xi]; return (t && t.division_name) || lgIndexDiv(y, xi); }
function _lgHeader(xis) {
  var ys = _lgYears(), y = LG.y, xi = LG.m;
  var b = function(on, label, call, extra) { return '<button type="button" class="' + (on ? 'on' : '') + '" aria-pressed="' + on + '" onclick="' + call + '"' + (extra || '') + '>' + label + '</button>'; };
  var years = '<div class="lgx-yrow"><div class="lgx-years st-seg hs" role="group" aria-label="Season">' + ys.map(function(v) { return b(v === y, v, "lgSetY('" + v + "')"); }).join('') + '</div></div>';
  var xb = '<div class="lgx-xis" role="group" aria-label="XI">' + xis.map(function(x) { return b(x === xi, x + ' XI', "lgPick('" + x + "')"); }).join('') + '</div>';
  var pv = lgPreviewYear(), tl = [['tables', 'Tables'], ['results', 'Results'], ['leaders', 'Leaders']].concat(pv ? [['preview', pv + ' preview']] : []);
  var tabs = '<div class="lgx-tabs" role="tablist" aria-label="League">' + tl.map(function(t) {
    return '<button type="button" role="tab" id="lgtab-' + t[0] + '" aria-controls="lg-body" aria-selected="' + (LG.t === t[0]) + '" class="' + (LG.t === t[0] ? 'on' : '') + '" onclick="lgSetTab(\'' + t[0] + '\')">' + t[1] + '</button>';
  }).join('') + '</div>';
  var d = _lgDiv(xi, y), what = LG.t === 'results' ? 'Every game in the division, newest first' : LG.t === 'leaders' ? 'The best players in the division' :
    (_lgLive(xi, y) && !/^Final/.test(leagueSeasonLabel(xi)) ? y + ' standings' : y + ' final standings');
  if (LG.t === 'tables' && _lgPre(xi, y)) what = y + ' · season not started';
  if (LG.t === 'preview') {   // one division at a time, from the XIs that have one next season; no season picker
    var pxi = _lgXIs().filter(function(x) { return _lgPre(x, pv); }), cur = pxi.indexOf(LG.m) !== -1 ? LG.m : pxi[0];
    return '<p class="lgx-sub">The ' + _esc(pv) + ' season, before a ball is bowled</p><div class="lgx-pick"><div class="lgx-xis" role="group" aria-label="XI">' +
      pxi.map(function(x) { return b(x === cur, x + ' XI', "lgPick('" + x + "')"); }).join('') + '</div></div>' + tabs;
  }
  return '<p class="lgx-sub">' + what + (d ? ' · ' + _esc(d) : '') + '</p>' + _lgNote() + '<div class="lgx-pick">' + years + xb + '</div>' + tabs;
}
// The league file for this season and XI, or null when there isn't one (yet)
function _lgFileFor(y, xi) {
  return lgLoadIndex().then(function(idx) { return idx && lgSeasonsWithFiles(idx, xi).indexOf(String(y)) !== -1 ? lgFile(y, xi) : null; });
}
function _lgTeamClub(r) { return r.isHessle ? 'Hessle' : String(r.team || '').replace(/\s+\d+(?:st|nd|rd|th)(?:\s+xi)?$/i, ''); }
function _lgTeamXi(r) { var m = /\b(\d)(?:st|nd|rd|th)(?:\s+xi)?$/i.exec(String(r.team || '')); return m ? m[1] + ({ 1: 'st', 2: 'nd', 3: 'rd' }[m[1]] || 'th') : ''; }
// A table row or the Hessle card opens Results for that club
function _lgTap(k) { return ' role="button" tabindex="0" onclick="lgClubResults(\'' + k + '\')" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();lgClubResults(\'' + k + '\')}"'; }
// a standings row: the whole row clicks; the team name is the button keyboards and screen readers use
function _lgRowTap(k) { return ' onclick="lgClubResults(\'' + k + '\')"'; }
function _lgNameTap(k, name) { return ' role="button" tabindex="0" aria-label="' + _esc(name + ': results') + '" onclick="event.stopPropagation();lgClubResults(\'' + k + '\')" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();event.stopPropagation();lgClubResults(\'' + k + '\')}"'; }
function lgClubResults(k) { LG.club = k; lgSetTab('results'); window.scrollTo(0, 0); }
function _lgFormBoxes(f) { return '<span class="lgt-f">' + f.map(function(k) { return '<i class="' + k + '">' + k + '</i>'; }).join('') + '</span>'; }
function _lgRun(f) {
  var k = f[f.length - 1], n = 0; for (var i = f.length - 1; i >= 0 && f[i] === k; i--) n++;
  if (n < 2 || (k !== 'W' && k !== 'L')) return '';
  return (k === 'W' ? 'won' : 'lost') + ' the last ' + (n === 5 ? 'five' : _stWord(n).toLowerCase());
}
function _lgTables(body, req) {
  var xi = LG.m, y = LG.y, rows = _lgRows(xi, y), n = rows.length, pre = _lgPre(xi, y);
  var draw = function(file) {
    var h = rows.find(function(r) { return r.isHessle; }), forms = {};
    if (file) rows.forEach(function(r) { forms[r.pos + r.team] = lgForm(file, _lgTeamClub(r), r.isHessle ? xi : _lgTeamXi(r)); });
    var hasF = file && rows.some(function(r) { return forms[r.pos + r.team].length; });
    var card = '';
    if (h && pre) {
      card = '<section class="lgt-card"><div><small>Hessle ' + xi + ' XI</small><div class="lgt-pos"><b>' + y + '</b></div><p>The season hasn’t started yet. ' + n + ' teams' + (_lgDiv(xi, y) ? ' in ' + _esc(_lgDiv(xi, y)) : '') + '.</p></div></section>';
    } else if (h) {
      var bits = [_lgSub(xi, rows)], run = hasF ? _lgRun(forms[h.pos + h.team]) : '';
      if (run) bits.push(run);
      card = '<section class="lgt-card"' + (file ? _lgTap('hessle') : '') + '><div><small>Hessle ' + xi + ' XI</small><div class="lgt-pos"><b>' + _lgOrd(h.pos) + '</b> of ' + n + '</div><p>' + bits.filter(Boolean).map(_esc).join(' · ') + '</p></div><div class="lgt-cpts"><b>' + h.pts + '</b><small>points</small></div></section>';
    }
    var head = '<div class="lgt-r lgt-h" role="row"><span role="columnheader" aria-label="Position">#</span><span role="columnheader">Team</span><span role="columnheader" aria-label="Played">P</span><span role="columnheader" aria-label="Won">W</span>' + (hasF ? '<span class="lgt-fh" role="columnheader">Last 5</span>' : '') + '<span role="columnheader" aria-label="Points">Pts</span></div>';
    var trs = rows.map(function(r) {
      return _lgLines(xi, y, r, n, true) + '<div class="lgt-r' + (r.isHessle ? ' me' : '') + '" role="row"' + (file ? _lgRowTap(_crestKey(_lgTeamClub(r))) : '') + '><b class="lg-pos ' + _lgZone(xi, y, r.pos, n) + '" role="cell">' + (pre ? '–' : r.pos) + '</b><span class="lgt-team" role="cell"><span class="lgt-tn"' + (file ? _lgNameTap(_crestKey(_lgTeamClub(r)), _lgName(r)) : '') + '>' + _lgCrest(r) + '<span>' + _esc(_lgName(r)) + '</span></span></span><span role="cell">' + r.P + '</span><span role="cell">' + r.W + '</span>' +
        (hasF ? _lgFormBoxes(forms[r.pos + r.team]).replace('<span class="lgt-f">', '<span class="lgt-f" role="cell">') : '') + '<b class="lgt-pts" role="cell">' + r.pts + '</b></div>';
    }).join('');
    var hy = Object.keys(LEAGUE_HISTORY).sort().filter(_lgFinished);
    body.innerHTML = card + '<section class="st-card lgt' + (hasF ? '' : ' nf') + '" role="table" aria-label="' + _esc('Hessle ' + xi + ' XI league table, ' + y) + '">' + head + trs.replace(/<div class="lg-line ([a-z]+)">/g, '<div class="lg-line $1" role="row"><span role="cell" class="lg-line-c">').replace(/(<div class="lg-line [a-z]+" role="row"><span role="cell" class="lg-line-c">)([^]*?)<\/div>/g, '$1$2</span></div>') + '</section>' + (_lgPPG(rows) ? '<div class="lg-note">Ranked on points per game: sides played different numbers of games.</div>' : '') +
      (hy.length ? '<button type="button" class="lgt-hist" onclick="lgOpen(\'' + xi + '\')"><span>Where we’ve finished, ' + hy[0] + '–' + hy[hy.length - 1] + '</span>' + _stIco('<path d="m9 6 6 6-6 6"/>', 18) + '</button>' : '');
    _lgSideDraw(file);
  };
  draw(null);
  _lgFileFor(y, xi).then(function(f) { if (req === LG.req && f) draw(f); });
}
// Laptop: the newest five games beside the table
function _lgSide(req) { _lgFileFor(LG.y, LG.m).then(function(f) { if (req === LG.req) _lgSideDraw(f); }); }
function _lgSideDraw(file) {
  var el = document.getElementById('lg-side'); if (!el) return;
  if (!file || LG.t !== 'tables') { el.innerHTML = ''; return; }
  var gs = lgSortGames(file.games, file.teams).slice(0, 5);
  el.innerHTML = gs.length ? '<section class="st-card lgx-latest"><h3>Latest results <button type="button" class="lgx-all" onclick="lgSetTab(\'results\')">All results</button></h3>' + gs.map(function(g) { return _lgGameCard(g, file); }).join('') + '</section>' : '';
}
// Newest first; on the same day, Hessle's game first when teams are given
function lgSortGames(gs, teams) {
  var me = function(g) { return teams && (lgIsHessle(teams[g.h]) || lgIsHessle(teams[g.a])) ? 1 : 0; };
  return (gs || []).slice().sort(function(a, b) { return a.d < b.d ? 1 : a.d > b.d ? -1 : (me(b) - me(a)) || b.id - a.id; });
}
// A team's badge from its league-file name ("Club – 1st XI"); Hessle's is the club logo
function _lgBadge(n) { return '<span class="lg-cr">' + (lgIsHessle(n) ? '<span class="crest"><img src="logo.png" alt=""></span>' : (crestHTML(lgClubOf(n)) || '<span class="lg-nocr"></span>')) + '</span>'; }
// "Hull Strikers 2nd XI" only when the club has two sides in the division, else "Hull Strikers"
function lgShort(n, teams) {
  var c = lgClubOf(n), k = _crestKey(c), base = lgIsHessle(n) ? 'Hessle' : c.replace(/\s+c\.?c\.?$/i, '').replace(/,\s*yorks.*$/i, '').trim();
  var twins = Object.keys(teams || {}).filter(function(id) { return _crestKey(lgClubOf(teams[id])) === k; }).length > 1;
  return twins && lgXiOf(n) ? base + ' ' + lgXiOf(n) + ' XI' : base;
}
function lgHasCard(g) { return !g.nosc && (g.inn || []).some(function(i) { return i.bat && i.bat.length; }); }
function _lgScore(g, side) {
  var i = (g.inn || []).filter(function(q) { return q.t === g[side]; })[0];
  if (!i || i.r == null) return '–';
  var ov = String(i.o || '').replace(/\.0$/, '');
  return i.r + (i.w != null && i.w < 10 ? '/' + i.w : '') + (ov ? ' <small>(' + _esc(ov) + ')</small>' : '');
}
function _lgResLine(g, f, r) {
  if (r.win) return _esc(lgShort(f.teams[g[r.win]], f.teams)) + ' won' + (r.margin ? ' ' + _esc(r.margin) : '') + (r.con ? ' (' + _esc(lgShort(f.teams[g[r.con]], f.teams)) + ' conceded)' : '');
  return _esc(g.res || 'Result to follow');
}
function _lgGameCard(g, f) {
  var r = lgResult(g, f.teams), first = (g.inn || [])[0], order = first && first.t === g.a ? ['a', 'h'] : ['h', 'a'];
  var me = lgIsHessle(f.teams[g.h]) || lgIsHessle(f.teams[g.a]);
  var row = function(s) { var n = f.teams[g[s]] || ''; var nm = _esc(lgShort(n, f.teams)); return '<div class="lgr-t">' + _lgBadge(n) + '<span class="lgr-n">' + (r.win === s ? '<b>' + nm + '</b>' : nm) + '</span><b class="lgr-s">' + _lgScore(g, s) + '</b></div>'; };
  var card = lgHasCard(g);   // the whole card opens the scorecard; the Scorecard button stays for keyboards and screen readers
  return '<div class="lgr-g' + (me ? ' me' : '') + (card ? ' tap' : '') + '"' + (card ? ' onclick="lgOpenCard(' + g.id + ',this.querySelector(\'.lgr-sc\'))"' : '') + '>' + row(order[0]) + row(order[1]) + '<div class="lgr-f"><span>' + _lgResLine(g, f, r) + '</span>' +
    (card ? '<button type="button" class="lgr-sc" onclick="event.stopPropagation();lgOpenCard(' + g.id + ',this)">Scorecard</button>' : '') + '</div></div>';
}
function _lgHistory(xi) {
  var ys = Object.keys(LEAGUE_HISTORY).sort().filter(function(y) { return !_lgPre(xi, y); }), pts = [];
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
// "Where we've finished": every season's finish for one XI, as a chart and a list (newest first); a season opens its table
function _lgFinishes(el) {
  var xi = LG.xi, xis = _lgXIs().filter(function(x) { return Object.keys(LEAGUE_HISTORY).some(function(y) { return _lgRows(x, y).some(function(r) { return r.isHessle; }); }); });
  var ys = Object.keys(LEAGUE_HISTORY).sort().reverse().filter(function(y) { return !_lgPre(xi, y); });
  var rows = ys.map(function(y) {
    var t = _lgRows(xi, y), h = t.filter(function(r) { return r.isHessle; })[0]; if (!h) return '';
    var n = t.length, tag = h.pos === 1 ? '<span class="lgf-tag champ">Champions</span>' : h.pos <= 2 ? '<span class="lgf-tag up">Top two</span>' : (xi === '1st' && h.pos > n - 2) ? '<span class="lgf-tag down">Bottom two</span>' : '';
    return '<button type="button" class="lgf-r' + (y === LG.y ? ' on' : '') + '" onclick="lgFinishSeason(\'' + y + '\')"><span class="lgf-y">' + y + '</span><span class="lgf-d"><b>' + _lgOrd(h.pos) + '</b> of ' + n + tag +
      '<small>' + _esc(_lgDiv(xi, y) || '') + '</small></span><span class="lgf-p"><b>' + h.pts + '</b><small>pts</small></span></button>';
  }).join('');
  el.innerHTML = '<button type="button" class="lg-back" onclick="lgBack()">' + _stIco('<path d="M15 6l-6 6 6 6"/>', 16) + 'Back to the table</button>' +
    '<p class="lgx-sub">Where Hessle ' + xi + ' XI have finished</p>' +
    '<div class="lgx-xis" role="group" aria-label="XI">' + xis.map(function(x) { return '<button type="button" class="' + (x === xi ? 'on' : '') + '" aria-pressed="' + (x === xi) + '" onclick="lgOpen(\'' + x + '\')">' + x + ' XI</button>'; }).join('') + '</div>' +
    _lgHistory(xi) + (rows ? '<section class="st-card lgf-list"><h3>Season by season</h3>' + rows + '</section>' : '');
}
function lgFinishSeason(y) { LG.xi = ''; lgSetY(y); lgSetTab('tables'); window.scrollTo(0, 0); }

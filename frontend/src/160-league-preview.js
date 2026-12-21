// ════ League › Preview: next season's divisions before a ball is bowled — each team's finish last season and its key players ════
// Shows once Play-Cricket publishes next season's tables (pipeline/run.py upcoming_tables puts them in history[season]).
function lgPreviewYear() {
  return _lgYears().filter(function(y) { return _lgXIs().some(function(x) { return _lgPre(x, y); }); })[0] || '';
}
function _lpvKey(r) { return r.isHessle ? 'hessle' : _scClub(r.team); }
// where a team finished last season: its own division first, then any other of our divisions
function _lpvLast(r, xi, py) {
  var k = _lpvKey(r), order = [xi].concat(_lgXIs().filter(function(x) { return x !== xi; })), hit = null;
  order.some(function(x) {
    var rows = _lgRows(x, py), m = rows.filter(function(q) { return (q.isHessle ? 'hessle' : _scClub(q.team)) === k && (!r.isHessle || (_scRowXi(q) || x) === xi); });
    if (m.length === 1) hit = { xi: x, pos: m[0].pos || rows.indexOf(m[0]) + 1, n: rows.length };
    return !!hit;
  });
  return hit;
}
function _lpvDivName(xi, y) { return _lgDiv(xi, y) || 'the ' + xi + ' XI division'; }
function _lgPreview(body, req) {
  var Y = lgPreviewYear(), py = String(+Y - 1), xis = _lgXIs().filter(function(x) { return _lgPre(x, Y); });
  if (!Y) { body.innerHTML = '<p class="fx-empty">Next season’s divisions aren’t out yet. They appear here once the league publishes them.</p>'; return; }
  body.innerHTML = '<p class="fx-empty">Looking up last season…</p>';
  Promise.all(_lgXIs().map(function(x) { return _lgFileFor(py, x).catch(function() { return null; }); })).then(function(files) {
    if (req !== LG.req) return;
    var F = {}; _lgXIs().forEach(function(x, i) { F[x] = files[i]; });
    body.innerHTML = '<p class="lpv-intro">Who’s in each division for ' + _esc(Y) + ', where they finished in ' + _esc(py) + ', and the players to watch. Tap a team for its scouting report.</p>' +
      xis.map(function(xi) { return _lpvDivision(xi, Y, py, F); }).join('');
  });
}
function _lpvDivision(xi, Y, py, F) {
  var rows = _lgRows(xi, Y).map(function(r) { return { r: r, last: _lpvLast(r, xi, py) }; });
  var rank = function(t) { return !t.last ? 3e3 : t.last.xi === xi ? t.last.pos : 1e3 + _lgXIs().indexOf(t.last.xi) * 100 + t.last.pos; };
  rows.sort(function(a, b) { return rank(a) - rank(b); });
  var fresh = rows.filter(function(t) { return !t.last || t.last.xi !== xi; }).length;
  var twins = {}; rows.forEach(function(t) { var k = _lpvKey(t.r); twins[k] = (twins[k] || 0) + 1; });
  return '<section class="op-card lpv-div"><div class="op-card-h"><h3>' + xi + ' XI · ' + _esc(_lpvDivName(xi, Y)) + '</h3><small>' + rows.length + ' teams' + (fresh ? ' · ' + fresh + ' new to it' : '') + '</small></div>' +
    rows.map(function(t) { return _lpvTeam(t, xi, py, F, twins[_lpvKey(t.r)] > 1); }).join('') + '</section>';
}
function _lpvTeam(t, xi, py, F, twin) {
  var r = t.r, L = t.last, name = r.isHessle ? 'Hessle' : (r.short || String(r.team).replace(/\s+c\.?c\.?$/i, ''));
  var was = !L ? '<span class="lpv-new">New</span>' : L.xi === xi ? _lgOrd(L.pos) + ' last season' : _lgOrd(L.pos) + ' in ' + _esc(_lpvDivName(L.xi, py));
  var keys = '';
  if (L && !twin && F[L.xi]) {   // last season's best batter and bowler, from that division's scorecards
    var f = F[L.xi], fk = r.isHessle ? 'hessle' : _crestKey(r.team), tms = Object.keys(f.teams).map(function(id) { return f.teams[id]; }).filter(function(n) { return _crestKey(lgClubOf(n)) === fk; });
    var want = r.isHessle ? tms.filter(function(n) { return lgXiOf(n) === L.xi; })[0] : tms.length === 1 ? tms[0] : null;   // two of their teams in that file: can't tell which
    var ps = want ? lgLeaderStats([f]).filter(function(p) { return p.team === want; }) : [];
    var bat = ps.filter(function(p) { return p.inns; }).sort(function(a, b) { return b.runs - a.runs; })[0];
    var bowl = ps.filter(function(p) { return p.wkts; }).sort(function(a, b) { return b.wkts - a.wkts || a.bRuns - b.bRuns; })[0];
    keys = (bat ? '<span>' + _esc(bat.name) + ' <small>' + bat.runs + ' runs</small></span>' : '') + (bowl ? '<span>' + _esc(bowl.name) + ' <small>' + bowl.wkts + ' wkt' + (bowl.wkts === 1 ? '' : 's') + '</small></span>' : '');
  }
  var inner = _lgCrest(r) + '<span class="lpv-m"><span class="lpv-n">' + _esc(name) + '</span><small class="lpv-was">' + was + '</small>' + (keys ? '<span class="lpv-k">' + keys + '</span>' : '') + '</span>';
  return r.isHessle ? '<div class="lpv-t me">' + inner + '</div>'
    : '<button type="button" class="lpv-t" data-scout="' + _esc(String(r.team).replace(/\s+\d+(?:st|nd|rd|th)(?:\s+xi)?$/i, '')) + '" data-xi="' + _esc(xi) + '">' + inner + '</button>';
}

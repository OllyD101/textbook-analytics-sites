// ════ League › Preview: next season's divisions before a ball is bowled — each team's finish last season and its key players ════
// Shows once Play-Cricket publishes next season's tables (pipeline/run.py upcoming_tables puts them in history[season]).
function lgPreviewYear() {   // a season whose tables are all out and none has a game played yet
  return _lgYears().filter(function(y) { var xs = _lgXIs().filter(function(x) { return _lgRows(x, y).length; }); return xs.length && xs.every(function(x) { return _lgPre(x, y); }); })[0] || '';
}
function _lpvKey(r) { return r.isHessle ? 'hessle' : _scClub(r.team); }
// the one row in rows that is this team: its full name, or its club when the club has only one team there; null when it can't tell
function _lpvPick(rows, r) {
  var full = rows.filter(function(q) { return !q.isHessle && _crestKey(q.team) === _crestKey(r.team); });
  if (full.length === 1 && rows.filter(function(q) { return _lpvKey(q) === _lpvKey(r); }).length === 1) return full[0];
  var club = rows.filter(function(q) { return _lpvKey(q) === _lpvKey(r); });
  return club.length === 1 ? club[0] : null;
}
// where a team finished last season: in its own division, or in another of ours it has left
function _lpvLast(r, xi, Y, py, F) {
  var lab = lgRowLabel(r);
  var at = function(x, q) { var rows = _lgRows(x, py); return { xi: x, pos: q.pos || rows.indexOf(q) + 1, row: q, label: lab }; };
  if (r.isHessle) { var h = _lgRows(xi, py).filter(function(q) { return q.isHessle; })[0]; return h ? at(xi, h) : null; }
  // the row says which XI it is: it finished last season wherever that same XI played, and is new if none of our divisions had it.
  // (Beverley's 3rd XI went up and their 4th XI came into our division: same club, a different team.)
  var withFile = _lgXIs().filter(function(x) { return F && F[x] && F[x].f; });   // divisions whose last season we have scorecards for
  if (lab && withFile.indexOf(xi) !== -1) {
    var hit = null, order = [xi].concat(withFile.filter(function(x) { return x !== xi; }));
    order.some(function(x) {
      var f = F[x].f, has = Object.keys(f.teams).some(function(id) { return _crestKey(lgClubOf(f.teams[id])) === _lpvKey(r) && lgTeamLabel(f.teams[id]) === lab; });
      if (!has) return false;
      var mine = _lgRows(x, py).filter(function(q) { return !q.isHessle && _lpvKey(q) === _lpvKey(r) && (!lgRowLabel(q) || lgRowLabel(q) === lab); });
      if (mine.length === 1) hit = at(x, mine[0]);
      return true;   // that XI played in this division; with two of the club's teams and no labels, its place can't be told
    });
    return hit;
  }
  var mine = _lgRows(xi, Y).filter(function(q) { return _lpvKey(q) === _lpvKey(r); }).length > 1;   // two of their teams here: no telling which is which
  var own = _lgRows(xi, py), clubHere = own.filter(function(q) { return _lpvKey(q) === _lpvKey(r); });
  if (clubHere.length) { var o = !mine && _lpvPick(own, r); return o ? at(xi, o) : null; }
  if (mine) return null;
  var hit = null;
  _lgXIs().some(function(x) {
    if (x === xi) return false;
    var next = _lgRows(x, Y);   // only a team that has left that division: if the club is still there, this is a different team of theirs
    if (!next.length || next.some(function(q) { return _lpvKey(q) === _lpvKey(r); })) return false;
    var q = _lpvPick(_lgRows(x, py), r); if (q) hit = at(x, q);
    return !!hit;
  });
  return hit;
}
function _lpvDivName(xi, y) { return _lgDiv(xi, y) || 'our ' + xi + ' XI division'; }
function _lgPreview(body, req) {
  var Y = lgPreviewYear(), py = String(+Y - 1), xis = _lgXIs().filter(function(x) { return _lgPre(x, Y); });
  if (!Y) { body.innerHTML = '<p class="fx-empty">Next season’s divisions aren’t out yet. They appear here once the league publishes them.</p>'; return; }
  body.innerHTML = '<p class="fx-empty">Looking up last season…</p>';
  Promise.all(_lgXIs().map(function(x) { return _lgFileFor(py, x).catch(function() { return null; }); }).concat([lgLoadIndex().catch(function() { return null; })])).then(function(files) {
    if (req !== LG.req) return;
    var F = {}; _lgXIs().forEach(function(x, i) { F[x] = files[i] && { f: files[i], ps: lgLeaderStats([files[i]]) }; });   // each file's players worked out once
    body.innerHTML = '<p class="lpv-intro">Who’s in each division for ' + _esc(Y) + ', where they finished in ' + _esc(py) + ', and the players to watch. Tap a team for its scouting report.</p>' +
      xis.map(function(xi) { return _lpvDivision(xi, Y, py, F); }).join('');
  });
}
function _lpvDivision(xi, Y, py, F) {
  var rows = _lgRows(xi, Y).map(function(r) { return { r: r, last: _lpvLast(r, xi, Y, py, F) }; });
  var rank = function(t) { return !t.last ? 3e3 : t.last.xi === xi ? t.last.pos : 1e3 + _lgXIs().indexOf(t.last.xi) * 100 + t.last.pos; };
  rows.sort(function(a, b) { return rank(a) - rank(b); });
  var fresh = rows.filter(function(t) { return !t.last || t.last.xi !== xi; }).length;
  var twins = {}; rows.forEach(function(t) { var k = _lpvKey(t.r); twins[k] = (twins[k] || 0) + 1; });
  return '<section class="op-card lpv-div"><div class="op-card-h"><h3>' + xi + ' XI' + (_lgDiv(xi, Y) ? ' · ' + _esc(_lgDiv(xi, Y)) : '') + '</h3><small>' + rows.length + ' teams' + (fresh ? ' · ' + fresh + ' new to it' : '') + '</small></div>' +
    rows.map(function(t) { return _lpvTeam(t, xi, py, F, twins[_lpvKey(t.r)] > 1); }).join('') + '</section>';
}
function _lpvTeam(t, xi, py, F, twin) {
  var r = t.r, L = t.last, lab = lgRowLabel(r), name = r.isHessle ? 'Hessle' : (r.short || String(r.team).replace(/\s+c\.?c\.?$/i, '')) +
    (lab && lab !== '1st' ? ' ' + lab.replace(/^./, function(c) { return c.toUpperCase(); }) + ' XI' : '');   // say which XI, so a club's 3rds and 4ths aren't mixed up
  var was = !L ? '<span class="lpv-new">New</span>' : L.xi === xi ? _lgOrd(L.pos) + ' last season' : _lgOrd(L.pos) + ' in ' + _esc(_lpvDivName(L.xi, py));
  var keys = '';
  if (L && !twin && F[L.xi]) {   // last season's best batter and bowler, from that division's scorecards
    var f = F[L.xi].f, q = L.row, fk = _lpvKey(q), qx = q.isHessle ? L.xi : _scRowXi(q);
    var tms = Object.keys(f.teams).map(function(id) { return f.teams[id]; }).filter(function(n) { return (lgIsHessle(n) ? 'hessle' : _crestKey(lgClubOf(n))) === fk; });
    var want = lab ? tms.filter(function(n) { return lgTeamLabel(n) === lab; })[0]
      : qx ? tms.filter(function(n) { return lgXiOf(n) === qx; })[0] : tms.length === 1 ? tms[0] : null;   // two of their teams in that file and no XI: can't tell which
    var ps = want ? F[L.xi].ps.filter(function(p) { return p.team === want; }) : [];
    var bat = ps.filter(function(p) { return p.inns; }).sort(function(a, b) { return b.runs - a.runs; })[0];
    var bowl = ps.filter(function(p) { return p.wkts; }).sort(function(a, b) { return b.wkts - a.wkts || a.bRuns - b.bRuns; })[0];
    keys = (bat ? '<span>' + _esc(bat.name) + ' <small>' + bat.runs + ' runs</small></span>' : '') + (bowl ? '<span>' + _esc(bowl.name) + ' <small>' + bowl.wkts + ' wkt' + (bowl.wkts === 1 ? '' : 's') + '</small></span>' : '');
  }
  var inner = _lgCrest(r) + '<span class="lpv-m"><span class="lpv-n">' + _esc(name) + '</span><small class="lpv-was">' + was + '</small>' + (keys ? '<span class="lpv-k">' + keys + '</span>' : '') + '</span>';
  return r.isHessle ? '<div class="lpv-t me">' + inner + '</div>'
    : '<button type="button" class="lpv-t" data-scout="' + _esc(String(r.team).replace(/\s+\d+(?:st|nd|rd|th)(?:\s+xi)?$/i, '')) + '" data-xi="' + _esc(xi) + '">' + inner + '</button>';
}

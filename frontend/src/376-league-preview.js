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
// ── the division as a grid of club badges (last season's finish, our results v them); a tap slides up that club's preview
var _LPV = { list: [], xi: '', Y: '', py: '' };
function _lgPreview(body, req) {
  var Y = lgPreviewYear(), py = String(+Y - 1), xis = _lgXIs().filter(function(x) { return _lgPre(x, Y); });
  if (!Y) { body.innerHTML = '<p class="fx-empty">Next season’s divisions aren’t out yet. They appear here once the league publishes them.</p>'; return; }
  var xi = xis.indexOf(LG.m) !== -1 ? LG.m : xis[0];   // the XI picked above, when it has a division next season
  body.innerHTML = '<p class="fx-empty">Looking up last season…</p>';
  Promise.all(_lgXIs().map(function(x) { return _lgFileFor(py, x).catch(function() { return null; }); }).concat([lgLoadIndex().catch(function() { return null; })])).then(function(files) {
    if (req !== LG.req) return;
    var F = {}; _lgXIs().forEach(function(x, i) { F[x] = files[i] && { f: files[i], ps: lgLeaderStats([files[i]]) }; });   // each file's players worked out once
    body.innerHTML = _lpvDivision(xi, Y, py, F);
  });
}
// our XI's games against a club: every season, and last season's. Our scorecards can shorten a club's name ("Sutton" for
// Sutton-on-Hull CC): a shorter name counts when it starts the club's name and no other club in the division starts with it.
function _lpvOurs(xi, key, py, keys) {
  var same = function(k) { return k === key || (k.length >= 4 && key.indexOf(k) === 0 && keys.filter(function(o) { return o.indexOf(k) === 0; }).length === 1); };
  var all = (CRICKET_DATA.matches || []).filter(function(m) { return m.Team === xi && same(_crestKey(m.Opponent)); });
  var c = { W: 0, L: 0, D: 0 }; all.forEach(function(m) { if (m.Result === 'W' || m.Result === 'L') c[m.Result]++; else c.D++; });
  return { rec: c, n: all.length, opp: all.length ? all[all.length - 1].Opponent : '', last: all.filter(function(m) { return String(m.Date).slice(0, 4) === py; }).sort(function(a, b) { return a.Date < b.Date ? -1 : 1; }) };
}
function _lpvName(r) {
  var lab = lgRowLabel(r);
  return r.isHessle ? 'Hessle' : (r.short || String(r.team).replace(/\s+c\.?c\.?$/i, '')) +
    (lab && lab !== '1st' ? ' ' + lab.replace(/^./, function(c) { return c.toUpperCase(); }) + ' XI' : '');   // say which XI, so a club's 3rds and 4ths aren't mixed up
}
function _lpvDivision(xi, Y, py, F) {
  var rows = _lgRows(xi, Y).map(function(r) { return { r: r, last: _lpvLast(r, xi, Y, py, F) }; });
  var rank = function(t) { return !t.last ? 3e3 : t.last.xi === xi ? t.last.pos : 1e3 + _lgXIs().indexOf(t.last.xi) * 100 + t.last.pos; };
  rows.sort(function(a, b) { return rank(a) - rank(b); });
  var twins = {}; rows.forEach(function(t) { var k = _lpvKey(t.r); twins[k] = (twins[k] || 0) + 1; });
  var fresh = rows.filter(function(t) { return !t.last || t.last.xi !== xi; }).length, div = _lgDiv(xi, Y);
  var keys = rows.map(function(t) { return _lpvKey(t.r); });
  _LPV = { xi: xi, Y: Y, py: py, F: F, list: rows.map(function(t) {
    t.twin = twins[_lpvKey(t.r)] > 1; t.name = _lpvName(t.r);
    t.ours = !t.r.isHessle && t.last && t.last.xi === xi ? _lpvOurs(xi, _lpvKey(t.r), py, keys) : null;   // the same team as last season: our games v them are theirs
    return t;
  }) };
  return '<section class="lpv-div"><div class="lpv-hero"><div><p class="lpv-eye">Hessle ' + xi + ' XI · ' + _esc(Y) + '</p><h3>' + (div ? _esc(div) : xi + ' XI') + '</h3></div>' +
    '<p class="lpv-count"><b>' + rows.length + '</b><small>teams' + (fresh ? ' · ' + fresh + ' new' : '') + '</small></p></div>' +
    '<p class="lpv-note">Last season’s finish in the corner, our ' + _esc(py) + ' results against them as dots. Tap a club for its preview.</p>' +
    '<div class="lpv-grid">' + _LPV.list.map(function(t, i) { return _lpvTile(t, i, xi, py); }).join('') + '</div>' +
    '<p class="lpv-key" aria-hidden="true"><span><i class="W"></i>we won</span><span><i class="L"></i>we lost</span><span><i></i>drawn, tied or no result</span></p></section>';
}
function _lpvWas(L, xi, py) { return !L ? '' : L.xi === xi ? _lgOrd(L.pos) + ' last season' : _lgOrd(L.pos) + ' in ' + _lpvDivName(L.xi, py); }
function _lpvTile(t, i, xi, py) {
  var L = t.last, badge = L ? '<span class="lpv-pos">' + _lgOrd(L.pos) + '</span>' : '<span class="lpv-pos lpv-new">New</span>';
  var from = L && L.xi !== xi ? '<small class="lpv-from">from ' + _esc(_lpvDivName(L.xi, py)) + '</small>' : '';
  var res = t.ours ? t.ours.last.map(function(m) { return m.Result === 'W' || m.Result === 'L' ? m.Result : 'D'; }) : [];
  var dots = res.length ? '<span class="lpv-dots" aria-hidden="true">' + res.map(function(k) { return '<i class="' + k + '"></i>'; }).join('') + '</span>' : '';
  var inner = badge + dots + _lgCrest(t.r) + '<span class="lpv-tn">' + _esc(t.name) + '</span>' + from;
  if (t.r.isHessle) return '<div class="lpv-tile me">' + inner + '</div>';
  var said = function(k, w) { var n = res.filter(function(x) { return x === k; }).length; return n ? n + ' ' + w : ''; };
  var v = [said('W', 'won'), said('L', 'lost'), said('D', 'drawn or tied')].filter(Boolean).join(', ');
  var label = t.name + ': ' + (L ? _lpvWas(L, xi, py) : 'new to our divisions') + (v ? '. In ' + py + ' we ' + v + ' against them' : '') + '. Open its preview';
  return '<button type="button" class="lpv-tile" data-lpv="' + i + '" aria-label="' + _esc(label) + '" aria-haspopup="dialog">' + inner + '</button>';
}
document.addEventListener('click', function(e) { var b = e.target.closest && e.target.closest('[data-lpv]'); if (b) lpvOpen(+b.dataset.lpv, b); });
// last season's best batter and bowler for a team, from its division's scorecards ({} when it can't tell which team is theirs)
function _lpvKeys(t) {
  var L = t.last, F = _LPV.F, lab = lgRowLabel(t.r); if (!L || t.twin || !F[L.xi]) return {};
  var f = F[L.xi].f, q = L.row, fk = _lpvKey(q), qx = q.isHessle ? L.xi : _scRowXi(q);
  var tms = Object.keys(f.teams).map(function(id) { return f.teams[id]; }).filter(function(n) { return (lgIsHessle(n) ? 'hessle' : _crestKey(lgClubOf(n))) === fk; });
  var want = lab ? tms.filter(function(n) { return lgTeamLabel(n) === lab; })[0]
    : qx ? tms.filter(function(n) { return lgXiOf(n) === qx; })[0] : tms.length === 1 ? tms[0] : null;   // two of their teams in that file and no XI: can't tell which
  if (!want) return {};
  var ps = F[L.xi].ps.filter(function(p) { return p.team === want; });
  // how they played: batting first and chasing, from that season's games
  var id = Object.keys(f.teams).filter(function(k) { return f.teams[k] === want; })[0], R = { bf: { W: 0, L: 0 }, ch: { W: 0, L: 0 } };
  f.games.forEach(function(g) {
    var s = g.h === id ? 'h' : g.a === id ? 'a' : ''; if (!s) return;
    var k = lgKindFor(lgResult(g, f.teams), s), i0 = (g.inn || []).filter(function(i) { return i.r != null; })[0];
    if ((k === 'W' || k === 'L') && i0) R[i0.t === g[s] ? 'bf' : 'ch'][k]++;
  });
  return { bat: ps.filter(function(p) { return p.inns; }).sort(function(a, b) { return b.runs - a.runs; })[0],
    bowl: ps.filter(function(p) { return p.wkts; }).sort(function(a, b) { return b.wkts - a.wkts || a.bRuns - b.bRuns; })[0], R: R };
}
function lpvOpen(i, btn) {
  var t = _LPV.list[i]; if (!t || t.r.isHessle) return;
  var xi = _LPV.xi, py = _LPV.py, L = t.last, K = _lpvKeys(t), d = _lgcDialog();
  _LGC.from = btn || document.activeElement;
  d.setAttribute('aria-label', t.name + ', ' + _LPV.Y + ' preview');
  d.addEventListener('close', function back() { d.setAttribute('aria-label', 'Scorecard'); d.removeEventListener('close', back); });
  var eye = L ? _lpvWas(L, xi, py) + (L.row && L.row.pts != null && L.xi === xi ? ' · ' + L.row.pts + ' pts' : '') : 'New to our divisions';
  var box = function(lbl, val) { return '<div class="lpv-box"><small>' + lbl + '</small>' + val + '</div>'; };
  var boxes = '';
  if (t.ours && t.ours.n) {
    var c = t.ours.rec;
    boxes = box('Our ' + xi + ' XI v them', '<b><span class="w">' + c.W + '</span>–<span class="l">' + c.L + '</span></b>' + (c.D ? '<small> · ' + c.D + ' drawn or tied</small>' : '')) +
      box('In ' + py, t.ours.last.length ? '<ul class="lpv-res">' + t.ours.last.map(function(m) {
        var k = m.Result === 'W' ? 'Won' : m.Result === 'L' ? 'Lost' : 'No result', mg = m.Result === 'W' || m.Result === 'L' ? _mcMargin(m) : '';
        return '<li class="' + _esc(m.Result) + '">' + k + (mg ? ' ' + _esc(mg) : '') + ', ' + _esc(String(m['Home/Away'] || '').toLowerCase()) + '</li>';
      }).join('') + '</ul>' : '<span class="lpv-dim">Didn’t meet</span>');
  } else boxes = box('Our ' + xi + ' XI v them', '<span class="lpv-dim">' + (L ? 'New to this division' : 'A new opponent for this XI') + '</span>');
  var p = function(who, lbl, big, unit, sub) { return who ? '<div class="lpv-p"><small>' + lbl + '</small><b>' + _esc(who.name) + '</b><span><em>' + big + '</em> ' + unit + (sub ? ' · ' + sub : '') + '</span></div>' : ''; };
  var watch = p(K.bat, 'Top batter', K.bat && K.bat.runs, 'runs', K.bat && K.bat.hs >= 0 ? 'HS ' + K.bat.hs + (K.bat.hsNo ? '*' : '') : '') +
    p(K.bowl, 'Top bowler', K.bowl && K.bowl.wkts, 'wkts', K.bowl && K.bowl.bw > 0 ? 'best ' + K.bowl.bw + '-' + K.bowl.br : '');
  var R = K.R, part = function(o, w) { var n = o.W + o.L; return n ? 'won ' + o.W + ' of ' + n + ' ' + w : ''; };
  var hw = R ? [part(R.bf, 'batting first'), part(R.ch, 'chasing')].filter(Boolean).join(', ') : '';
  var how = hw ? '<p class="lpv-how"><b>How they played in ' + _esc(py) + ':</b> ' + hw + '.</p>' : '';
  d.innerHTML = '<div class="lgc-sheet lpv-sheet"><div class="lpv-hero lpv-sh">' + _lgCrest(t.r) + '<div><p class="lpv-eye">' + _esc(eye) + '</p><h2>' + _esc(t.name) + '</h2></div>' +
    '<button type="button" class="lgc-x" aria-label="Close" onclick="lgCloseCard()">' + _stIco('<path d="M6 6l12 12M18 6L6 18"/>') + '</button></div>' +
    '<div class="lpv-boxes">' + boxes + '</div>' +
    (watch ? '<h3 class="lpv-sh3">Players to watch</h3><div class="lpv-watch">' + watch + '</div>' : '') + how +
    '<button type="button" class="lpv-go" data-scout="' + _esc((t.ours && t.ours.opp) || String(t.r.team).replace(/\s+\d+(?:st|nd|rd|th)(?:\s+xi)?$/i, '')) + '" data-xi="' + _esc(xi) + '" onclick="lgCloseCard()">Full scouting report</button></div>';
  if (!d.open) { try { d.showModal(); } catch (e) { d.setAttribute('open', ''); } }
  var x = d.querySelector('.lgc-x'); if (x) x.focus();
}

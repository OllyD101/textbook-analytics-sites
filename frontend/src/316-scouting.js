// ════ Scouting: an opponent's league season on their scouting report, and Scout links on the next fixtures ════
var SC = { xi: '', req: 0 };
function _scClub(team) { return _crestKey(String(team || '').replace(/\s+\d+(?:st|nd|rd|th)(?:\s+xi)?$/i, '')); }
function _scRowXi(r) { var m = /\b(\d+)(?:st|nd|rd|th)(?:\s+xi)?$/i.exec(String(r.team || '')); return m ? m[1] + ({ 1: 'st', 2: 'nd', 3: 'rd' }[m[1]] || 'th') : ''; }
// a Scout link: the club's scouting report, with the XI we're playing put first
function scoutOpen(club, xi) {   // the fixture's spelling ("Cottingham") to the name in Hessle's games ("Cottingham CC")
  var k = _crestKey(club), m = (CRICKET_DATA.matches || []).filter(function(q) { return _crestKey(q.Opponent) === k; }).pop();
  openOppDetail(m ? m.Opponent : club, xi);
}
document.addEventListener('click', function(e) {
  var c = e.target.closest && e.target.closest('[data-sc-game]');
  if (c) { lgOpenCard(+c.dataset.scGame, c, c.dataset.y, c.dataset.xi); return; }
  var b = e.target.closest && e.target.closest('[data-scout]'); if (!b) return;
  e.preventDefault(); e.stopPropagation(); scoutOpen(b.dataset.scout, b.dataset.xi);
});

// fills el with one card per division the club has a team in this season (nothing when it has none)
function scoutLeague(name, el, done, xi) {   // done(html): told what was drawn ('' when the club isn't in our tables); xi: our XI to put first
  // on the club's page the site's filters apply: their season in the year picked, and the side the XI picked plays first (a Scout link's XI comes before it)
  var own = xi == null, key = _crestKey(name), y = own && !SC.xi && filterYear && _lgXIs().some(function(x) { return _lgRows(x, filterYear).length; }) ? filterYear : _lgCur(), req = ++SC.req, first = own ? SC.xi || TEAMS.filter(function(t) { return selTeams.has(t); })[0] : xi;
  if (!el || !key || !y) { if (done) done(''); return; }
  var spots = [];
  _lgXIs().forEach(function(x) {
    var rows = _lgRows(x, y), mine = rows.filter(function(r) { return !r.isHessle && _scClub(r.team) === key; });
    // two of their teams in one division with no XI to tell them apart: their games and players would get mixed up, so leave those out
    var xiOf = function(r) { var l = lgRowLabel(r); return _scRowXi(r) || (/^\d/.test(l) ? l : ''); };   // the row's own XI when the table gave it
    var twins = mine.filter(function(r) { return !xiOf(r) && !lgRowLabel(r); }).length > 1;
    mine.forEach(function(r) { spots.push({ xi: x, row: r, n: rows.length, theirXi: xiOf(r), twins: twins }); });
  });
  spots.sort(function(a, b) { return (b.xi === first) - (a.xi === first); });
  if (!spots.length) { el.innerHTML = own ? _scNone(name, key, y) : ''; if (done) done(''); return; }
  el.innerHTML = '<p class="fx-empty">Looking up their league season…</p>';
  var early = _lgEarly(y), prev = String(+y - 1);
  Promise.all(spots.map(function(s) {
    return s.twins ? [null, null] : Promise.all([_lgFileFor(y, s.xi), early ? _lgFileFor(prev, s.xi) : null]).catch(function() { return [null, null]; });
  })).then(function(files) {
    if (req !== SC.req || !document.body.contains(el)) return;
    // one XI at a time: their team in the division we're asked about first, the others behind a switcher
    var labs = spots.map(function(s, i) { return _scPickLabel(name, s, files[i][0]); });
    labs = labs.map(function(l, i) { return labs.filter(function(m) { return m === l; }).length > 1 ? l + ' v our ' + spots[i].xi + 's' : l; });   // two sides of theirs with one name
    var pick = spots.length > 1 ? '<div class="sc-pick" role="group" aria-label="Their XI">' + spots.map(function(s, i) {
      return '<button type="button" data-sc-pick="' + i + '" aria-pressed="' + (i === 0) + '"' + (i === 0 ? ' class="on"' : '') + '>' + _esc(labs[i]) + '</button>'; }).join('') + '</div>' : '';
    el.innerHTML = '<h2 class="sc-h2">Their side' + (spots.length > 1 ? 's' : '') + ' in ' + _esc(y) + '</h2>' + pick +
      spots.map(function(s, i) { return _scCard(name, s, y, files[i][0], early ? files[i][1] : null, i); }).join('');
    sdStart(el.querySelector('.sc-xi'));
    if (done) done(el.innerHTML);
  }).catch(function() { if (req === SC.req) el.innerHTML = ''; });
}
// not in our divisions that season: say so, and where we'll meet them if next season's tables have them
function _scNone(name, key, y) {
  if (name === 'Unknown opponent') return '';
  var nx = lgPreviewYear(), next = nx > y ? _lgXIs().filter(function(x) { return _lgRows(x, nx).some(function(r) { return !r.isHessle && _scClub(r.team) === key; }); }) : [];
  return '<p class="fx-empty">' + _esc(name) + ' had no team in our divisions in ' + _esc(y) + ', so there’s no league season of theirs to scout.' +
    (next.length ? ' They’re in with ' + next.map(function(x) { return 'our ' + x + ' XI'; }).join(' and ') + ' in ' + _esc(nx) + '.' : '') + '</p>';
}
// "Kirkella 1st XI": the club and its XI, from the table row or, when that hasn't one, the season's file
function _scTeamLabel(name, s, file) {
  var label = String(name).replace(/\s+c\.?c\.?$/i, '') + (s.theirXi ? ' ' + s.theirXi + ' XI' : '');
  if (file && !s.theirXi) {
    var side = function(g) { return lgSideOf(g, file.teams, name, s.theirXi); }, g0 = file.games.filter(side)[0];
    if (g0) { var xi0 = lgXiOf(file.teams[g0[side(g0)]]); if (xi0) label += ' ' + xi0 + ' XI'; }
  }
  return label;
}
// the switcher's short name: their XI ("2nd XI"), or which of our XIs they play when the XI isn't known
function _scPickLabel(name, s, file) {
  var club = String(name).replace(/\s+c\.?c\.?$/i, ''), rest = _scTeamLabel(name, s, file).slice(club.length).trim();
  return rest || 'v our ' + s.xi + ' XI';
}
document.addEventListener('click', function(e) {
  var b = e.target.closest && e.target.closest('[data-sc-pick]'); if (!b) return;
  var box = b.closest('.sc-pick').parentNode, i = +b.dataset.scPick;
  [].forEach.call(box.querySelectorAll('[data-sc-pick]'), function(x) { var on = +x.dataset.scPick === i; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
  [].forEach.call(box.querySelectorAll('.sc-xi'), function(c) { c.hidden = +c.dataset.scI !== i; });
  sdStart(box.querySelector('.sc-xi[data-sc-i="' + i + '"]'));
});
function _scCard(name, s, y, file, last, i) {
  var r = s.row, div = _lgDiv(s.xi, y), side = function(g, f) { return lgSideOf(g, f.teams, name, s.theirXi); };
  var label = _esc(_scTeamLabel(name, s, file));
  var form = lgForm(file, name, s.theirXi);
  var pos = r.P ? '<p class="sc-pos"><b>' + _lgOrd(r.pos || 0) + '</b><span>of ' + s.n + ' · ' + _lgPts(r.pts || 0) + '</span>' + (form.length ? _lgFormBoxes(form) : '') + '</p>' +
      '<p class="sc-played">Played ' + r.P + ', won ' + (r.W || 0) + ', lost ' + (r.L || 0) + '</p>'
    : '<p class="sc-pos"><span>No games played yet.</span></p>';
  // their last three games, against anyone
  var games = file ? file.games.filter(function(g) { return side(g, file); }).sort(function(a, b) { return a.d < b.d ? 1 : a.d > b.d ? -1 : b.id - a.id; }).slice(0, 3) : [];
  var gHTML = games.map(function(g) {
    var me = side(g, file), them = me === 'h' ? 'a' : 'h', k = lgKindFor(lgResult(g, file.teams), me) || '–', card = lgHasCard(g);
    var inner = '<i class="sc-k ' + k + '">' + k + '</i><span class="sc-v">v ' + _esc(lgShort(file.teams[g[them]] || '', file.teams)) + '<small>' + _shortDate(g.d) + '</small></span>' +
      '<span class="sc-s">' + ((g.inn || []).some(function(q) { return q.r != null; }) ? _lgScore(g, me) + ' <small>v</small> ' + _lgScore(g, them) : '<small>' + ({ A: 'Abandoned', D: 'Drawn' }[k] || (/conced/i.test(g.res || '') ? 'Conceded' : 'No scores')) + '</small>') + '</span>';
    return card ? '<button type="button" class="sc-game" data-sc-game="' + (+g.id) + '" data-y="' + _esc(y) + '" data-xi="' + _esc(s.xi) + '">' + inner + '</button>' : '<div class="sc-game">' + inner + '</div>';
  }).join('');
  // their best players: this season, or last season while this one is young
  var theirs = function(f) { return f ? lgLeaderStats([f]).filter(function(p) { return _crestKey(lgClubOf(p.team)) === _crestKey(name) && (!s.theirXi || !lgXiOf(p.team) || lgXiOf(p.team) === s.theirXi); }) : []; };
  var ps = theirs(last), tag = 'last season';
  if (!ps.length) { ps = theirs(file); tag = 'this season'; }   // promoted or relegated: last season's file for this division doesn't have them
  var top = function(arr, f, line) { return arr.slice().sort(f).slice(0, 3).map(function(p) { return '<div class="sc-p"><b>' + _esc(p.name) + '</b><span>' + line(p) + '</span></div>'; }).join(''); };
  var bat = top(ps.filter(function(p) { return p.inns; }), function(a, b) { return b.runs - a.runs; }, function(p) { return p.runs + ' runs <small>' + p.inns + ' inns · HS ' + p.hs + (p.hsNo ? '*' : '') + '</small>'; });
  var bowl = top(ps.filter(function(p) { return p.wkts; }), function(a, b) { return b.wkts - a.wkts || a.bRuns - b.bRuns; }, function(p) { return p.wkts + ' wkt' + (p.wkts === 1 ? '' : 's') + ' <small>best ' + p.bw + '-' + p.br + '</small>'; });
  var twinNote = s.twins ? '<p class="fx-empty">They have two teams in this division, so their games and players aren’t shown here.</p>' : '';
  return '<section class="op-card sc-xi" data-sc-i="' + (i || 0) + '"' + (i ? ' hidden' : '') + ' aria-label="' + label + ' in the league">' +
    '<div class="sc-head"><p class="sc-eye">' + label + (div ? ' · ' + _esc(div) : '') + '</p>' + pos + '</div>' + twinNote +
    (s.twins ? '' : _sdDeepHTML(name, s.xi, s.theirXi, y)) +
    (gHTML ? '<h4>Their last games</h4><div class="sc-games">' + gHTML + '</div>' : '') +
    (bat || bowl ? '<div class="sc-two"><div class="sc-bat"><h4>Top batters, ' + tag + '</h4>' + (bat || '<p class="fx-empty">None yet.</p>') + '</div><div class="sc-bowl"><h4>Top bowlers, ' + tag + '</h4>' + (bowl || '<p class="fx-empty">None yet.</p>') + '</div></div>' : '') +
    '</section>';
}

// Home: the next game for each XI, with a Scout link (nothing shows in the off-season)
function _scNextRow(f) {
  return '<div class="sc-next"><span class="hb-gd">' + _shortDate(f.date) + '<small style="color:' + (MT_XIC[f.xi] || '#a8b3bd') + '">' + _esc(f.xi) + ' XI</small></span><span class="hb-go2">' + (crestHTML(f.opp, 'crest-xs') || '<span class="mt-nocrest"></span>') + '<span>' + _esc(f.opp) + '</span></span><span class="hb-gs">' + _esc(f.ha) + '</span>' +
    '<button type="button" class="sc-scout" data-scout="' + _esc(f.opp) + '" data-xi="' + _esc(f.xi) + '" aria-label="Scout ' + _esc(f.opp) + ', ' + _esc(f.xi) + ' XI fixture">Scout</button></div>';
}
function scNextUp() {
  hbFixtures(function(fx) {
    var el = document.getElementById('hb-next'); if (!el) return;
    var today = hbToday(), seen = {}, next = fx.filter(function(f) { if (f.date < today || seen[f.xi]) return false; seen[f.xi] = 1; return true; })
      .sort(function(a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : ((XI_ORDER.indexOf(a.xi) + 1) || 99) - ((XI_ORDER.indexOf(b.xi) + 1) || 99); });
    var pv = !next.length && typeof lgPreviewYear === 'function' && lgPreviewYear();   // before the fixtures are out: next season's preview instead
    el.innerHTML = netsHome() + (next.length ? '<div class="hb-latest-h"><h2>Next up</h2></div><div class="sc-nexts">' + next.map(_scNextRow).join('') + '</div><button type="button" class="hb-chip" onclick="whenAll(function(){coOpen(\'match\')})">Tips before you play</button>'
      : pv ? '<button type="button" class="hb-pv" onclick="showPage(\'league\');lgSetTab(\'preview\');window.scrollTo(0,0)"><b>The ' + _esc(pv) + ' season preview</b><span>Every division, where each team finished last year and the players to watch</span></button>' : '');
  });
}

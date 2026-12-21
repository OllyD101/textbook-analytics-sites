// ════ Scouting in depth: "Their side" on each league card — likely XI, how their best batters get out, our bowlers v them, how they play ════
// Loaded only when the section is opened: our bowlers v them reads every season's file for the division.
function _sdHow(h) {
  h = String(h || '').toLowerCase().trim();
  if (/^ct\b|^c\b|caught/.test(h)) return 'Caught';
  if (/^b$|^bowled/.test(h)) return 'Bowled';
  if (/^lbw/.test(h)) return 'LBW';
  if (/^st\b|stumped/.test(h)) return 'Stumped';
  if (/run out/.test(h)) return 'Run out';
  if (/hit wicket/.test(h)) return 'Hit wicket';
  return '';
}
function _sdNm(n) { return String(n || '').toLowerCase().replace(/\s+/g, ' ').trim(); }
// one key per player: the Play-Cricket id, or the id seen with that name elsewhere, or the name
function _sdKeys(files) { var ids = {}; files.forEach(function(f) { f.games.forEach(function(g) { (g.inn || []).forEach(function(i) { (i.bat || []).forEach(function(b) { if (b[1]) ids[_sdNm(b[0])] = b[1]; }); }); }); }); return function(b) { return b[1] || ids[_sdNm(b[0])] || 'n:' + _sdNm(b[0]); }; }
function _sdDeepHTML(name, xi, theirXi, y) {
  return '<details class="sc-deep" data-club="' + _esc(name) + '" data-xi="' + _esc(xi) + '" data-their="' + _esc(theirXi || '') + '" data-y="' + _esc(y) + '"><summary>Their side and how they play</summary><div class="sd-body" aria-live="polite"></div></details>';
}
document.addEventListener('toggle', function(e) {
  var d = e.target; if (!d.classList || !d.classList.contains('sc-deep') || !d.open || d.dataset.done) return;
  d.dataset.done = '1';
  var body = d.querySelector('.sd-body'); body.innerHTML = '<p class="fx-empty">Reading their scorecards…</p>';
  _sdLoad(d.dataset.club, d.dataset.xi, d.dataset.their, d.dataset.y).then(function(html) { if (document.body.contains(body)) body.innerHTML = html; })
    .catch(function() { if (document.body.contains(body)) body.innerHTML = '<p class="fx-empty">Couldn’t read their scorecards just now.</p>'; d.dataset.done = ''; });
}, true);
function _sdLoad(name, xi, theirXi, y) {
  return lgLoadIndex().then(function(idx) {
    if (!idx) throw new Error('no index');
    var seasons = lgSeasonsWithFiles(idx, xi), others = _lgXIs().filter(function(x) { return x !== xi && lgSeasonsWithFiles(idx, x).indexOf(String(y)) !== -1; });
    return Promise.all([Promise.all(seasons.map(function(s) { return lgFile(s, xi); })), Promise.all(others.map(function(x) { return lgFile(y, x); }))]).then(function(r) {
      if (r[0].concat(r[1]).some(function(f) { return !f; })) throw new Error('a file failed');   // a missing season would give wrong counts
      return _sdHTML(name, theirXi, y, r[0], r[1]);
    });
  });
}
function _sdHTML(name, theirXi, y, files, others) {
  var key = _crestKey(name), pid = _sdKeys(files.concat(others));
  var side = function(g, f) {   // an XI-less team of theirs counts only when it's their only team in that file (Welton 3rd XI and Welton Academy)
    var s = lgSideOf(g, f.teams, name, theirXi); if (!s || !theirXi || lgXiOf(f.teams[g[s]])) return s;
    return Object.keys(f.teams).filter(function(id) { return _crestKey(lgClubOf(f.teams[id])) === key; }).length > 1 ? null : s;
  };
  var recent = files.filter(function(f) { return +f.season >= +y - 1; });
  // every game of theirs, newest first, with their side and their innings
  var games = function(fs) {
    var out = [];
    fs.forEach(function(f) { f.games.forEach(function(g) { var s = side(g, f); if (s) out.push({ g: g, f: f, s: s, o: s === 'h' ? 'a' : 'h', inn: (g.inn || []).filter(function(i) { return i.t === g[s]; })[0] }); }); });
    return out.sort(function(a, b) { return a.g.d < b.g.d ? 1 : a.g.d > b.g.d ? -1 : b.g.id - a.g.id; });
  };
  var mine = games(recent), ss = mine.map(function(x) { return String(x.f.season); }).filter(function(v, i, a) { return a.indexOf(v) === i; }).sort();
  var span = ss.length ? (ss.length > 1 ? ss[0] + '–' + ss[ss.length - 1].slice(2) : ss[0]) : '';

  // ── likely XI: who batted in their last three scorecards, in their usual order
  var last3 = mine.filter(function(x) { return x.inn && x.inn.bat && x.inn.bat.length; }).slice(0, 3), P = {};
  last3.forEach(function(x) { x.inn.bat.filter(function(b) { return !/^absent/i.test(String(b[4] || '').trim()); }).forEach(function(b, i) { var k = pid(b), p = P[k] = P[k] || { name: b[0], n: 0, pos: 0, runs: 0 }; p.n++; p.pos += i + 1; p.runs += b[2] || 0; }); });
  var also = {};   // the same player turning out for another of their XIs this season
  others.forEach(function(f) { f.games.forEach(function(g) { (g.inn || []).forEach(function(i) {
    var t = f.teams[i.t] || ''; if (_crestKey(lgClubOf(t)) !== key || (theirXi && lgXiOf(t) === theirXi)) return;
    (i.bat || []).forEach(function(b) { var k = pid(b); if (P[k] && lgXiOf(t)) (also[k] = also[k] || {})[lgXiOf(t)] = 1; });
  }); }); });
  var xiRows = Object.keys(P).sort(function(a, b) { return P[b].n - P[a].n || P[a].pos / P[a].n - P[b].pos / P[b].n; }).slice(0, 11)
    .sort(function(a, b) { return P[a].pos / P[a].n - P[b].pos / P[b].n; }).map(function(k, i) {
      var p = P[k], tag = also[k] ? '<small class="sd-tag">also ' + Object.keys(also[k]).map(function(x) { return _esc(x) + ' XI'; }).join(', ') + '</small>' : '';
      return '<li><span class="sd-n">' + _esc(p.name) + '</span>' + tag + '<small>' + p.n + ' of ' + last3.length + ' · ' + p.runs + ' runs</small></li>';
    }).join('');
  var xiHTML = '<h4>Likely XI' + (last3.length ? ' <small>from their last ' + (last3.length === 1 ? 'scorecard' : last3.length + ' scorecards') + '</small>' : '') + '</h4>' +
    (xiRows ? '<ol class="sd-xi">' + xiRows + '</ol>' : '<p class="fx-empty">No scorecards of theirs yet.</p>');

  // ── danger men: their top three run scorers, and how they get out
  var D = {};
  mine.forEach(function(x) { (x.inn && x.inn.bat || []).forEach(function(b) {
    if (lgNoInnings(b[4])) return;
    var k = pid(b), p = D[k] = D[k] || { name: b[0], inns: 0, runs: 0, outs: 0, rb: 0, balls: 0, how: {} }; p.inns++; p.runs += b[2] || 0;
    if (typeof b[3] === 'number' && b[3] > 0) { p.rb += b[2] || 0; p.balls += b[3]; }
    if (!lgNotOut(b[4])) { p.outs++; var h = _sdHow(b[4]) || 'Other'; p.how[h] = (p.how[h] || 0) + 1; }
  }); });
  var danger = Object.keys(D).sort(function(a, b) { return D[b].runs - D[a].runs; }).slice(0, 3).map(function(k) {
    var p = D[k], hs = Object.keys(p.how).sort(function(a, b) { return p.how[b] - p.how[a]; });
    return '<div class="sd-man"><div class="sc-p"><b>' + _esc(p.name) + '</b><span>' + p.runs + ' runs <small>' + p.inns + ' inns · avg ' + (p.outs ? (p.runs / p.outs).toFixed(1) : '–') + (p.balls ? ' · SR ' + Math.round(100 * p.rb / p.balls) : '') + '</small></span></div>' +
      '<p class="sd-how">' + (hs.length ? 'Out ' + p.outs + ' time' + (p.outs === 1 ? '' : 's') + ': ' + hs.map(function(h) { return h + ' ' + p.how[h]; }).join(' · ') : 'Not out yet') + '</p></div>';
  }).join('');
  var dangerHTML = '<h4>Danger men' + (span ? ' <small>' + span + '</small>' : '') + '</h4>' + (danger ? '<div class="sd-danger">' + danger + '</div>' : '<p class="fx-empty">No scorecards of theirs yet.</p>');

  // ── our bowlers v them: who has got their batters out, every season on file
  var M = {}, since = '';
  games(files).forEach(function(x) {
    if (!lgIsHessle(x.f.teams[x.g[x.o]] || '') || !x.inn) return;
    (x.inn.bat || []).forEach(function(b) {
      var h = _sdHow(b[4]), bw = String(b[5] || '').trim(); if (!h || h === 'Run out' || !bw) return;
      var m = M[bw] = M[bw] || { w: 0, v: {} }; m.w++; m.v[b[0]] = (m.v[b[0]] || 0) + 1;
      if (!since || x.f.season < since) since = x.f.season;
    });
  });
  var match = Object.keys(M).sort(function(a, b) { return M[b].w - M[a].w; }).slice(0, 5).map(function(bw) {
    var m = M[bw], v = Object.keys(m.v).sort(function(a, b) { return m.v[b] - m.v[a]; }).slice(0, 3);
    return '<div class="sc-p"><b>' + _esc(bw) + '</b><span>' + m.w + ' wicket' + (m.w === 1 ? '' : 's') + '</span></div><p class="sd-how">' + v.map(function(n) { return _esc(n) + (m.v[n] > 1 ? ' ×' + m.v[n] : ''); }).join(' · ') + '</p>';
  }).join('');
  var matchHTML = '<h4>Our bowlers v them <small>' + (since ? 'league games since ' + since : '') + '</small></h4>' +
    (match ? '<div class="sd-match">' + match + '</div>' : '<p class="fx-empty">No league scorecards of us bowling at them yet.</p>');

  // ── how they play
  var R = { bf: { W: 0, L: 0 }, ch: { W: 0, L: 0 }, home: { W: 0, L: 0 }, away: { W: 0, L: 0 } }, first = [], inns = 0, allOut = 0;
  mine.forEach(function(x) {
    var k = lgKindFor(lgResult(x.g, x.f.teams), x.s), i0 = (x.g.inn || []).filter(function(i) { return i.r != null; })[0];
    if (x.inn && x.inn.r != null) { inns++; if (x.inn.w >= 10) allOut++; }
    var bf = i0 && i0.t === x.g[x.s]; if (bf) first.push(i0.r);   // every time they batted first, whatever the result
    if (k === 'W' || k === 'L') { R[x.s === 'h' ? 'home' : 'away'][k]++; if (i0) R[bf ? 'bf' : 'ch'][k]++; }
  });
  var wl = function(o) { return 'won ' + o.W + ', lost ' + o.L; };
  var avg = first.length ? Math.round(first.reduce(function(a, b) { return a + b; }, 0) / first.length) : null;
  var playHTML = '<h4>How they play' + (span ? ' <small>' + span + '</small>' : '') + '</h4><ul class="sd-play">' +
    '<li>Batting first: ' + wl(R.bf) + (avg != null ? '<small>average total ' + avg + '</small>' : '') + '</li>' +
    '<li>Chasing: ' + wl(R.ch) + '</li>' +
    '<li>Home: ' + wl(R.home) + ' · Away: ' + wl(R.away) + '</li>' +
    (inns ? '<li>Bowled out in ' + allOut + ' of ' + inns + ' innings</li>' : '') + '</ul>';

  return xiHTML + dangerHTML + matchHTML + playHTML;
}

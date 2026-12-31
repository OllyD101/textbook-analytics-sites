// ════ Search: the team, the league's players, and figures that were never written down ════
// "do we win more at home", "in the rain", "when we win the toss", "on Sundays": those games against all the others
var QX_SIDE = ['ha', 'situ', 'toss', 'wx', 'dow', 'months'], QX_SIDEW = { Home: ['at home', 'away'], Away: ['away', 'at home'], chase: ['chasing', 'batting first'], set: ['batting first', 'chasing'], bowlfirst: ['bowling first', 'batting first'], W: ['when we win the toss', 'when we lose it'], L: ['when we lose the toss', 'when we win it'], rain: ['in the rain', 'on other days'], dry: ['on dry days', 'on other days'], hot: ['on hot days', 'on other days'], cold: ['on cold days', 'on other days'], wind: ['on windy days', 'on other days'] };
function qxMoreWins(s) {
  var m = s.match(/^ (?:do|are|did|is) (?:we|hessle|the (?:1st|2nd|3rd)s?(?: xi)?) (?:do |play |perform |normally |usually |generally )*(win|lose|better|worse|good|more successful)(?: more| less)?(?: often| games| matches| of the time)* (.*)$/); if (!m || / (?:or|than|v) /.test(m[2])) return null;
  var x = s.match(/\b(1st|2nd|3rd)/), q = qxRead('results ' + m[2] + (x ? ' ' + x[1] + ' xi' : '')); if (q.left.length || q.which || q.bad || q.cant || q.P.length || q.conds.length || q.tgt || q.own || q.M.length) return null;
  var on = QX_SIDE.filter(function(k) { return Array.isArray(q[k]) ? q[k].length : q[k]; }); if (on.length !== 1) return null; q.res = null; var k = on[0], v = q[k], lose = m[1] === 'lose' || m[1] === 'worse';
  if (k === 'wx' && !QX.wx) return { q: q, r: { use: '*', wait: function() { return fetch('weather.json', { cache: 'no-cache' }).then(function(r) { return r.json(); }).then(function(j) { QX.wx = j.games || {}; }); }, html: '<div class="hb-card"><p class="hb-note">Looking up the weather…</p></div>' } };
  var rest = Object.assign({}, q); rest[k] = Array.isArray(v) ? [] : null; var g = qxGames(q), g0 = qxGames(rest), inn = [], out = [];
  qxData().res.forEach(function(r) { if (g0.f && !g0.f(r) || k === 'wx' && !QX.wx[r.k] || k === 'toss' && r.toss !== 'W' && r.toss !== 'L') return; (g.f(r) ? inn : out).push(r); });
  var A = qxTeam(inn), B = qxTeam(out); if (A.n < 5 || B.n < 5) return null;
  var a = lose ? A.L / A.n : A.W / A.n, b = lose ? B.L / B.n : B.W / B.n, all = (a * A.n + b * B.n) / (A.n + B.n), z = Math.abs(a - b) / Math.sqrt(all * (1 - all) * (1 / A.n + 1 / B.n) || 1), W = QX_SIDEW[v] || [k === 'dow' ? 'on ' + qxJoin(v.map(function(d) { return QX_DAY[d] + 's'; })) : 'in ' + qxJoin(v.map(function(n) { return QX_MO[n - 1]; })), 'the rest of the time'], pc = function(n) { return Math.round(100 * n) + '%'; }, verb = lose ? 'lost' : 'won';
  var say = z < 1.96 ? 'There’s not much in it: we’ve ' + verb + ' ' + pc(a) + ' ' + W[0] + ' and ' + pc(b) + ' ' + W[1] + '. That gap could easily be chance.' : (a > b ? 'Yes' : 'No, the other way round') + ': we’ve ' + verb + ' ' + pc(a) + ' ' + W[0] + ' and ' + pc(b) + ' ' + W[1] + '.';
  return { q: q, r: qxCard({ use: '*', title: lose ? 'Games lost' : 'Games won', scope: g0.t, say: say, body: [[W[0], A, a], [W[1], B, b]].map(function(o) { return qxLi('', o[0].charAt(0).toUpperCase() + o[0].slice(1), pc(o[2]), qxWDL(o[1]) + ' · ' + o[1].n + ' games'); }).join(''), notes: [k === 'wx' ? 'The weather is known for games from 2011.' : ''], foot: _hbBtn(k === 'wx' ? 'Weather' : 'Team trends', 'page', k === 'wx' ? 'weather' : 'trends') }) };
}
// The team's runs and wickets, extras and run-outs included: more than its batters and bowlers add up to
function qxTeamSum(q) {
  var k = qxMetric(q); if (q.P.length || q.M.length !== 1 || k !== 'runs' && k !== 'wk' || !q.sum || q.who || q.sup || q.low || q.conds.length || q.pos || q.lastN || q.firstN || q.min || q.them || q.lg || q.by || q.ask || q.cmpBy || q.per || q.unit || q.when || q.times) return null;
  var g = qxGames(q), L = qxData().res.filter(function(m) { return !g.f || g.f(m); }); if (!L.length) return null; var bat = k === 'runs', t = L.reduce(function(a, m) { return a + ((bat ? m.rs : m.wt) || 0); }, 0), K = new Set(L), own = (bat ? qxData().bat : qxData().bowl).reduce(function(a, r) { return a + (K.has(r.m) ? (bat ? r.runs : r.w) || 0 : 0); }, 0);
  return qxCard({ use: 'M res tgt own recent recentMonth low sum ', title: bat ? 'Team runs' : 'Wickets taken', scope: g.t, body: qxTop(_qxN(t), q.xi.length ? qxJoin(q.xi) + ' XI' : 'Hessle', L.length + (L.length === 1 ? ' game' : ' games')), notes: [own && own < t ? bat ? _qxN(own) + ' came off the bat. The rest are extras, and games with no scorecard.' : _qxN(own) + ' went to bowlers. The rest are run-outs, and games with no scorecard.' : ''], foot: _hbBtn('Team trends', 'page', 'trends') });
}
// Fours and sixes: whole seasons without any written down. Never "0"
function qxNoBounds(q) {
  if (!q.M.some(function(k) { return ['f4', 'f6', 'bd', 'bdr'].indexOf(k) !== -1; }) || !q.years) return null; var none = boundaryGaps().none; if (!q.years.every(function(y) { return none.indexOf(y) !== -1; })) return null;
  return qxCard({ use: '*', eye: 'NOT RECORDED', say: 'Fours and sixes weren’t written down in ' + qxJoin(q.years) + ', so I can’t tell.', foot: '<button type="button" class="hb-chip" onclick="gapOpen()">What’s missing</button>' });
}
// A name nobody at Hessle has: someone else in the divisions we play in, from the latest season's scorecards
function qxLeaguePlayer(q) {
  if (q.left.length !== 2 || q.P.length || q.which || q.left.some(function(w) { return w.length < 3 || /\d/.test(w); })) return null; var nm = q.left.join(' '); if (q.raw && q.raw.indexOf(' ' + nm + ' ') === -1) return null; var y = _lgCur(), X = _lgXIs(), key = y + '|' + X.join(); if (_lgPre(X[0], y)) { y = String(+y - 1); key = y + '|' + X.join(); }
  if (!QX_LGT[key]) return { use: '*', wait: function() { return Promise.all(X.map(function(x) { return lgFile(y, x).catch(function() { return null; }); })).then(function(f) { QX_LGT[key] = f; }); }, html: '<div class="hb-card"><p class="hb-note">Looking for them in the league…</p></div>' };
  var same = function(p) { var w = qxNorm(p.name).trim().split(' '), a = q.left; return w.join(' ') === nm || w[w.length - 1] === a[1] && (qxSameFirst(a[0], w[0]) || w[0].length === 1 && w[0] === a[0][0]); }, rows = [];
  QX_LGT[key].forEach(function(f, i) { if (f) lgLeaderStats([f]).filter(function(p) { return !lgIsHessle(p.team) && same(p); }).forEach(function(p) { rows.push({ p: p, d: f.division_name || X[i] + ' XI division' }); }); }); if (!rows.length) return null;
  var full = rows.filter(function(r) { return qxNorm(r.p.name).trim() === nm; }); if (full.length) rows = full; if (rows.length > 4) return null;
  return qxCard({ use: '*', eye: 'IN THE LEAGUE', title: y, body: rows.map(function(r) { var p = r.p; return '<div class="hb-sec" style="padding-left:0">' + _esc((p.name + ' · ' + lgClubOf(p.team).replace(/ CC$/, '')).toUpperCase()) + '</div><p class="hb-scope">' + _esc(r.d) + '</p>' + (p.inns ? qxLi('', 'Runs', _qxN(p.runs), p.inns + ' innings' + (p.outs ? ', average ' + (p.runs / p.outs).toFixed(1) : '') + ', best ' + p.hs + (p.hsNo ? '*' : '')) : '') + (p.balls ? qxLi('', 'Wickets', p.wkts, (p.wkts ? 'average ' + (p.bRuns / p.wkts).toFixed(1) + ', best ' + p.bw + '/' + p.br : 'economy ' + (6 * p.bRuns / p.balls).toFixed(2))) : ''); }).join(''), notes: ['League games in ' + y + ' only, from the divisions we play in.'], foot: _hbBtn('League leaders', 'page', 'league') });
}
// Questions read whole, by their wording: { q, r }, or null to leave them to the rest of search
var QX_THIS = '(?:in |this |last |the )*(?:20\\d\\d|season|year)';
function qxPhrase(s) {
  var m, q, g, L, d = qxData(), read = function(t) { var r = qxRead('results ' + t); return r.left.length || r.which || r.bad || r.cant || r.P.length || r.conds.length || r.M.length ? null : r; }, done = function(q, o) { return { q: q, r: qxCard(Object.assign({ use: '*' }, o)) }; };
  // net run rate, worked out as on Team Trends
  if ((m = s.match(/\b(?:(?:whats|what is|what was|our|hessles?|the|best|worst) )*(?:nrr|(?:net )?run ?rate)\b/)) && !/strike|required|league/.test(s)) {
    if (/best|worst/.test(m[0]) || !(q = read(s.replace(m[0], ' ').replace(/\b(?:of|for|our|is|was)\b/g, ' ')))) return null; g = qxGames(q); L = d.res.filter(function(x) { return !g.f || g.f(x); }).map(function(x) { return x.raw; });
    var rate = function(r, o) { var b = 0, n = 0; L.forEach(function(x) { if (!(x['Overs Batted'] > 0 && x['Overs Bowled'] > 0)) return; b += oversToBalls(x[o]); n += x[r] || 0; }); return b ? 6 * n / b : null; }, f = rate('Runs Scored', 'Overs Batted'), a = rate('Runs Conceded', 'Overs Bowled'); if (f === null) return null; var n = +f.toFixed(2) - +a.toFixed(2);
    return done(q, { title: 'Net run rate', scope: g.t, body: qxTop((n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toFixed(2), 'runs an over') + qxLi('', 'We score', f.toFixed(2), 'an over') + qxLi('', 'We concede', a.toFixed(2), 'an over'), notes: ['From games with both sides’ overs recorded. The league counts a full set of overs for a side that’s bowled out, so its figure can be different.'], foot: _hbBtn('Team trends', 'page', 'trends') });
  }
  // the slowest fifty: by strike rate over the whole innings, like the fastest
  if ((m = s.match(/^ (?:(?:whats|what is|what was|who (?:has|scored|made|hit|got)) )?(?:the |our )*slowest (?:ever )?(50|fift(?:y|ies)|half centur(?:y|ies)|100|hundreds?|tons?|centur(?:y|ies))s? (.*)$/)) && (q = read(m[2]))) { var qi = qxQuickInns(q, /^(?:50|f|half)/.test(m[1]) ? 50 : 100, true); return qi && { q: q, r: Object.assign(qi, { use: '*' }) }; }
  // most runs in a player's first season on record
  if ((m = s.match(/\b(?:in |during )(?:a |an |his |their |the |any )*(?:debut|first|1st) (?:ever )?(?:season|year)\b/)) && / most | best | highest | top /.test(s)) {
    q = qxRead(s.replace(m[0], ' ')); var k = qxMetric(q); if (q.left.length || q.which || q.bad || q.cant || q.conds.length || q.P.length || q.years || !k || !QX_M[k] || QX_M[k].rate || k === 'hs' || k === 'best') return null;
    var first = {}, y0 = d.years[0]; d.play.forEach(function(r) { if (!first[r.p] || r.m.y < first[r.p]) first[r.p] = r.m.y; }); var o = qxOpts(q, { unit: 'season' });
    L = qxTally(o).filter(function(a) { return a.u === first[a.p] && a.u > y0 && qxVal(k, a); }).sort(qxSort(k)); if (!L.length) return null; var v = function(a) { return _qxN(qxVal(k, a)); };
    return done(q, { title: QX_M[k].L, scope: 'In a player’s first season · ' + o.g.t, body: qxTop(v(L[0]), L[0].p, 'in ' + L[0].u, L[0].p) + qxMore(L.slice(1).map(function(a, i) { return qxLi(i + 2, a.p, v(a), 'in ' + a.u, a.p); }), 5), notes: ['The records start in ' + y0 + ', so that season is left out: nobody’s first can be told apart. Early seasons are thin, so a few of these may have played before.'] });
  }
  // the toss in the last game
  if (/^ (?:who|did we) (?:won|win|lose|lost) the toss (?:in )?(?:the |our )?(?:last|latest|most recent) (?:game|match|time|week|weekend|saturday) $/.test(s)) {
    q = qxRead('last result'); L = TEAMS.map(function(t) { return d.res.filter(function(x) { return x.t === t; }).pop(); }).filter(Boolean).sort(function(a, b) { return b.i - a.i; });
    return done(q, { title: 'The toss, last time out', body: L.map(function(x) { return qxLi('', x.t + ' XI', x.toss === 'W' ? 'Hessle' : qxShort(x.o), qxGameName(x) + (x.bf ? ', we batted first' : ', we fielded first'), '', qxMk(x)); }).join(''), notes: ['Where nobody recorded the toss, it’s down as the other side’s.'] });
  }
  // another club's row in our tables: "how many points did Cottingham get", "where did Swanland finish"
  if ((m = s.match(new RegExp('^ (?:how many points (?:did|do|have|has) ([a-z ]+?) (?:get|got|have|win|won|finish (?:on|with)|end up with)|(?:where|what position) (?:did|do|are|is) ([a-z ]+?) (?:finish|come|in the (?:league|table))|([a-z ]+?) (?:league |table )?(?:position|points)(?: in the (?:league|table))?)( ' + QX_THIS + ')? $')))) {
    var nm = ' ' + (m[1] || m[2] || m[3]).trim() + ' ', cur = _lgCur(), y = (q = read(m[4] || '')) && q.years ? q.years : [cur], rows = []; if (!q || / we | hessle | us | the /.test(nm)) return null;
    y.forEach(function(yr) { _lgXIs().forEach(function(x) { if (_lgPre(x, yr)) return; var R = _lgRows(x, yr); R.forEach(function(r, i) { var c = qxNorm(r.short || lgShort(r.team, {})); if (!r.isHessle && (c === nm || c.replace(/ (?:town|cc) $/, ' ') === nm || c.indexOf(nm + 'cc ') === 0)) rows.push({ y: yr, x: x, r: r, pos: r.pos || i + 1, of: R.length }); }); }); }); if (!rows.length) return null;
    return done(q, { eye: 'LEAGUE TABLE', title: (rows[0].r.short || rows[0].r.team) + ', ' + y.join(', '), body: rows.map(function(o) { return qxLi('', _lgDiv(o.x, o.y) || o.x + ' XI’s division', o.r.pts + ' points', _lgOrd(o.pos) + ' of ' + o.of + (o.r.W !== undefined ? ', won ' + o.r.W + ', lost ' + (o.r.L || 0) : '')); }).join(''), notes: ['From the divisions our XIs play in.'], foot: _hbBtn('Open the tables', 'page', 'league') });
  }
  return null;
}

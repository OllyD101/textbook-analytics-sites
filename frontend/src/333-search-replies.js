// ════ Search, part 3 of 3: the answers ════
// Each kind of question has a function that answers it, and says which parts of the question it used. If the question has a part it
// didn't use, that answer is thrown away and the next is tried; with none left, search says what it couldn't do.
var QX_PARTS = ['pos', 'lastN', 'firstN', 'min', 'conds', 'unit', 'by', 'ask', 'cmpBy', 'streak', 'without', 'when', 'debut', 'goal', 'mile', 'close', 'fast', 'cmp', 'form', 'howmany', 'times', 'lg', 'tab', 'them', 'nth', 'top',
  'got', 'how', 'mates', 'margin', 'nem', 'never', 'next', 'finish', 'danger', 'safe', 'wkt', 'low', 'pred', 'res', 'tgt', 'own', 'recent', 'allout', 'cur', 'M', 'P', 'score', 'allxi', 'only', 'recentMonth', 'dfd', 'both', 'calc', 'good', 'mg', 'notP', 'whow', 'per', 'squad', 'eachw', 'comb', 'agg', 'ever', 'clubs'];
// which games: an answer has these covered when it asked qxGames for them, or names them itself
var QX_GAMES = ['opp', 'xi', 'years', 'notYears', 'months', 'dow', 'day', 'from', 'to', 'ha', 'situ', 'toss', 'wx', 'easter'];
var QX_WXT = { rain: ['in the rain', function(w) { return w.r >= 1; }], dry: ['on dry days', function(w) { return w.r < 0.2; }], hot: ['on hot days (22° or more)', function(w) { return w.t >= 22; }], cold: ['on cold days (under 15°)', function(w) { return w.t < 15; }], wind: ['on windy days (gusts of 45 km/h or more)', function(w) { return w.g >= 45; }] };
function qxJoin(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
function qxEaster(y) { var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, g = Math.floor((8 * b + 13) / 25), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114, x = new Date(y, Math.floor(n / 31) - 1, n % 31 + 2); return x.getFullYear() + '-' + qxPad(x.getMonth() + 1) + '-' + qxPad(x.getDate()); }   // Easter Monday
function qxOrd(n) { return n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th'); }
function qxDay(d) { var x = _isoDay(d); return x.getDate() + ' ' + QX_MO[x.getMonth()] + ' ' + x.getFullYear(); }
function qxOpWords(c) { return c.op === '>' ? 'more than ' + _qxN(c.n) : c.op === '>=' ? _qxN(c.n) + ' or more' : c.op === '<' ? 'fewer than ' + _qxN(c.n) : c.op === '<=' ? _qxN(c.n) + ' or fewer' : c.op === '..' ? c.n + ' to ' + c.n2 : _qxN(c.n); }
// ---- which games count, and how to say so
function qxGames(q, but) {
  but = but || ''; QX.gu = QX.gu || {}; QX_GAMES.forEach(function(k) { if (but.indexOf(k) === -1 && !(k === 'situ' && but.indexOf('bf') !== -1)) QX.gu[k] = 1; }); var f = [], w = [], d = qxData(), no = function(k) { return but.indexOf(k) !== -1; };
  var add = function(fn, words) { f.push(fn); if (words) w.push(words); };
  if (q.xi.length && !no('xi')) add(function(m) { return q.xi.indexOf(m.t) !== -1; }, qxJoin(q.xi.map(function(x) { return x + ' XI'; })));
  else if (selTeams.size && !no('xi') && !q.allxi) { add(function(m) { return selTeams.has(m.t); }, teamFilterLabel()); q.site = true; }
  if (q.opp.length && !no('opp')) add(function(m) { return q.opp.indexOf(m.o) !== -1; }, 'v ' + qxJoin(q.opp.map(qxShort)));
  if (q.day) add(function(m) { return m.d.slice(5) === q.day.md && (!q.day.y || m.d.slice(0, 4) === q.day.y); }, _isoDay('2000-' + q.day.md).getDate() + ' ' + QX_MO[+q.day.md.slice(0, 2) - 1] + (q.day.y ? ' ' + q.day.y : ''));
  if (q.years && !no('years')) { var Y = q.years.slice().sort(), run = Y.length > 1 && +Y[Y.length - 1] - Y[0] === Y.length - 1; add(function(m) { return Y.indexOf(m.y) !== -1; }, Y.length > 2 && run ? Y[0] + '–' + Y[Y.length - 1] : qxJoin(Y)); }
  else if (selYears.size && !q.day && !q.from && !q.recent && !no('years')) { add(function(m) { return selYears.has(m.y); }, yearFilterLabel()); q.site = true; }
  if (q.notYears) add(function(m) { return q.notYears.indexOf(m.y) === -1; }, 'not ' + q.notYears.join(', '));
  if (q.from) add(function(m) { return m.d >= q.from; }, 'since ' + QX_MO[+q.from.slice(5, 7) - 1] + ' ' + q.from.slice(0, 4)); if (q.to) add(function(m) { return m.d < q.to; }, 'before ' + QX_MO[+q.to.slice(5, 7) - 1] + ' ' + q.to.slice(0, 4));
  if (q.months.length) add(function(m) { return q.months.indexOf(m.mo) !== -1; }, qxJoin(q.months.map(function(x) { return QX_MO[x - 1]; })));
  if (q.easter) add(function(m) { return m.d === qxEaster(+m.y); }, 'Easter Monday');
  if (q.dow.length) add(function(m) { return q.dow.indexOf(m.dow) !== -1; }, q.bank ? 'bank holiday Mondays' : qxJoin(q.dow.map(function(x) { return QX_DAY[x] + 's'; })));
  if (q.recent) { var end = d.res.filter(function(m) { return (!q.xi.length || q.xi.indexOf(m.t) !== -1) && (!q.opp.length || q.opp.indexOf(m.o) !== -1); }).slice(-1)[0], t0 = end ? _isoDay(end.d) : 0; add(function(m) { return end && t0 - _isoDay(m.d) < 3 * 864e5; }, 'the last weekend played'); }
  if (q.recentMonth) { var lm = d.last.slice(0, 7); add(function(m) { return m.d.slice(0, 7) === lm; }, QX_MO[+lm.slice(5) - 1] + ' ' + lm.slice(0, 4) + ', the last month played'); }
  if (q.ha) add(function(m) { return m.ha === q.ha; }, q.ha === 'Home' ? 'at home' : 'away');
  var bf = q.bf !== undefined ? q.bf : q.situ ? q.situ === 'set' || q.situ === 'defend' : undefined;
  if (bf !== undefined && !no('bf')) add(function(m) { return !m.off && m.bf === bf; }, q.tgt || q.own && q.bf ? '' : { chase: 'chasing', set: 'batting first', defend: 'defending', bowlfirst: 'bowling first' }[q.situ] || (bf ? 'batting first' : 'chasing'));
  if (q.toss) add(function(m) { return m.toss === q.toss && !m.off; }, q.toss === 'W' ? 'toss won' : 'toss lost');
  if (q.res && q.res !== 'WL' && !no('res')) add(function(m) { return m.res === q.res; }, { W: 'in wins', L: 'in defeats', D: 'in draws', T: 'in ties', A: 'abandoned games' }[q.res]);
  if (q.tgt) add(function(m) { return !m.off && !m.bf && qxHas(q.tgt.op, m.rc + 1, q.tgt.n); }, 'chasing ' + qxOpWords(q.tgt));
  if (q.own) add(function(m) { return !m.off && qxHas(q.own.op, m.rs, q.own.n) && (!q.allout || m.wl >= 10); }, (q.allout ? 'all out for ' : q.bf ? 'defending ' : 'when we score ') + qxOpWords(q.own));
  if (q.wx) { var W = QX.wx || {}; add(function(m) { var g = W[m.k]; return !!g && QX_WXT[q.wx][1](g); }, QX_WXT[q.wx][0]); }
  if (q.withP) add(function(m) { return q.withSet.has(m.k) === !q.withNot; }, (q.withNot ? 'without ' : 'when ') + q.withP + (q.withNot ? '' : q.withWords || ' plays'));
  w = w.filter(Boolean); var timed = !!(q.years || q.notYears || q.day || q.from || q.to || q.recent || q.recentMonth || selYears.size);
  return { f: f.length ? function(m) { return f.every(function(x) { return x(m); }); } : null, w: w, t: w.concat(timed ? [] : ['all seasons']).join(' · '), timed: timed };
}
function qxOpts(q, o) {   // the tally's options for this question
  var g = qxGames(q, o && o.but); o = Object.assign({ match: g.f, pos: q.pos }, o || {}); o.g = g;
  var ln = q.lastN || q.firstN;
  if (ln) { var u = ln.said ? ln.u : q.bowlish || q.M.some(function(k) { return QX_M[k] && QX_M[k].c === 'Bowling'; }) ? 'bowl' : q.M.some(function(k) { return QX_M[k] && QX_M[k].c === 'Batting'; }) ? 'bat' : 'play';
    o.allow = q.lastN ? qxLastN({ match: g.f, pos: q.pos }, ln.n, u, o.only) : qxFirstN({ match: g.f, pos: q.pos }, ln.n, u, o.only); g.w.push((o.only || o.team ? '' : 'each player’s ') + (q.lastN ? 'last ' : 'first ') + ln.n + ' ' + { bat: 'innings', bowl: 'spells', play: 'games' }[u]); g.timed = true; g.t = g.w.join(' · '); }
  if (q.pos) { g.w.push(q.pos.length === 2 ? 'opening' : q.pos.length > 2 ? 'batting ' + q.pos[0] + ' to ' + q.pos[q.pos.length - 1] : 'batting at ' + q.pos[0]); g.t = g.w.concat(g.timed ? [] : ['all seasons']).join(' · '); }
  return o;
}
function qxFirstN(o, n, kind, players) { var seen = {}, out = {}; qxData()[kind].forEach(function(r) { if ((!players || players.has(r.p)) && (!o.match || o.match(r.m)) && (!o.pos || o.pos.indexOf(r.pos) !== -1)) (seen[r.p] = seen[r.p] || []).push(r.m.k); }); Object.keys(seen).forEach(function(p) { out[p] = new Set(seen[p].slice(0, n)); }); return out; }
// ---- drawing
function qxTop(val, who, small, face, cap) { return '<div class="hb-top">' + (face ? _hbFace(face, 'lg gold') : '') + '<div>' + (cap ? '<small>' + _esc(cap) + '</small>' : '') + '<div class="hb-topv"><b>' + _esc(val) + '</b>' + (who ? '<span>' + _esc(who) + '</span>' : '') + '</div>' + (small ? '<small class="hb-dim">' + _esc(small) + '</small>' : '') + '</div></div>'; }
function qxLi(n, name, val, small, face, mk) {
  var in1 = '<span class="hb-rk">' + n + '</span>' + (face ? _hbFace(face) : '') + '<span class="hb-ln">' + _esc(name) + (small ? ' <small class="hb-dim">' + _esc(small) + '</small>' : '') + '</span><b>' + _esc(val) + '</b>';
  return mk ? '<button type="button" class="hb-li hb-lib" data-mc="' + _esc(mk) + '">' + in1 + '</button>' : face ? '<button type="button" class="hb-li hb-lib" data-go="player" data-v="' + _esc(face) + '">' + in1 + '</button>' : '<div class="hb-li">' + in1 + '</div>';
}
function qxMk(m) { return m.off ? '' : m.d + '|' + m.t + '|' + m.o; }
function qxMore(items, n) { return items.length <= n ? items.join('') : items.slice(0, n).join('') + '<div class="hb-rest" hidden>' + items.slice(n, 60).join('') + '</div><button type="button" class="hb-chip hb-all" onclick="this.previousElementSibling.hidden=false;this.remove()">Show ' + (Math.min(60, items.length) - n) + ' more</button>'; }
function qxCard(o) {
  var say = o.say ? '<p class="hb-say">' + _esc(o.say) + '</p>' : '';
  return { use: o.use || '', html: '<div class="hb-card"><div class="hb-card-h"><span class="hb-eye2">' + (o.eye || 'ANSWER') + '</span>' + (o.title ? '<small>' + _esc(o.title) + '</small>' : '') + '</div>' + (o.scope ? '<p class="hb-scope">' + _esc(o.scope) + '</p>' : '') + say + (o.body || '') +
    (o.notes || []).filter(Boolean).map(function(n) { return '<p class="hb-note">' + _esc(n) + '</p>'; }).join('') + (o.foot ? '<div class="hb-foot">' + o.foot + '</div>' : '') + '</div>' };
}
function qxNone(q, g, use, what) { return qxCard({ use: use, scope: g.t, say: 'Nothing on record for that' + (what ? ': ' + what : '') + '.', foot: '' }); }
function qxProfileBtn(p) { return _hbBtn('Open profile', 'profile', p); }
var QX_CITE = 'Balls faced are only fully recorded from 2025 (most innings from 2021), so this covers the innings that have them.';
function qxNotes(q, k) { return [QX_M[k] && (QX_M[k].balls || QX_M[k].base === 'ri') ? QX_CITE : '', q.wx ? 'The weather is known for games from 2011.' : '', ['f4', 'f6', 'bd', 'bdr'].indexOf(k) !== -1 ? boundaryNote(q.years) : '', k === 'f50' ? 'Hundreds are counted too.' : '']; }
// ---- 1. a measure for one player, one team, or ranked
function qxMetric(q) { return q.M.filter(function(k) { return QX_M[k]; })[0]; }
function qxGuess(q) {   // nothing said about what to count
  if (qxMetric(q)) return qxMetric(q);
  if (q.keepish) return 'kdis'; if (q.bowlish) return 'wk'; if (q.batish) return 'runs'; return q.has(/\bfield(?:er|ers|ing)?\b/) ? 'dis' : null;
}
var QX_USE1 = 'notP conds pos lastN firstN min unit nth top low M P res tgt own recent recentMonth list ';
function qxFloor(q, k, rows, U) {   // the least anyone needs for an average to count: what was asked for, or 10, eased when nobody has that many
  var M = QX_M[k], b = { overs: ['b', 6, 'overs'], wickets: ['w', 1, 'wickets'], runs: ['br', 1, 'runs'], games: ['g', 1, 'games'], matches: ['g', 1, 'games'], balls: ['rb', 1, 'balls'], innings: ['bi', 1, 'innings'], spells: ['sp', 1, 'spells'] };
  if (q.min) { var u = q.min.u === 'innings' && M.base === 'ri' ? ['ri', 1, 'innings with balls recorded'] : b[q.min.u] || [M.base, 1, QX_BASE[M.base][1]]; return { t: 'Minimum ' + q.min.n + ' ' + u[2], rows: rows.filter(function(a) { return a[u[0]] >= q.min.n * u[1] && qxVal(k, a) !== null; }) }; }
  if (!M.rate && !q.low) return { t: '', rows: rows };
  var base = M.rate || M.base, steps = U ? [5, 3, 1] : k === 'winp' ? [15, 10, 5, 3, 1] : [10, 5, 3, 1], got = null;
  steps.some(function(n) { var r = rows.filter(function(a) { return a[base] >= n && qxVal(k, a) !== null; }); if (r.length >= (n > 1 ? 3 : 0)) { got = { t: n > 1 ? 'Minimum ' + n + ' ' + (M.rw || QX_BASE[base][1]) : '', rows: r }; return true; } return false; });
  return got;
}
function qxSort(k, low) { var M = QX_M[k], dir = (M.low ? 1 : -1) * (low && !(M.bad && !M.low) ? -1 : 1); return function(a, b) { return dir * (qxVal(k, a) - qxVal(k, b)) || a[M.base] - b[M.base] || (a.p < b.p ? -1 : 1); }; }
function qxSup(k, low, U) { var M = QX_M[k]; return k === 'rate' && U === 'game' ? (low ? 'Lowest' : 'Highest') + ' match rating' : k === 'hs' ? low ? 'Lowest best score' : 'Highest score' : k === 'best' ? 'Best figures' : k === 'ar' ? 'Best all-rounders, by runs plus 20 a wicket' : M.rate ? (low ? 'Worst ' : 'Best ') + M.n : (low && !M.bad ? 'Fewest ' : 'Most ') + M.n; }
// "most runs and wickets in 2026": a short list for each
function qxRanks(q) {
  if (!q.sup && !q.low || q.them || q.lg) return null; var U = q.unit, o = qxOpts(q, { rate: true, unit: U }), rows = qxTally(o), n = q.top || 3;
  return qxCard({ use: QX_USE1, title: 'Leaders', scope: o.g.t, body: q.M.filter(function(x) { return QX_M[x]; }).map(function(k) { var f = qxFloor(q, k, rows, U), L = f.rows.filter(function(a) { return q.low || qxVal(k, a); }).sort(qxSort(k, q.low)).slice(0, n); return '<div class="hb-sec" style="padding-left:0">' + _esc((qxSup(k, q.low) + (U ? ' in a ' + QX_UNIT[U].n : '') + (f.t ? ' (' + f.t.toLowerCase() + ')' : '')).toUpperCase()) + '</div>' + (L.length ? L.map(function(a, i) { return qxLi(i + 1, a.p + (U ? ' — ' + QX_UNIT[U].l(a.u) : ''), qxShow(k, a), qxBase(k, a), a.p); }).join('') : '<p class="hb-note">Nobody yet.</p>'); }).join('') });
}
function qxRank(q) {
  var k = qxGuess(q); if (q.M.filter(function(x) { return QX_M[x]; }).length > 1) return q.P.length || q.conds.length || q.nth || q.per || !q.multi && !/ (?:and|or|&) /.test(q.said) ? null : qxRanks(q); if (q.conds.length && (q.conds.some(function(c) { return !QX_M[c.k] || c.k === k || c.op === 'n'; }) || !(q.sup || q.low || q.who && q.M.length))) return null; if (k === 'winp' && !q.who && !q.sup && !q.low) return null; if (!k || (q.P.length && !q.unit) || q.them || q.lg || (q.we && q.sum && !q.who && !q.sup)) return null;
  if (q.per) return qxPer(q, k);
  if (q.low && QX_M[k].base === 'g' && k === 'gm') return null; if (!q.M.length && q.low) k = { runs: 'avg', wk: 'bavg' }[k] || k;
  if (!q.M.length && !(q.who || q.sup || q.low || q.top)) return null;
  var U = q.unit, o = qxOpts(q, { unit: U, rate: QX_M[k].rates, only: q.P.length ? new Set(q.P) : null }), rows = qxTally(o), fl = qxFloor(q, k, rows, U), L = fl.rows.filter(function(a) { return q.notP.indexOf(a.p) === -1; }).filter(function(a) { return q.conds.every(function(c) { return qxHas(c.op, qxVal(c.k, a), c.n, c.n2); }); }).filter(function(a) { var v = qxVal(k, a); return v !== null && (v > 0 || q.low || QX_M[k].rate); }).sort(qxSort(k, q.low));
  var use = QX_USE1 + (q.score ? 'score ' : '');
  if (!L.length) return qxNone(q, o.g, use);
  var inG = U && U !== 'game' ? ' in a ' + (U === 'monthof' ? 'month' : QX_UNIT[U].n) : U === 'game' ? (k === 'hs' || k === 'best' ? '' : ' in a game') : '';
  var name = function(a) { return U === 'game' ? a.p : U ? a.p + ' — ' + QX_UNIT[U].l(a.u) : a.p; };
  var sub = function(a) { var M = QX_M[k], gm = M.gm ? M.gm(a) : null; return U === 'game' ? a.m.t + ' XI ' + qxGameName(a.m) : gm ? gm.t + ' XI ' + qxGameName(gm) : k === 'gm' ? '' : qxBase(k, a); };
  var mk = function(a) { var M = QX_M[k]; return U === 'game' ? qxMk(a.m) : M.gm ? qxMk(M.gm(a)) : ''; };
  var i0 = q.nth ? q.nth - 1 : 0, a0 = L[i0]; if (!a0) return qxNone(q, o.g, use, 'only ' + L.length + ' to choose from');
  var tied = L.filter(function(a) { return qxVal(k, a) === qxVal(k, a0); }).length, v0 = qxShow(k, a0), rk = 0, last = null;
  var ranks = L.map(function(a, i) { var v = qxVal(k, a); if (v !== last) { rk = i + 1; last = v; } return rk; });
  var body = qxTop(v0, name(a0), (q.nth ? qxOrd(q.nth) + ' on the list · ' : '') + sub(a0) + (tied > 1 && !QX_M[k].rate ? ' · level with ' + (tied - 1) + ' other' + (tied > 2 ? 's' : '') : ''), U === 'game' || !U ? a0.p : '');
  var li = L.map(function(a, i) { return i === i0 ? '' : qxLi(ranks[i], name(a), qxShow(k, a), sub(a), mk(a) ? '' : a.p, mk(a)); }).filter(Boolean);
  return qxCard({ use: use, title: QX_M[k].L, scope: [qxSup(k, q.low, U) + inG + (q.notP.length ? ' excluding ' + qxJoin(q.notP) : '') + (q.conds.length ? ' with ' + qxJoin(q.conds.map(function(c) { return c.op === '<' && c.n === 1 ? 'no ' + QX_M[c.k].n : qxOpWords(c) + ' ' + QX_M[c.k].n; })) : ''), o.g.t, fl.t].filter(Boolean).join(' · '), body: body + qxMore(li, q.top ? Math.max(1, q.top - 1) : 4), notes: qxNotes(q, k).concat(!q.M.length && !q.low && !U ? [qxAlso(q, k, o, rows)] : []), foot: qxFull(q) });
}
// "best batter" is a matter of opinion: say how it was judged, and who leads by average
function qxAlso(q, k, o, rows) {
  var r = { runs: 'avg', wk: 'bavg' }[k]; if (!r) return ''; var L = qxFloor(q, r, rows, null), a = L && L.rows.slice().sort(qxSort(r))[0]; return a ? 'Judged by most ' + QX_M[k].n + '. By average it’s ' + a.p + ', ' + qxShow(r, a) + (L.t ? ' (' + L.t.toLowerCase() + ')' : '') + '.' : '';
}
function qxSameYears(q, s) { var Y = qxData().years.filter(function(y) { return (!s.yearfrom || y >= s.yearfrom) && (!s.yearto || y <= s.yearto); }); return q.years ? Y.join() === q.years.slice().sort().join() : !s.yearfrom && !s.yearto; }
// the same question set up in Stat Query, when Stat Query can hold all of it
function qxFull(q) { var s = null; try { s = askParse(q.text); } catch (e) {} q.sq = !!(s && s.meas && !s.blocked && !s.suggest.length && !(s.unknown || []).length && !(s.dropped || []).length && !q.months.length && !q.dow.length && !q.wx && !q.tgt && !q.own && !q.lastN && !q.firstN && !q.day && !q.withP && !q.notYears && !q.nth && q.unit !== 'game' && q.unit !== 'monthof' && qxSameYears(q, s) && !q.alts.length && q.opp.length < 2 && q.xi.length < 2 && !q.toss && !(q.pos && q.pos.length > 2)); return q.sq ? '<button type="button" class="hb-chip strong" data-go="full">Open in Stat Query ' + _hbIco(HB_I.arrow) + '</button>' : ''; }
// "wickets per game", "runs per innings": a count shared over games, innings or spells
function qxPer(q, k) {
  var M = QX_M[k], b = q.per, lab = { g: 'game', bi: 'innings', sp: 'spell' }[b]; if (M.rate || M.gm || M.c === 'Games' || (q.P.length > 1) || q.unit || q.conds.length || q.nth) return null; if (b === 'bi' && M.c === 'Bowling') b = 'sp';
  var one = q.P.length === 1, team = !one && !q.who && !q.sup && !q.low, o = qxOpts(q, { only: one ? new Set(q.P) : null, team: team }), v = function(a) { return a[b] ? qxVal(k, a) / a[b] : null; }, rows = qxTally(o).filter(function(a) { return v(a) !== null && q.notP.indexOf(a.p) === -1; }), n = q.min ? q.min.n : 10, L = one || team ? rows : rows.filter(function(a) { return a[b] >= n; }), use = QX_USE1 + 'per times ';
  if (!L.length) return qxNone(q, o.g, use); L.sort(function(x, y) { return (q.low ? 1 : -1) * (v(x) - v(y)); }); var un = QX_BASE[b][1], sm = function(a) { return qxPlural(k, qxVal(k, a)) + ' in ' + _qxN(a[b]) + ' ' + un; }, f = function(a) { return v(a).toFixed(v(a) < 10 ? 2 : 1); };
  return qxCard({ use: use, title: M.L + ' per ' + lab, scope: (q.notP.length ? 'excluding ' + qxJoin(q.notP) + ' · ' : '') + o.g.t + (one || team ? '' : ' · Minimum ' + n + ' ' + un), body: qxTop(f(L[0]), one ? q.P[0] : team ? 'Hessle' : L[0].p, sm(L[0]), L[0].p, M.n.charAt(0).toUpperCase() + M.n.slice(1) + ' per ' + lab) + qxMore(L.slice(1).map(function(a, i) { return qxLi(i + 2, a.p, f(a), sm(a), a.p); }), q.top ? q.top - 1 : 4), foot: one ? qxProfileBtn(q.P[0]) : '' });
}
function qxValue(q) {   // "how many wickets has Connell taken in August", "Callis average at 3", "how many hundreds have Hessle scored"
  var team = !q.P.length; if (q.P.length > 1 || q.them || q.lg) return null; if (team && !(q.we || q.xi.length || q.sum) ) return null; if (team && (q.who || q.sup || q.low)) return null;
  var ks = q.M.filter(function(k) { return QX_M[k]; }); if (team && ks.length && ['gm', 'won', 'lost', 'winp'].indexOf(ks[0]) !== -1) return null; if (!ks.length) { var gk = q.P.length && qxGuess(q); if (gk && (q.batish || q.bowlish || q.keepish) && !q.sup) ks = q.bowlish ? ['wk', 'bavg', 'econ'] : q.batish ? ['runs', 'avg', 'sr'] : ['kdis']; else return null; }
  if (q.unit || q.notP.length) return null; if (q.per) return qxPer(q, ks[0]);
  var p = q.P[0], o = qxOpts(q, { team: team, only: team ? null : new Set([p]), rate: ks.some(function(k) { return QX_M[k].rates; }) }), a = qxTally(o)[0], use = QX_USE1.replace('min ', '').replace('nth top low ', '').replace('unit ', '').replace('conds ', '') + 'times ', k = ks[0];
  if (!a) return qxNone(q, o.g, use, p ? p + ' has no games that fit' : '');
  var M = QX_M[k], v = qxShow(k, a), gm = M.gm && qxVal(k, a) !== null ? M.gm(a) : null;
  var rest = ks.slice(1).map(function(x) { return qxLi('', QX_M[x].L, qxShow(x, a), qxBase(x, a)); }).join('');
  var more = ''; if (!team && ks.length === 1) { var sib = { runs: ['avg', 'hs', 'f50'], avg: ['runs', 'hs'], wk: ['bavg', 'best', 'econ'], bavg: ['wk', 'econ', 'best'], econ: ['wk', 'bavg'], f50: ['f100', 'hs'], f100: ['f50', 'hs'], hs: ['runs', 'avg'], ct: ['gm'], sr: ['runs', 'balls'], best: ['wk', 'w5'] }[k] || []; more = '<p class="hb-note">' + sib.map(function(x) { return qxVal(x, a) === null ? '' : _esc(QX_M[x].n.charAt(0).toUpperCase() + QX_M[x].n.slice(1)) + ' <b>' + _esc(qxShow(x, a)) + '</b>'; }).filter(Boolean).join(' · ') + '</p>'; }
  return qxCard({ use: use, title: M.L, scope: o.g.t, body: (gm ? '<div data-mc="' + _esc(qxMk(gm)) + '" class="hb-tap">' : '') + qxTop(v, team ? (q.xi.length ? qxJoin(q.xi.map(function(x) { return x + ' XI'; })) : 'Hessle') : p, gm ? gm.t + ' XI ' + qxGameName(gm) : k === 'gm' ? '' : qxBase(k, a), p, M.n.charAt(0).toUpperCase() + M.n.slice(1)) + (gm ? '</div>' : '') + rest + more, notes: qxNotes(q, k).concat(M.rate && a[M.rate] < 5 ? ['That’s from only ' + qxBase(k, a) + '.'] : []), foot: (p ? qxProfileBtn(p) : '') + qxFull(q) });
}
// ---- 2. split by something: "Callis runs by season", "which opponent has he scored most against", "is he better at home"
function qxSplit(q) {
  var u = q.by || q.ask || q.cmpBy; if (!u || q.lg || q.them) return null; if (u === 'game') return null;
  var team = !q.P.length, k = qxMetric(q) || (q.bowlish ? 'wk' : null), two = q.P.length === 1 && !k; if (q.P.length > 1) return null;
  if (team && !q.who && (!k || ['gm', 'won', 'lost', 'winp'].indexOf(k) !== -1)) return qxTeamSplit(q, u);
  if (team && q.ask && (!k || ['gm', 'won', 'lost', 'winp'].indexOf(k) !== -1)) return qxTeamSplit(q, u);
  if (team && !q.ask && !q.cmpBy && (q.who || q.sup || q.low)) return qxTopEach(q, u, k);
  var o = qxOpts(q, { unit: u, team: team, only: team ? null : new Set(q.P), rate: k && QX_M[k].rates }), rows = qxTally(o).filter(function(a) { return QX_UNIT[u].l(a.u) !== 'Unknown'; }), use = QX_USE1.replace('conds ', '') + 'by ask cmpBy cmp '; use = use.replace('notP ', '').replace(q.ask || q.cmpBy ? '~' : 'min ', '');
  if (!rows.length) return qxNone(q, o.g, use);
  if (two && (q.ask || q.cmpBy)) {   // no measure said: his batting, then his bowling
    var all = qxTally({ only: new Set(q.P), team: true })[0], secs = [['WITH THE BAT', q.ask === 'season' ? 'runs' : 'avg', 'runs', all.bi >= 10 || all.sp < 5], ['WITH THE BALL', q.ask === 'season' ? 'wk' : 'bavg', 'wk', all.w >= 10]].filter(function(s) { return s[3] && !(q.batish && !q.bowlish && s[2] === 'wk') && !(q.bowlish && !q.batish && s[2] === 'runs'); });
    if (all.w * 20 > all.br) secs.reverse(); var html = secs.map(function(s) { var R = qxFloor(q, s[1], rows, u).rows.filter(function(a) { return qxVal(s[1], a) !== null; }).sort(qxSort(s[1], q.low)); return R.length ? '<div class="hb-sec" style="padding-left:0">' + s[0] + '</div>' + qxTop(qxShow(s[1], R[0]), QX_UNIT[u].l(R[0].u), (s[1] === s[2] ? '' : QX_M[s[1]].n + ' · ' + qxShow(s[2], R[0]) + ' ') + QX_M[s[2]].n + (s[2] === 'runs' ? ' in ' + R[0].bi + ' innings' : ' in ' + R[0].sp + ' spells')) + qxMore(R.slice(1).map(function(a, i) { return qxLi(i + 2, QX_UNIT[u].l(a.u), qxShow(s[1], a), qxPlural(s[2], qxVal(s[2], a))); }), 4) : ''; }).join('');
    if (html) return qxCard({ use: use, title: (q.low ? 'Worst ' : 'Best ') + QX_UNIT[u].n, scope: [q.P[0], o.g.t, q.min ? 'Minimum ' + q.min.n + ' ' + (q.min.u || 'innings') : ''].filter(Boolean).join(' · '), body: html, foot: qxProfileBtn(q.P[0]) }); }
  if (two) {   // no measure said: show batting and bowling together
    var ks = qxTally({ only: new Set(q.P), team: true })[0], bowler = ks.w * 20 > ks.br; k = bowler ? (q.ask || q.cmpBy ? 'bavg' : 'wk') : (q.ask || q.cmpBy ? 'avg' : 'runs'); if (q.ask === 'season') k = bowler ? 'wk' : 'runs'; }
  var M = QX_M[k], seq = !q.ask && (u === 'season' || u === 'month' || u === 'pos'), best = q.ask || q.cmpBy ? qxFloor(q, k, rows, u).rows.sort(qxSort(k, q.low)) : rows.sort(seq ? function(a, b) { return u === 'season' ? (a.u < b.u ? 1 : -1) : a.u - b.u; } : qxSort(k, q.low));
  if (!best.length) best = rows; if (!M.rate) best = best.filter(function(a) { return qxVal(k, a) !== null && (qxVal(k, a) > 0 || seq || q.cmpBy); }); best = best.filter(function(a) { return a[M.base] > 0; }); if (!best.length) return qxNone(q, o.g, use);
  var who = team ? (q.xi.length ? q.xi[0] + ' XI' : 'Hessle') : q.P[0], a0 = best[0], other = { runs: 'avg', avg: 'runs', wk: 'bavg', bavg: 'wk', econ: 'wk', f50: 'runs', f100: 'runs', sr: 'runs' }[k];
  var sm = function(a) { return qxBase(k, a) + (other && qxVal(other, a) !== null ? ', ' + QX_M[other].n + ' ' + qxShow(other, a) : ''); };
  var body = (seq ? qxSplitGraph(u, best, k, who) : '') + (seq ? '' : qxTop(qxShow(k, a0), QX_UNIT[u].l(a0.u), sm(a0), '', who + ' · ' + M.n)) + qxMore((seq ? best : best.slice(1)).map(function(a, i) { return qxLi(seq ? '' : i + 2, QX_UNIT[u].l(a.u), qxShow(k, a), sm(a)); }), seq ? 25 : 5);
  return qxCard({ use: use, title: M.L, scope: [seq ? who + ' by ' + QX_UNIT[u].n : who, o.g.t, q.min ? 'Minimum ' + q.min.n + ' ' + (q.min.u || 'innings') : ''].filter(Boolean).join(' · '), body: body, notes: qxNotes(q, k), foot: (team ? '' : qxProfileBtn(q.P[0])) });
}
// "top scorer each season", "most wickets for each XI": who led each one
function qxTopEach(q, u, k) {
  var o = qxOpts(q, { unit: u, rate: QX_M[k].rates }), by = {}, n = q.min ? q.min.n : 5, M = QX_M[k], seq = u === 'season' || u === 'month' || u === 'pos'; qxTally(o).forEach(function(a) { var v = qxVal(k, a); if (v === null || (!v && !q.low) || (M.rate || q.low) && a[M.rate || M.base] < n || q.notP.indexOf(a.p) !== -1) return; (by[a.u] = by[a.u] || []).push(a); });
  var K = Object.keys(by).filter(function(x) { return QX_UNIT[u].l(x) !== 'Unknown'; }).sort(function(a, b) { return u === 'season' ? (a < b ? 1 : -1) : seq ? a - b : QX_UNIT[u].l(a) < QX_UNIT[u].l(b) ? -1 : 1; }), use = 'M by low min notP pos recent res tgt own lastN firstN '; if (!K.length) return qxNone(q, o.g, use);
  return qxCard({ use: use, title: M.L, scope: qxSup(k, q.low) + ' for each ' + QX_UNIT[u].n + ' · ' + o.g.t + (M.rate || q.low ? ' · Minimum ' + n + ' ' + QX_BASE[M.rate || M.base][1] : ''), body: qxMore(K.map(function(x) { var a = by[x].sort(qxSort(k, q.low))[0], t = by[x].filter(function(b) { return qxVal(k, b) === qxVal(k, a); }).length; return qxLi('', QX_UNIT[u].l(x) + ' · ' + a.p + (t > 1 ? ' and ' + (t - 1) + ' more' : ''), qxShow(k, a), qxBase(k, a), a.p); }), 25), notes: qxNotes(q, k) });
}
// ---- the team's own record and totals
function qxTeam(list) {
  var r = { n: 0, W: 0, L: 0, D: 0, T: 0, rs: 0, rc: 0, list: list }; list.forEach(function(m) { r.n++; r[m.res]++; r.rs += m.rs || 0; r.rc += m.rc || 0; });
  r.p = r.n ? 100 * r.W / r.n : 0; return r;
}
function qxWDL(r) { return r.W + ' won, ' + r.L + ' lost' + (r.T ? ', ' + r.T + ' tied' : '') + (r.D ? ', ' + r.D + ' drawn' : ''); }
function qxWho(q) { return q.xi.length ? 'the ' + qxJoin(q.xi) + ' XI' : 'Hessle'; }
function qxTeamSplit(q, u) {
  if (q.cmpBy === 'res') return null; var g = qxGames(q), by = {}; qxData().res.forEach(function(m) { if (g.f && !g.f(m)) return; var k = QX_UNIT[u].k(m); (by[k] = by[k] || []).push(m); });
  var tot = q.tot || q.has(/\bscore\b/), rows = Object.keys(by).map(function(k) { var r = qxTeam(by[k]); r.u = k; r.v = tot ? r.rs / r.n : r.p; return r; }), low = q.low || q.res === 'L' && false, use = 'by ask cmpBy low M P res tgt own recent recentMonth cmp margin nem times top nth ';
  if (!rows.length) return qxNone(q, g, use);
  var cnt = q.has(/\b(?:beat|beaten|win|won|wins|lost|lose|played|play|drawn)\b/) && q.ask && !q.has(/\brecord\b|winrate|best|worst/), key = cnt ? (/lost|lose/.test(q.said) || q.res === 'L' ? 'L' : /beat|beaten|win|won/.test(q.said) || q.res === 'W' ? 'W' : 'n') : '';
  if (cnt && q.res) { var g2 = qxGames(q, 'res'); by = {}; qxData().res.forEach(function(m) { if (g2.f && !g2.f(m)) return; var k = QX_UNIT[u].k(m); (by[k] = by[k] || []).push(m); }); rows = Object.keys(by).map(function(k) { var r = qxTeam(by[k]); r.u = k; return r; }); g = g2; }
  else if (q.res) { var q3 = Object.assign({}, q, { res: null }); q3.said = ''; q3.has = function() { return false; }; return Object.assign(qxTeamSplit(q3, u), { use: use }); }
  var min = cnt ? 1 : u === 'opp' ? (rows.filter(function(r) { return r.n >= 5; }).length > 2 ? 5 : 2) : u === 'season' && q.ask ? 10 : 1, seq = !q.ask && !q.cmpBy && (u === 'season' || u === 'month');
  rows = rows.filter(function(r) { return r.n >= min && QX_UNIT[u].l(r.u) !== 'Unknown'; }).sort(function(a, b) { return seq ? (u === 'season' ? (a.u < b.u ? 1 : -1) : a.u - b.u) : cnt ? (low ? 1 : -1) * (a[key] - b[key]) || a.n - b.n : (low ? 1 : -1) * (a.v - b.v) || b.n - a.n; });
  if (!rows.length) return qxNone(q, g, use); var val = function(r) { return cnt ? String(r[key]) : tot ? String(Math.round(r.v)) : Math.round(r.p) + '%'; }, r0 = rows[0];
  var cap = cnt ? { W: low ? 'Fewest wins' : 'Most wins', L: low ? 'Fewest defeats' : 'Most defeats', n: 'Most games' }[key] : tot ? 'Average score' : 'Games won';
  return qxCard({ use: use, title: cap + ' by ' + QX_UNIT[u].n, scope: [q.xi.length ? '' : 'Hessle', g.t, min > 1 ? 'Minimum ' + min + ' games' : ''].filter(Boolean).join(' · '),
    body: (seq ? (function(U, by) { rows.forEach(function(r) { by[r.u] = r; }); return qxGraph(U.map(function(x) { var r = by[x]; return { x: qxGraphX(u, x), v: r ? r.v : null, t: r ? val(r) : '', few: !!r && r.n < 5 }; }), { few: '5 games', label: qxWho(q) + ', ' + cap.toLowerCase() + ' by ' + QX_UNIT[u].n }); })(qxGraphUnits(u, rows.map(function(r) { return r.u; })), {}) : qxTop(val(r0), QX_UNIT[u].l(r0.u), qxWDL(r0) + ' · ' + r0.n + ' games', '', cap)) + qxMore((seq ? rows : rows.slice(1)).map(function(r, i) { return qxLi(seq ? '' : i + 2, QX_UNIT[u].l(r.u), val(r), qxWDL(r)); }), seq ? 25 : 5),
    notes: [q.cmpBy === 'bf' && rows.length > 1 && Math.abs(rows[0].p - rows[1].p) < 8 ? 'That’s close enough to be chance, so there’s no clear reason to prefer one.' : ''], foot: _hbBtn('Team trends', 'page', 'trends') });
}
// "record v Driffield", "how many games did we win", "how often do we win when we score 200", "win percentage chasing"
function qxRecord(q) {
  if (q.P.length || q.them || q.lg) return null; var m1 = q.M.filter(function(k) { return ['winp', 'won', 'lost', 'gm'].indexOf(k) === -1; }); if (m1.length) return null;
  var word = q.res || q.M.length || q.has(/\b(?:record|results?|played?|games|matches|do we|how do|did|are we)\b/) || q.happened || q.own || q.tgt || q.toss || q.withP;
  var when0 = (q.months.length || q.day || q.dow.length || q.ha || q.from || q.years) && !q.who && !q.sup && !q.low && !q.conds.length;   // just "August 2026"
  if (!word && !q.opp.length && !when0 && !(q.xi.length || q.years && q.we)) return null; if (q.who && !q.opp.length && !q.xi.length && !q.we) return null; if (q.who && q.res && !q.we && q.opp.length !== 1 && !q.withP) return null;
  var keep = q.res && q.res !== 'WL' && !(q.own || q.tgt || q.toss || q.withP || q.times || q.sum || q.M.length || q.situ || q.ha || q.wx || q.we || q.xi.length || q.opp.length) ? '' : 'res';
  var g = qxGames(q, 'res'), L = qxData().res.filter(function(m) { return !g.f || g.f(m); }), r = qxTeam(L), use = 'M res tgt own recent recentMonth times list allout withP score conds ';
  if (q.conds.length) return null;
  if (q.res === 'A') { var g3 = qxGames(q), A = qxData().list.filter(function(m) { return m.off && (!g3.f || g3.f(m)); }); return qxCard({ use: use, title: 'Abandoned games', scope: g3.t, body: qxTop(A.length, A.length === 1 ? 'game abandoned' : 'games abandoned', '') + qxMore(A.slice().reverse().map(function(m) { return qxLi('', m.t + ' XI ' + qxGameName(m), ''); }), 4), foot: '' }); }
  if (q.lastN || q.firstN) { var ln = q.lastN || q.firstN; L = q.lastN ? L.slice(-ln.n) : L.slice(0, ln.n); r = qxTeam(L); g.t = (q.lastN ? 'last ' : 'first ') + ln.n + ' games' + (g.w.length ? ' · ' + g.w.join(' · ') : ''); use += 'lastN firstN '; }
  if (q.toss && !q.res && !q.lastN && !q.firstN && !/\b(?:when|after|if|having) /.test(q.raw)) { var g4 = qxGames(Object.assign({}, q, { toss: null })), K = qxData().res.filter(function(m) { return (!g4.f || g4.f(m)) && (m.toss === 'W' || m.toss === 'L'); }), h = K.filter(function(m) { return m.toss === q.toss; }).length; return K.length ? qxCard({ use: use, title: 'The toss', scope: g4.t, body: qxTop(Math.round(100 * h / K.length) + '%', 'tosses ' + (q.toss === 'W' ? 'won' : 'lost'), h + ' of ' + K.length + ' games'), notes: ['Where nobody recorded the toss, it’s down as lost, so we’ve probably won a few more than this says.'], foot: _hbBtn('Team trends', 'page', 'trends') }) : null; }
  if (!r.n) return qxNone(q, g, use);
  var hit = { W: r.W, L: r.L, T: r.T, D: r.D }[q.res], word2 = { W: 'won', L: 'lost', T: 'tied', D: 'drew' }[q.res], who = qxWho(q);
  var say = q.res && q.res !== 'WL' ? who.charAt(0).toUpperCase() + who.slice(1) + ' ' + word2 + ' ' + hit + ' of ' + r.n + (r.n === 1 ? ' game' : ' games') + ' (' + (hit && 200 * hit < r.n ? 'under 1' : Math.round(100 * hit / r.n)) + '%).' : who.charAt(0).toUpperCase() + who.slice(1) + ' won ' + r.W + ' of ' + r.n + (r.n === 1 ? ' game' : ' games') + ' (' + Math.round(r.p) + '%).';
  var show = q.res && q.res !== 'WL' && (q.list || q.res === 'T' || q.res === 'D') ? L.filter(function(m) { return m.res === q.res; }) : L; show = show.slice().reverse();
  return qxCard({ use: use, eye: 'RESULTS', title: q.opp.length === 1 ? 'Hessle v ' + q.opp[0] : (q.xi.length ? q.xi.join(', ') + ' XI' : 'Hessle') + ' results', scope: g.t, say: say, body: (q.opp.length === 1 && crestHTML(q.opp[0], 'crest-lg') ? '<div class="hb-top">' + crestHTML(q.opp[0], 'crest-lg') + '<div><div class="hb-topv"><span style="font-size:1.2rem">Hessle v ' + _esc(q.opp[0]) + '</span></div></div></div>' : '') + _hbRecord(L.map(function(m) { return m.raw; })) +
    '<div class="hb-sec" style="padding-left:0">' + (show.length > 5 ? 'LATEST 5' : 'THE GAMES') + '</div>' + qxMore(show.map(function(m) { return _hbGameRow(m.raw); }), 5), foot: (q.opp.length === 1 ? _hbBtn('Scouting report', 'club', q.opp[0]) : '') + _hbBtn('All matches', 'page', 'matches') });
}
function qxTotals(q) {   // the team's scores: highest, lowest, average, defended, chased; wins and defeats by size; close games
  if (q.P.length || q.M.some(function(k) { return ['hs', 'avg', 'runs', 'winp', 'rc'].indexOf(k) === -1; })) return null; var s = q.said, use = 'agg mg times list low M res recent recentMonth nth top tgt own margin allout score conds unit dfd '; if (q.conds.length || q.them) return null;
  if (q.mg) {
    var g5 = qxGames(q, 'res'), sz = function(m) { return m.res === 'W' ? (m.bf ? ['r', m.rs - m.rc] : ['w', 10 - m.wl]) : m.res === 'L' ? (m.bf ? ['w', 10 - m.wt] : ['r', m.rc - m.rs]) : ['', 0]; }, H = qxData().res.filter(function(m) { var z = sz(m); return (!g5.f || g5.f(m)) && z[0] === q.mg.u && (!q.mr || m.res === q.mr) && qxHas(q.mg.op, z[1], q.mg.n); }).reverse(), lb = { W: 'wins', L: 'defeats' }[q.mr] || 'games decided';
    return qxCard({ use: use, eye: 'RESULTS', scope: g5.t, body: qxTop(H.length, (H.length === 1 ? { W: 'win', L: 'defeat' }[q.mr] || 'game' : lb) + ' by ' + qxOpWords(q.mg) + ' ' + (q.mg.u === 'r' ? q.mg.n === 1 ? 'run' : 'runs' : q.mg.n === 1 ? 'wicket' : 'wickets'), '') + qxMore(H.map(function(m) { return _hbGameRow(m.raw); }), 5), foot: _hbBtn('All matches', 'page', 'matches') });
  }
  if (/conceded by a bowler/.test(s)) return null;
  var team = q.tot || q.margin || q.xi.length || /\b(?:totals?|team score|we|our|hessle)\b/.test(s), g, L, kind = '', lab = '', val, d = qxData(), avgs = /\baverage\b/.test(s) && (/\b(?:average (?:\w+ )?(?:\w+ )?(?:scores?|totals?)|average batting first|average chasing)\b/.test(s) || q.tot || (q.we && !q.who && /\bscore\b/.test(s))) && !/\b(?:batting|bowling) average\b/.test(s) && !(q.sup && !q.we && !/\bscores?\b|\btotals?\b|\bteam\b/.test(s));   // "best average chasing" is a player's
  if (avgs && !q.who) { g = qxGames(q); L = d.res.filter(function(m) { return !g.f || g.f(m); }); if (!L.length) return qxNone(q, g, use); var conc = /\b(?:concede|conceded|against us|v us|average opponent)\b/.test(s), mean = function(a) { return a.length ? Math.round(a.reduce(function(x, m) { return x + (conc ? m.rc : m.rs); }, 0) / a.length) : '–'; };
    var parts = q.situ || q.bf !== undefined ? [[q.situ === 'chase' || q.bf === false ? 'Chasing' : 'Batting first', L]] : [['Batting first', L.filter(function(m) { return m.bf; })], ['Chasing', L.filter(function(m) { return !m.bf; })]];
    return qxCard({ use: use, title: 'Average team score', scope: g.t, body: parts.map(function(x) { return qxTop(mean(x[1]), conc ? 'against us when we’re ' + (x[0] === 'Chasing' ? 'chasing' : 'batting first') : x[0], x[1].length + ' games'); }).join(''), foot: _hbBtn('Team trends', 'page', 'trends') }); }
  if (q.agg) { g = qxGames(q); L = d.res.filter(function(m) { return (!g.f || g.f(m)) && (!q.low || m.wl >= 10 && m.wt >= 10); }).sort(function(a, b) { return (q.low ? 1 : -1) * (a.rs + a.rc - b.rs - b.rc); }); if (!L.length) return qxNone(q, g, use); return qxCard({ use: use, title: 'Runs by both teams', scope: (q.low ? 'Lowest, both all out · ' : 'Highest · ') + g.t, body: '<div data-mc="' + _esc(qxMk(L[0])) + '" class="hb-tap">' + qxTop(_qxN(L[0].rs + L[0].rc), L[0].t + ' XI v ' + qxShort(L[0].o), qxDay(L[0].d) + ' · ' + L[0].rs + '/' + L[0].wl + ' v ' + L[0].rc + '/' + L[0].wt) + '</div>' + qxMore(L.slice(1).map(function(m) { return _hbGameRow(m.raw, '<b>' + (m.rs + m.rc) + '</b>'); }), q.top ? q.top - 1 : 4) }); }
  if (q.who && !q.margin) return null;
  var W = /\b(?:win|wins|won|victory|victories)\b/.test(s), Ls = /\b(?:defeat|defeats|loss|losses|lose|lost|beating|hammering|thrashing)\b/.test(s);
  var big = q.sup || q.low, mr = function(m) { return m.res === 'W' ? (m.bf ? m.rs - m.rc : null) : m.res === 'L' ? (!m.bf ? m.rc - m.rs : null) : null; };
  if (q.margin || (big && (W || Ls) && q.M.indexOf('hs') === -1 && q.M.indexOf('avg') === -1 && !/\b(?:scores?|totals?) in (?:wins|defeats)\b/.test(s) && !/winrate|how many|\b(?:most|games|opponent)\b/.test(s) && !q.streak)) {
    g = qxGames(q, 'res'); var close = q.margin && /closest|narrowest|tightest|closely|close/.test(s); L = d.res.filter(function(m) { return (!g.f || g.f(m)) && (close ? W || Ls ? m.res === (W ? 'W' : 'L') : m.res === 'W' || m.res === 'L' || m.res === 'T' : m.res === (Ls ? 'L' : 'W')); });
    var wk = function(m) { return m.res === 'W' && !m.bf ? 10 - m.wl : m.res === 'L' && m.bf ? 10 - m.wt : null; };
    if (close) { L = L.filter(function(m) { var r = mr(m), w = wk(m); return m.res === 'T' || (r !== null && r >= 0) || (w !== null && w > 0); }); var sc = function(m) { return m.res === 'T' ? 0 : mr(m) !== null ? mr(m) : wk(m) * 5; }; L.sort(function(a, b) { return sc(a) - sc(b) || (a.d < b.d ? 1 : -1); }); lab = 'Closest ' + (W ? 'wins' : Ls ? 'defeats' : 'games'); }
    else if (/\bwickets?\b/.test(s)) { L = L.filter(function(m) { return wk(m) !== null; }).sort(function(a, b) { return wk(b) - wk(a) || (a.d < b.d ? 1 : -1); }); lab = Ls ? 'Heaviest defeats by wickets' : 'Biggest wins by wickets'; q.M = q.M.filter(function(k) { return k !== 'wk'; }); }
    else { L = L.filter(function(m) { return mr(m) > 0; }).sort(function(a, b) { return mr(b) - mr(a); }); lab = Ls ? 'Heaviest defeats by runs' : 'Biggest wins by runs'; }
    val = function(m) { return m.res === 'T' ? 'Tied' : mr(m) !== null && mr(m) > 0 ? mr(m) + (mr(m) === 1 ? ' run' : ' runs') : wk(m) + (wk(m) === 1 ? ' wicket' : ' wickets'); };
  } else {
    if (!big && !/\b(?:defended|chased)\b/.test(s)) return null; var chase = /\bchas/.test(s) || q.situ === 'chase' || /\brun chase\b/.test(s), def = /\bdefend/.test(s), opp = /\b(?:v us|conceded|against us|opponent|have (?:we )?conceded|by (?:a |an )?opponent)\b/.test(s) || q.M.indexOf('rc') !== -1;
    if (!(team || chase || def || opp) || (q.M.length && q.M.every(function(k) { return k === 'runs' || k === 'avg'; }) && !q.tot && !opp)) return null; if (q.M.indexOf('hs') !== -1 && !q.tot && !q.xi.length && !q.we && !chase && !def) return null; if (/individual/.test(s)) return null;
    g = qxGames(q); L = d.res.filter(function(m) { return !g.f || g.f(m); });
    if (q.low && q.res === 'W') def = true;
    if (def) { L = L.filter(function(m) { return m.res === 'W' && m.bf && m.rs > m.rc; }).sort(function(a, b) { return q.low ? a.rs - b.rs : b.rs - a.rs; }); lab = q.low ? 'Lowest totals defended' : 'Highest totals defended'; }
    else if (chase) { L = L.filter(function(m) { return m.res === 'W' && !m.bf && m.rs > m.rc; }).sort(function(a, b) { return q.low ? a.rs - b.rs : b.rs - a.rs; }); lab = 'Highest successful chases'; }
    else if (opp) { L.sort(function(a, b) { return q.low ? a.rc - b.rc : b.rc - a.rc; }); if (q.low) L = L.filter(function(m) { return m.wt >= 10; }); lab = q.low ? 'Lowest totals against us' : 'Most runs conceded'; }
    else { L = q.low ? L.filter(function(m) { return m.wl >= 10; }) : L; L.sort(function(a, b) { return q.low ? a.rs - b.rs : b.rs - a.rs; }); lab = q.low ? 'Lowest all-out totals' : 'Highest Hessle totals'; }
    val = function(m) { return opp && !def && !chase ? m.rc + '/' + m.wt : m.rs + '/' + m.wl; };
  }
  if (!L.length) return qxNone(q, g, use); var m0 = L[(q.nth || 1) - 1] || L[0];
  return qxCard({ use: use, title: lab, scope: g.t, body: '<div data-mc="' + _esc(qxMk(m0)) + '" class="hb-tap">' + qxTop(val(m0), m0.t + ' XI v ' + qxShort(m0.o), qxDay(m0.d) + ' · ' + ((m0.res === 'W' ? 'won ' : m0.res === 'L' ? 'lost ' : m0.res === 'T' ? 'tied ' : '') + (_mcMargin(m0.raw) || ''))) + '</div>' + qxMore(L.filter(function(m) { return m !== m0; }).map(function(m) { return _hbGameRow(m.raw, '<b>' + _esc(val(m)) + '</b>'); }), q.top ? q.top - 1 : 4), foot: _hbBtn('Club records', 'page', 'records') });
}
function qxSafe(q) {
  if (!q.safe || q.situ === 'chase' || q.situ === 'bowlfirst') return null; if (q.situ) QX.gu = Object.assign(QX.gu || {}, { situ: 1 }); var g = qxGames(q, 'bf'), B = {}; qxData().res.forEach(function(m) { if (!m.bf || (g.f && !g.f(m))) return; var b = Math.min(240, Math.max(60, Math.floor(m.rs / 20) * 20)); (B[b] = B[b] || []).push(m); });
  var ks = Object.keys(B).map(Number).sort(function(a, b) { return a - b; }), upTo = function(n) { return qxTeam([].concat.apply([], ks.filter(function(k) { return k >= n; }).map(function(k) { return B[k]; }))); }, half = ks.filter(function(k) { return upTo(k).p >= 50; })[0], good = ks.filter(function(k) { var t = qxTeam(B[k]); return k >= half && t.n >= 5 && t.p >= 70; })[0];
  if (!half) return null;
  return qxCard({ use: 'safe tot low recent M dfd own', title: 'How often a first-innings score wins', scope: g.t + ' · batting first', say: good ? 'Scores of ' + good + ' or more win about ' + Math.round(upTo(good).p) + '% of the time.' : 'From ' + half + ' upwards, we win more than we lose.', body: ks.map(function(k) { var t = qxTeam(B[k]); return qxLi('', k === 60 ? 'Under 80' : k === 240 ? '240 or more' : k + ' to ' + (k + 19), Math.round(t.p) + '%', t.W + ' of ' + t.n + ' won'); }).join(''), foot: _hbBtn('Chase & Defend', 'page', 'chasing') });
}

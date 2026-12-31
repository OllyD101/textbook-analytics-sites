// ════ Search: graphs ════
// Bars above the list for an answer by season, month or batting position, and for someone's last few innings or spells. Oldest on the left.
// pts: [{ x: label under the bar, v: number or null, t: what's written above it, few: too little behind it to be the best }]; two: a second
// player's, in the same order. The list below has every figure, so the bars are one picture to a screen reader.
function qxGraph(pts, o) {
  var two = o.two, all = pts.concat(two || []).filter(function(p) { return p.v !== null; }); if (pts.length < 2 || all.length < 2) return '';
  var mx = Math.max.apply(null, all.map(function(p) { return p.v; })); if (!(mx > 0)) return '';
  var fair = all.filter(function(p) { return !p.few; }); if (!fair.length) fair = all; var best = (o.low ? Math.min : Math.max).apply(null, fair.map(function(p) { return p.v; })), n = pts.length, bi = -1;
  if (!two) pts.forEach(function(p, i) { if (p.v === best && fair.indexOf(p) !== -1) bi = i; }); var step = n > 24 ? 3 : n > 13 ? 2 : 1, gap = n > 13 ? 4 : 2;
  var shown = function(i) { return n <= 7 || i === bi || i === n - 1 && Math.abs(i - bi) >= gap; }, bar = function(p, c, i) { return p.v === null ? '<i class="none"></i>' : '<i class="' + c + '" style="height:' + Math.max(2, 100 * p.v / mx).toFixed(1) + '%">' + (!two && shown(i) ? '<b>' + _esc(p.t) + '</b>' : '') + '</i>'; };
  return '<div class="hb-graph" role="img" aria-label="' + _esc(o.label) + '">' + pts.map(function(p, i) { return '<div><span>' + bar(p, i === bi ? 'top' : two ? 'top' : '', i) + (two ? bar(two[i], 'second', i) : '') + '</span>' + (p.x ? '<small>' + ((n - 1 - i) % step ? '' : _esc(p.x)) + '</small>' : '') + '</div>'; }).join('') + '</div>' +
    (two ? '<p class="hb-key"><i></i>' + _esc(o.names[0]) + '<i class="second"></i>' + _esc(o.names[1]) + '</p>' : '') + '<p class="hb-note">' + _esc(o.key || (two ? '' : 'Red is the ' + (o.low ? 'lowest, which is best' : 'highest') + (o.few && all.some(function(p) { return p.few; }) ? ', from at least ' + o.few : '') + '.') + (o.low && two ? 'Lower is better.' : '')) + '</p>';
}
// the units in time order, with a gap for a season he didn't play
function qxGraphUnits(u, us) {
  var K = us.map(Number).sort(function(a, b) { return a - b; }), out = []; if (!K.length) return out; if (u === 'season') qxData().years.concat(K).map(Number).filter(function(y, i, a) { return a.indexOf(y) === i && y >= K[0] && y <= K[K.length - 1]; }).sort(function(a, b) { return a - b; }).forEach(function(y) { out.push(String(y)); }); else K.forEach(function(k) { out.push(String(k)); }); return out;
}
function qxGraphX(u, k) { return u === 'season' ? k.slice(2) : u === 'month' ? QX_MO[k - 1].slice(0, 3) : k; }
function qxGraphCan(u) { return u === 'season' || u === 'month' || u === 'pos'; }
function qxGraphPts(u, units, rows, k) {   // from the rows of a tally
  var by = {}, M = QX_M[k]; rows.forEach(function(a) { by[a.u] = a; }); return units.map(function(x) { var a = by[x], v = a && a[M.base] > 0 ? qxVal(k, a) : null; return { x: qxGraphX(u, x), v: typeof v === 'number' && isFinite(v) ? v : null, t: a ? qxShow(k, a) : '', few: !!(a && M.rate && a[M.rate] < 5) }; });
}
function qxGraphFew(k) { var M = QX_M[k]; return M.rate ? '5 ' + QX_BASE[M.rate][1] : ''; }
function qxSplitGraph(u, rows, k, who) { return qxGraphCan(u) ? qxGraph(qxGraphPts(u, qxGraphUnits(u, rows.map(function(a) { return a.u; })), rows, k), { low: QX_M[k].low, few: qxGraphFew(k), label: who + ', ' + QX_M[k].n + ' by ' + QX_UNIT[u].n }) : ''; }
// his last few innings or spells, in the order he played them
function qxLastGraph(kind, L, who) {
  if (kind !== 'bat' && kind !== 'bowl' || L.length < 3 || L.length > 40) return ''; var bat = kind === 'bat', R = L.slice().sort(function(a, b) { return a.m.i - b.m.i; });
  return qxGraph(R.map(function(r) { return { x: '', v: bat ? r.runs : r.w, t: bat ? r.runs + (r.out ? '' : '*') : String(r.w) }; }), { label: who + ', ' + (bat ? 'runs' : 'wickets') + ' in each of these ' + QX_KIND[kind], key: (bat ? 'Runs' : 'Wickets') + ' in each, latest on the right.' });
}
// "Callis and Connell runs by season": two players side by side
function qxSplitTwo(q) {
  var u = q.by; if (q.P.length !== 2 || !qxGraphCan(u) || q.lg || q.them || q.conds.length || q.ask || q.cmpBy) return null;
  var k = qxMetric(q) || (q.bowlish ? 'wk' : 'runs'), M = QX_M[k]; if (!M) return null; var o = qxOpts(q, { unit: u, only: new Set(q.P), rate: M.rates }), T = qxTally(o), of = function(p) { return T.filter(function(a) { return a.p === p && QX_UNIT[u].l(a.u) !== 'Unknown' && a[M.base] > 0; }); }, A = of(q.P[0]), B = of(q.P[1]), use = QX_USE1.replace('conds ', '') + 'by cmp ';
  if (!A.length && !B.length) return qxNone(q, o.g, use); var units = qxGraphUnits(u, A.concat(B).map(function(a) { return a.u; })), at = function(L, x) { var a = L.filter(function(r) { return r.u === x; })[0]; return a && qxVal(k, a) !== null ? qxShow(k, a) : '–'; };
  return qxCard({ use: use, title: M.L, scope: q.P.join(' and ') + ' by ' + QX_UNIT[u].n + ' · ' + o.g.t, body: qxGraph(qxGraphPts(u, units, A, k), { two: qxGraphPts(u, units, B, k), names: q.P, low: M.low, label: qxJoin(q.P) + ', ' + M.n + ' by ' + QX_UNIT[u].n }) +
    '<div class="hb-li hb-pair"><span class="hb-ln"></span><b>' + _esc(q.P[0].split(' ').pop()) + '</b><b>' + _esc(q.P[1].split(' ').pop()) + '</b></div>' + (u === 'season' ? units.slice().reverse() : units).map(function(x) { return '<div class="hb-li hb-pair"><span class="hb-ln">' + _esc(QX_UNIT[u].l(x)) + '</span><b>' + _esc(at(A, x)) + '</b><b>' + _esc(at(B, x)) + '</b></div>'; }).join(''), notes: qxNotes(q, k), foot: _hbBtn('Compare them', 'page', 'compare') });
}

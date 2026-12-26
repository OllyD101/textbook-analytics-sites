// ════ Hessle Live: the big moments. A new batter, a wicket, a fifty or hundred, five wickets or the win takes over the scoreboard for ten seconds ════
// Each score check is compared with the one before it on this phone, so nothing shows for what happened before you opened the page.
var HL_MOMENT_MS = 10000, HL_SEEN = {}, HL_MO = { key: '', now: null, wait: [], timer: 0 };
HL.bowler = {};
function hlSnap(g) {
  return { at: Date.now(), st: g.status, inns: (g.innings || []).map(function(i) {
    var c = {}, w = {}; (i.card || []).forEach(function(b) { c[b.n] = { r: hlNum(b.r) || 0, out: !!b.out }; }); (i.bowling || []).forEach(function(b) { w[b.n] = { w: hlNum(b.w) || 0, o: hlOv(b.o) }; });
    return { c: c, w: w }; }) };
}
// what happened between two checks, in the order to show it
function hlMomentsIn(was, g) {
  if (g.status === 'result') return was.st !== 'result' && /\bwon$|\bwon by\b/i.test(resultWords(g.result)) ? [{ k: 'result' }] : [];
  var out = [];
  (g.innings || []).forEach(function(i, k) {
    var p = was.inns[k]; if (!p) return;
    (i.card || []).forEach(function(b, n) {
      var o = p.c[b.n], r = hlNum(b.r) || 0;
      if (b.out && !(o && o.out) && !/retired/i.test(String(b.how || b.ho || ''))) out.push({ k: 'wicket', i: i, b: b, rank: 1 });
      [150, 100, 50].some(function(m) { if (r >= m && !(o && o.r >= m)) { out.push({ k: 'mark', i: i, b: b, m: m, rank: 0 }); return true; } });
      if (!o && !b.out && i.us && Object.keys(p.c).length > 1) out.push({ k: 'new', i: i, b: b, n: n + 1, rank: 3 });
    });
    (i.bowling || []).forEach(function(w) { if ((hlNum(w.w) || 0) >= 5 && !((p.w[w.n] || {}).w >= 5)) out.push({ k: 'five', i: i, w: w, rank: 0 }); });
  });
  // a check can bring several: the three that matter most, wickets before the batter who follows them
  return out.sort(function(a, b) { return a.rank - b.rank; }).slice(0, 3);
}
function hlWatchMoments(games) {
  games.forEach(function(g) {
    var was = HL_SEEN[g.key], now = HL_SEEN[g.key] = hlSnap(g), k = now.inns.length - 1;
    if (!was || !k && !now.inns[k]) return;
    var bw = k >= 0 && !g.innings[k].us && was.inns[k] ? Object.keys(now.inns[k].w).filter(function(n) { return now.inns[k].w[n].o !== (was.inns[k].w[n] || {}).o; }) : [];
    if (bw.length) HL.bowler[g.key] = bw[bw.length - 1];
    if (now.at - was.at > 360000 && g.status !== 'result') return;   // the phone was away: don't replay old news
    if (HL.team && g.team !== HL.team) return;
    hlMoments(g.key, hlMomentsIn(was, g));
  });
}
function hlMoments(key, list) {
  if (!list.length) return;
  if (HL_MO.key !== key) hlMomentsClear();
  HL_MO.key = key; HL_MO.wait = HL_MO.wait.concat(list).slice(0, 4);
  if (!HL_MO.now) hlMomentNext(true);
}
function hlMomentNext(quiet) {
  clearTimeout(HL_MO.timer);
  HL_MO.now = HL_MO.wait.shift() || null;
  if (HL_MO.now) HL_MO.timer = setTimeout(hlMomentNext, HL_MOMENT_MS);
  if (!quiet) hlRender();
}
function hlMomentsClear() { clearTimeout(HL_MO.timer); HL_MO = { key: '', now: null, wait: [], timer: 0 }; }
function hlMomentHTML(g) {
  var m = HL_MO.key === g.key && HL_MO.now; if (!m) return '';
  var opp = g.opponent || '', iso = hlDate(g), c, i = m.i, b = m.b, site = b && i.us ? hlSite(b) : null, nm = b ? _esc(hlSurname(site || b.n)) : '';
  if (m.k === 'result') {
    var won = hlWon(g), who = won ? 'Hessle' : _esc(hlClub(opp));
    c = { top: _esc(hlMargin(g)), name: who + '<br>win', sub: hlSpare(g), us: won, crest: opp, dark: !won, long: who.length > 11 };
  } else if (m.k === 'new') {
    var car = site ? hlCareer(site, iso) : null, best = site ? hlVs(g, site).best : null, full = String(site || b.n).trim().split(/\s+/), last = full.pop();
    c = { top: 'New batter, number ' + m.n, name: _esc(full.join(' ')) + '<br>' + _esc(last), long: last.length > 11, face: site || b.n, us: true,
      sub: [car && car.seasonOut > 0 ? 'Averages ' + hlAvg(car.seasonRuns, car.seasonOut) + ' this season' : car && car.games ? hlOrd(car.games + 1) + ' game for Hessle' : car ? 'First game for Hessle' : '', best != null ? 'Best v ' + _esc(hlClub(opp)) + ' ' + best : ''].filter(Boolean).join('<br>') };
  } else if (m.k === 'mark') {
    c = { ghost: m.m, name: ({ 50: 'Fifty', 100: 'Hundred', 150: '150' }[m.m]) + ' for<br>' + nm, long: nm.length > 11, sub: (hlNum(b.b) ? hlPlural(b.b, 'ball', 'balls') : '') + (i.us ? '' : (hlNum(b.b) ? ', for ' : 'For ') + _esc(hlClub(opp))), face: i.us ? site || b.n : '', us: i.us, crest: opp, dark: !i.us };
  } else if (m.k === 'five') {
    var ours = !i.us, ws = ours ? hlSite(m.w) || m.w.n : m.w.n, wn = _esc(hlSurname(ws));
    c = { ghost: 5, name: 'Five for<br>' + wn, long: wn.length > 11, sub: (hlNum(m.w.w) || 0) + '-' + hlCell(m.w.r) + (hlOv(m.w.o) ? ' from ' + hlOvs(m.w.o) + ' overs' : ''), face: ours ? ws : '', us: ours, crest: opp, dark: !ours };
  } else if (i.us) {   // one of ours is out
    var h = g.wch || [], a = h[h.length - 2], z = h[h.length - 1], d = a && z ? z[1] - a[1] : 0;
    c = { top: 'Wicket', name: nm + '<br>out for ' + (hlNum(b.r) || 0), long: nm.length > 11, sub: hlHow(b) + (d <= -2 ? '<br>Hessle ' + z[1] + '%, down ' + -d : ''), crest: opp, dark: true };
  } else {
    var full2 = b.bowler ? hlNameMap(g)[hlNameKey(b.bowler)] || b.bowler : '', ro = !full2 || /^(ro|runout)$/.test(hlHowCode(b.ho).replace(/_/g, ''));
    var by = (i.bowling || []).filter(function(w) { return hlNameKey(w.n) === hlNameKey(b.bowler); })[0], f = _esc(hlSurname(b.fielder)), code = hlHowCode(b.ho).replace(/_/g, '');
    var out = /^(ct|c|caught)$/.test(code) && f ? ' caught ' + f : /^st/.test(code) ? ' stumped' + (f ? ' ' + f : '') : code === 'lbw' ? ' lbw' : /^(b|bowled)$/.test(code) ? ' bowled' : ' out';
    c = ro ? { top: 'Wicket', name: 'Run<br>out', sub: nm + ' goes for ' + (hlNum(b.r) || 0) + (f ? '<br>' + f + ' with the throw' : ''), us: true }
      : { top: 'Wicket', name: _esc(hlSurname(full2)) + '<br>strikes', long: hlSurname(full2).length > 11, sub: nm + out + ', ' + (hlNum(b.r) || 0) + (by ? '<br>' + (hlNum(by.w) || 0) + '-' + hlCell(by.r) + ' today' : ''), face: full2, us: true };
  }
  return '<div class="hl-moment" role="status">' + hlBigCard(c) + '<div class="hl-slimrow">' + hlSlim(g, true) + '</div></div>';
}
// The demo (?demo=live) plays one of each, so they can be seen out of season
whenAll(function() {
  if (!HL_DEMO) return;
  setTimeout(function() {
    var g = hlGames()[0]; if (!g || !g.demo) return;
    var them = g.innings[0], us = g.innings[1], out = us.card.filter(function(b) { return b.out; }), on = us.card.filter(function(b) { return !b.out; });
    hlMoments(g.key, [{ k: 'new', i: us, b: on[1], n: 5 }, { k: 'mark', i: us, b: Object.assign({}, on[0], { r: 50 }), m: 50 }, { k: 'wicket', i: them, b: them.card[0] }, { k: 'wicket', i: us, b: out[0] }]);
    hlRender();
  }, 6000);
});

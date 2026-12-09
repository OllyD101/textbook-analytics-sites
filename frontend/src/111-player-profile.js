// ============================================================
// PLAYER PROFILE
// ============================================================
var _profileToken = 0;

// Standalone, synchronous render for the "Dismissal Types" chart on a player's
// profile. Deliberately kept independent of the other profile charts (which run
// in a batched, delayed block) so it has no shared state or timing dependency —
// each call is a clean rebuild against the freshly-injected canvas for the
// player currently being shown.



function renderProfile() {} // replaced by pf2Render (the tabbed profile) at the end of this script


// ============================================================
// FULL SCORECARDS — partnerships, how our batters get out, our bowlers' wickets, opposition players
// ============================================================
// From the extra scorecard detail the automation keeps (opp_batting, opp_bowling, dismissals, fow, partnerships).
// Opposition players are joined up by their Play-Cricket ID, so a spelling change doesn't split them.
function sdRows(ds) { return getFiltered(CRICKET_DATA[ds] || []); }
function sdOrd(n) { var t = ['th', 'st', 'nd', 'rd'], v = n % 100; return t[(v - 20) % 10] || t[v] || t[0]; }
function sdOpenProfile(name) {   // jump to a player's profile
  if (typeof sdOppCardClose === 'function') sdOppCardClose();
  showPage('profiles', document.querySelector('.nav-btn[onclick*="\'profiles\'"]'));
  var sel = document.getElementById('profileSelect'); if (!sel) return;
  sel.value = name; renderProfile(); window.scrollTo(0, 0);
}
function sdHasDetail() { return ['partnerships', 'dismissals', 'opp_batting'].some(function(ds) { return (CRICKET_DATA[ds] || []).length; }); }
var SD_EMPTY = '<div class="sd-empty">This needs the full scorecards from Play-Cricket. They appear here after the automation\u2019s next publish for these seasons (Actions \u2192 Update data \u2192 publish, seasons 2011-2026).</div>';
function sdOppKey(id, name, opp) { return id ? 'id:' + id : 'n:' + (name || '?') + '|' + (opp || ''); }
function sdPair(a, b) { return [a, b].sort().join(' & '); }
function sdLink(name) { return NOT_PLAYERS.has(name) ? _esc(name) : '<a href="#" onclick="sdOpenProfile(' + _esc(JSON.stringify(name)) + ');return false">' + _esc(name) + '</a>'; }



function sdOpts(names, sel, allLabel) { return '<option value="">' + allLabel + '</option>' + names.map(function(n) { return '<option' + (n === sel ? ' selected' : '') + '>' + _esc(n) + '</option>'; }).join(''); }

// ---- highlight tiles at the top of Batting, Bowling and Fielding (follow the Years and Team filters)
function pageTileScope() { return [yearFilterLabel() || 'all years', teamFilterLabel() || 'all XIs'].join(' \u00b7 '); }
function renderBatTiles() {
  var el = document.getElementById('bat-tiles'); if (!el) return;
  var st = computeBatStats(getFiltered(CRICKET_DATA.batting)).filter(function(v) { return v.inn > 0; });
  if (!st.length) { el.innerHTML = ''; return; }
  var by = function(f) { return st.slice().sort(f)[0]; };
  var minInn = st.some(function(v) { return v.inn >= 10; }) ? 10 : 3;
  var runs = by(function(a, b) { return b.runs - a.runs; });
  var avgPool = st.filter(function(v) { return v.inn >= minInn && !isNaN(parseFloat(v.avg)); });
  var avg = avgPool.sort(function(a, b) { return parseFloat(b.avg) - parseFloat(a.avg); })[0];
  var srPool = st.filter(function(v) { return v.srInn >= minInn && v.balls > 0; });
  var sr = srPool.sort(function(a, b) { return parseFloat(b.sr) - parseFloat(a.sr); })[0];
  var six = by(function(a, b) { return b.sixes - a.sixes; });
  el.innerHTML = sdTiles([
    [runs.runs, 'Most runs', sdLink(runs.name) + ' \u00b7 ' + runs.inn + ' innings \u00b7 avg ' + runs.avg],
    avg && [avg.avg, 'Best average', sdLink(avg.name) + ' \u00b7 ' + avg.runs + ' runs \u00b7 ' + minInn + '+ innings'],
    sr && [sr.sr, 'Fastest scorer (strike rate)', sdLink(sr.name) + ' \u00b7 ' + minInn + '+ innings with balls recorded'],
    six && six.sixes && [six.sixes, 'Most sixes', sdLink(six.name) + ' \u00b7 ' + six.fours + ' fours']
  ]) + '<p class="pg-scope">Leaders for ' + pageTileScope() + '</p>';
}
function renderBowlTiles() {
  var el = document.getElementById('bowl-tiles'); if (!el) return;
  var rows = getFiltered(CRICKET_DATA.bowling), st = computeBowlStats(rows).filter(function(v) { return v.ballsBowled > 0; });
  if (!st.length) { el.innerHTML = ''; return; }
  var wk = st.slice().sort(function(a, b) { return b.wickets - a.wickets; })[0];
  var minW = st.some(function(v) { return v.wickets >= 15; }) ? 15 : 5, minB = st.some(function(v) { return v.ballsBowled >= 180; }) ? 180 : 36;
  var avg = st.filter(function(v) { return v.wickets >= minW; }).sort(function(a, b) { return parseFloat(a.avg) - parseFloat(b.avg); })[0];
  var eco = st.filter(function(v) { return v.ballsBowled >= minB; }).sort(function(a, b) { return parseFloat(a.econ) - parseFloat(b.econ); })[0];
  var bf = rows.filter(function(r) { return (r.Wickets || 0) > 0; }).sort(function(a, b) { return b.Wickets - a.Wickets || (a.Runs || 0) - (b.Runs || 0); })[0];
  el.innerHTML = sdTiles([
    [wk.wickets, 'Most wickets', sdLink(wk.name) + ' \u00b7 avg ' + wk.avg + ' \u00b7 econ ' + wk.econ],
    avg && [avg.avg, 'Best average', sdLink(avg.name) + ' \u00b7 ' + avg.wickets + ' wickets \u00b7 ' + minW + '+ wickets'],
    eco && [eco.econ, 'Best economy', sdLink(eco.name) + ' \u00b7 ' + eco.overs + ' overs \u00b7 ' + (minB / 6) + '+ overs'],
    bf && [bf.Wickets + '/' + (bf.Runs || 0), 'Best figures', sdLink(bf.Bowler) + ' \u00b7 v ' + _esc(bf.Opponent) + ', ' + _shortDate(bf.Date)]
  ]) + '<p class="pg-scope">Leaders for ' + pageTileScope() + '</p>';
}
function renderFieldTiles() {
  var el = document.getElementById('field-tiles'); if (!el) return;
  var count = function(rows, col, pred) { var t = {}; rows.forEach(function(r) { if (r[col] && pred(r)) t[r[col]] = (t[r[col]] || 0) + 1; }); var k = Object.keys(t).sort(function(a, b) { return t[b] - t[a]; })[0]; return k ? [k, t[k]] : null; };
  var f = getFiltered(CRICKET_DATA.fielding), k = getFiltered(CRICKET_DATA.keeping);
  var low = function(r) { return (r.Dismissal || '').toLowerCase(); };
  var ct = count(f, 'Fielder', function(r) { return low(r) === 'caught'; }), ro = count(f, 'Fielder', function(r) { return low(r) === 'run out'; });
  var kp = count(k, 'Keeper', function() { return true; }), stp = count(k, 'Keeper', function(r) { return low(r) === 'stumping'; });
  el.innerHTML = sdTiles([
    ct && [ct[1], 'Most catches', sdLink(ct[0]) + ' \u00b7 in the field'],
    ro && [ro[1], 'Most run-outs', sdLink(ro[0])],
    kp && [kp[1], 'Most wicketkeeping dismissals', sdLink(kp[0])],
    stp && [stp[1], 'Most stumpings', sdLink(stp[0])]
  ]) + '<p class="pg-scope">Leaders for ' + pageTileScope() + ' \u00b7 team totals below</p>';
}

// ---------- shared pieces for the scorecard views
var SD_HOW_COL = { 'Caught': 'var(--accent2)', 'Ct & B': 'var(--blue)', 'Bowled': 'var(--accent)', 'LBW': 'var(--green)', 'Stumped': 'var(--gold)', 'Run Out': '#b58cf0', 'Hit Wicket': '#e3b341' };
var SD = { current: { partners: false, dismissals: false, victims: false }, topOnly: false };
function sdCurrent() {   // players who appeared in the most recent season on record
  if (SD._cur) return SD._cur;
  var y = CRICKET_DATA.matches.reduce(function(a, m) { return m.Date.slice(0, 4) > a ? m.Date.slice(0, 4) : a; }, '');
  SD._cur = new Set(); SD._curYear = y;
  CRICKET_DATA.batting.concat(CRICKET_DATA.bowling).forEach(function(r) { if (r.Date.slice(0, 4) === y) SD._cur.add(r.Batter || r.Bowler); });
  return SD._cur;
}
function sdTiles(list) {   // headline tiles: [value, label, context]
  return '<div class="sd-tiles">' + list.filter(Boolean).map(function(t) { return '<div class="sd-tile"><div class="sd-tile-v">' + t[0] + '</div><div class="sd-tile-l">' + t[1] + '</div>' + (t[2] ? '<div class="sd-tile-c">' + t[2] + '</div>' : '') + '</div>'; }).join('') + '</div>';
}
function sdChip(view, label, on, fn) { return '<button type="button" class="sd-chip' + (on ? ' on' : '') + '" aria-pressed="' + (on ? 'true' : 'false') + '" onclick="' + fn + '">' + label + '</button>'; }
function sdBarRow(opts) {   // a row with a bar; opts: badge, title, sub, value, max, label, game (row opens its scorecard)
  var w = opts.max > 0 ? Math.max(3, Math.round(100 * opts.value / opts.max)) : 0;
  var click = opts.game ? ' role="button" tabindex="0" title="Open the scorecard" onclick="openMatchDetail(\'' + opts.game.Date + '\',' + _esc(JSON.stringify(opts.game.Opponent)) + ',\'' + opts.game.Team + '\')" onkeydown="if(event.key===\'Enter\')this.click()"' : '';
  return '<div class="sd-row' + (opts.game ? ' sd-click' : '') + '"' + click + '>' + (opts.badge !== undefined ? '<span class="sd-badge">' + opts.badge + '</span>' : '') +
    '<div class="sd-row-main"><div class="sd-row-t">' + opts.title + '</div>' + (opts.sub ? '<div class="sd-row-s">' + opts.sub + '</div>' : '') + '</div>' +
    '<div class="sd-track"><span class="sd-fill' + (opts.cls ? ' ' + opts.cls : '') + '" style="width:' + w + '%"></span><b>' + opts.label + '</b></div></div>';
}
function sdPanel(title, sub, inner, extra) { return '<section class="sd-panel' + (extra ? ' ' + extra : '') + '"><div class="sd-panel-h"><h3>' + title + '</h3>' + (sub ? '<span class="sd-sub">' + sub + '</span>' : '') + '</div>' + inner + '</section>'; }
function sdRing(counts, total) {   // a ring chart of how dismissals came, with its key
  var keys = Object.keys(counts).sort(function(a, b) { return counts[b] - counts[a]; }), acc = 0;
  var stops = keys.map(function(k) { var from = acc; acc += 100 * counts[k] / total; return (SD_HOW_COL[k] || 'var(--purple)') + ' ' + from.toFixed(2) + '% ' + acc.toFixed(2) + '%'; });
  return '<div class="sd-ring-wrap"><div class="sd-ring" style="background:conic-gradient(' + stops.join(',') + ')" role="img" aria-label="' + keys.map(function(k) { return k + ' ' + Math.round(100 * counts[k] / total) + '%'; }).join(', ') + '"><span>' + total + '<small>out</small></span></div>' +
    '<ul class="sd-key">' + keys.map(function(k) { return '<li><i style="background:' + (SD_HOW_COL[k] || 'var(--purple)') + '"></i>' + _esc(k) + '<b>' + counts[k] + '</b><span>' + Math.round(100 * counts[k] / total) + '%</span></li>'; }).join('') + '</ul></div>';
}
function sdGame(r) { return _shortDate(r.Date) + ' \u00b7 ' + r.Team + ' XI v ' + _esc(r.Opponent); }
function sdNamesLink(a, b) { return sdLink(a) + ' <span class="sd-amp">&amp;</span> ' + sdLink(b); }

// ---------- indexes for head-to-heads and context (rebuilt when the filters change)
function sdIndex() {
  var key = rsKeySafe();
  if (SD._ix && SD._ixKey === key) return SD._ix;
  var gk = function(r) { return r.Date + '|' + r.Team; };
  var ix = { ourBat: {}, ourBowl: {}, oppBowl: {}, oppBat: {}, oppBowlRows: {}, oppBatRows: {}, oppName: {}, oppClub: {} };
  getFiltered(CRICKET_DATA.batting).forEach(function(r) { if (r.Dismissal !== 'DNB') { (ix.ourBat[r.Batter] = ix.ourBat[r.Batter] || {})[gk(r)] = r; } });
  getFiltered(CRICKET_DATA.bowling).forEach(function(r) { (ix.ourBowl[r.Bowler] = ix.ourBowl[r.Bowler] || {})[gk(r)] = r; });
  sdRows('opp_bowling').forEach(function(r) { var k = sdOppKey(r.BowlerId, r.Bowler, r.Opponent); (ix.oppBowl[k] = ix.oppBowl[k] || {})[gk(r)] = r; (ix.oppBowlRows[k] = ix.oppBowlRows[k] || []).push(r); ix.oppName[k] = r.Bowler; ix.oppClub[k] = r.Opponent; });
  sdRows('opp_batting').forEach(function(r) { var k = sdOppKey(r.BatterId, r.Batter, r.Opponent); (ix.oppBat[k] = ix.oppBat[k] || {})[gk(r)] = r; (ix.oppBatRows[k] = ix.oppBatRows[k] || []).push(r); if (!ix.oppName[k]) ix.oppName[k] = r.Batter; ix.oppClub[k] = r.Opponent; });
  var ys = [...new Set(CRICKET_DATA.matches.map(function(m) { return m.Date.slice(0, 4); }))].sort();
  ix.recent = new Set(ys.slice(-2));
  SD._ix = ix; SD._ixKey = key; return ix;
}
function rsKeySafe() { return (typeof selYears !== 'undefined' ? [...selYears].sort().join(',') : '') + '|' + (typeof selTeams !== 'undefined' ? [...selTeams].sort().join(',') : ''); }
function sdIsRecent(r) { return sdIndex().recent.has(r.Date.slice(0, 4)); }
function sdRecentLabel() { return [...sdIndex().recent].join(' & '); }
function sdCmp(v, base, better, dp, unit) {   // "+3.2 vs club" style comparison, coloured by whether it's better
  if (v === null || base === null || isNaN(v) || isNaN(base)) return '';
  var d = v - base, tiny = Math.abs(d) < 0.5 * Math.pow(10, -(dp || 0)), good = better > 0 ? d > 0 : d < 0;
  var cls = tiny || !better ? '' : good ? 'up' : 'down';   // better = 0: neither direction is good or bad
  return '<span class="sd-cmp ' + cls + '">' + (tiny ? '\u00b1' : d > 0 ? '+' : '\u2212') + (tiny ? (0).toFixed(dp || 0) : Math.abs(d).toFixed(dp || 0)) + (unit || '') + '</span>';
}
function sdOppName(k, fallback) { return '<a href="#" class="sd-opp" onclick="sdOppCard(' + _esc(JSON.stringify(k)) + ');return false">' + _esc(fallback || sdIndex().oppName[k] || '?') + '</a>'; }
function sdAvg(runs, outs) { return outs ? runs / outs : null; }
function sdF(v, dp) { return v === null || v === undefined || isNaN(v) ? '\u2013' : (+v).toFixed(dp === undefined ? 1 : dp); }

// ---------- Batting → Partnerships
function renderBatPartnerships() {
  var el = document.getElementById('bat-partners-content'); if (!el) return;
  if (!sdHasDetail()) { el.innerHTML = SD_EMPTY; return; }
  var q = (document.getElementById('bpSearch') || {}).value || '', cur = sdCurrent(), onlyCur = SD.current.partners;
  var all = sdRows('partnerships').filter(function(r) { return !NOT_PLAYERS.has(r.Batter1) && !NOT_PLAYERS.has(r.Batter2); });
  var ps = onlyCur ? all.filter(function(r) { return cur.has(r.Batter1) && cur.has(r.Batter2); }) : all;
  if (q) ps = ps.filter(function(r) { return (r.Batter1 + ' ' + r.Batter2).toLowerCase().indexOf(q.toLowerCase()) >= 0; });
  var avgOf = function(rows) { var done = rows.filter(function(r) { return !r.Unbroken; }).length; return done ? rows.reduce(function(a, r) { return a + r.Runs; }, 0) / done : null; };
  var clubAvg = avgOf(all), recentAvg = avgOf(all.filter(sdIsRecent));
  var stand = function(r) { return r.Runs + (r.Unbroken ? '*' : ''); };
  var pairs = {};
  ps.forEach(function(r) {
    var k = sdPair(r.Batter1, r.Batter2), p = pairs[k] || (pairs[k] = { k: k, rows: [], n: 0, runs: 0, outs: 0, best: null, fifty: 0, hundred: 0, wkts: {} });
    p.rows.push(r); p.n++; p.runs += r.Runs; p.outs += r.Unbroken ? 0 : 1; if (r.Runs >= 50) p.fifty++; if (r.Runs >= 100) p.hundred++; p.wkts[r.Wicket] = (p.wkts[r.Wicket] || 0) + 1;
    if (!p.best || r.Runs > p.best.Runs) p.best = r;
  });
  var plist = Object.values(pairs), best = ps.slice().sort(function(a, b) { return b.Runs - a.Runs; });
  var topPair = plist.slice().sort(function(a, b) { return b.runs - a.runs; })[0];
  // by wicket: record, average all-time and recently, against the club as a whole
  var byW = [];
  for (var w = 1; w <= 10; w++) {
    var rw = ps.filter(function(r) { return r.Wicket === w; }); if (!rw.length) continue;
    var aw = all.filter(function(r) { return r.Wicket === w; });
    byW.push({ w: w, n: rw.length, rec: rw.slice().sort(function(a, b) { return b.Runs - a.Runs; })[0], avg: avgOf(rw), recent: avgOf(aw.filter(sdIsRecent)), allAvg: avgOf(aw), fifty: rw.filter(function(r) { return r.Runs >= 50; }).length });
  }
  var weakest = byW.filter(function(x) { return x.w <= 6 && x.n >= 10; }).sort(function(a, b) { return (a.avg || 0) - (b.avg || 0); })[0];
  var tiles = sdTiles([
    best[0] && [stand(best[0]), 'Record partnership', sdNamesLink(best[0].Batter1, best[0].Batter2) + '<br>' + sdGame(best[0])],
    topPair && [topPair.runs, 'Most runs together', sdNamesLink.apply(null, topPair.k.split(' & ')) + ' \u00b7 ' + topPair.n + ' stands'],
    [sdF(avgOf(ps)), 'Average stand', (q || onlyCur ? 'club ' + sdF(clubAvg) + ' \u00b7 ' : '') + sdRecentLabel() + ': ' + sdF(recentAvg) + ' ' + sdCmp(recentAvg, clubAvg, 1, 1)],
    weakest && [weakest.w + sdOrd(weakest.w) + ' wicket', 'Weakest stand, wickets 1\u20136', 'averages ' + sdF(weakest.avg) + ' \u00b7 ' + sdRecentLabel() + ': ' + sdF(weakest.recent)]
  ]);
  var maxR = Math.max.apply(null, byW.map(function(x) { return x.rec.Runs; }).concat([1])), maxA = Math.max.apply(null, byW.map(function(x) { return Math.max(x.avg || 0, x.recent || 0); }).concat([1]));
  var wkHtml = '<div class="sd-wk-head"><span></span><span>Average stand</span><span>' + sdRecentLabel() + '</span><span>Record</span></div>' + byW.map(function(x) {
    return '<div class="sd-wk"><span class="sd-badge">' + x.w + sdOrd(x.w) + '</span>' +
      '<div class="sd-track"><span class="sd-fill" style="width:' + Math.round(100 * (x.avg || 0) / maxA) + '%"></span><b>' + sdF(x.avg) + '</b><i class="sd-tick" style="left:' + Math.round(100 * (x.recent || 0) / maxA) + '%" title="' + sdRecentLabel() + ' average"></i></div>' +
      '<span class="sd-wk-r">' + sdF(x.recent) + ' ' + sdCmp(x.recent, x.allAvg, 1, 1) + '</span>' +
      '<span class="sd-wk-rec sd-click" role="button" tabindex="0" title="' + _esc(x.rec.Batter1 + ' & ' + x.rec.Batter2 + ', ' + x.rec.Date) + '" onclick="openMatchDetail(\'' + x.rec.Date + '\',' + _esc(JSON.stringify(x.rec.Opponent)) + ',\'' + x.rec.Team + '\')"><b>' + stand(x.rec) + '</b> ' + _esc(x.rec.Batter1.split(' ').pop()) + ' & ' + _esc(x.rec.Batter2.split(' ').pop()) + '</span></div>';
  }).join('') + '<p class="sd-note">Bars are the average stand for each wicket (runs per completed partnership); the white mark is the ' + sdRecentLabel() + ' average. Tap a record for its scorecard.</p>';
  var topHtml = best.slice(0, 10).map(function(r) { return sdBarRow({ badge: r.Wicket + sdOrd(r.Wicket), title: sdNamesLink(r.Batter1, r.Batter2), sub: sdGame(r), value: r.Runs, max: best[0].Runs, label: stand(r), game: r, cls: 'warm' }); }).join('');
  var pairCards = plist.filter(function(p) { return p.n >= 3; }).sort(function(a, b) { return b.runs - a.runs; }).slice(0, 12).map(function(p, i) {
    var nm = p.k.split(' & '), avg = sdAvg(p.runs, p.outs);
    // what the club usually manages for the same wickets, so a pair that bats at 1 isn't judged against tail-end stands
    var expect = 0, n = 0; p.rows.forEach(function(r) { var x = byW.find(function(y) { return y.w === r.Wicket; }); if (x && x.allAvg !== null) { expect += x.allAvg; n++; } });
    var exp = n ? expect / n : null, recent = p.rows.filter(sdIsRecent);
    return '<div class="sd-pair"><div class="sd-pair-rank">' + (i + 1) + '</div><div class="sd-pair-names">' + sdNamesLink(nm[0], nm[1]) + '</div>' +
      '<div class="sd-pair-stats"><div><b>' + p.runs + '</b><span>runs</span></div><div><b>' + p.n + '</b><span>stands</span></div><div><b>' + sdF(avg) + '</b><span>average</span></div><div><b>' + p.best.Runs + (p.best.Unbroken ? '*' : '') + '</b><span>best</span></div></div>' +
      '<div class="sd-pair-foot">' + (exp !== null && avg !== null ? sdCmp(avg, exp, 1, 1) + ' vs the club\u2019s average for the same wickets (' + sdF(exp) + ')' : '') +
      '<br>' + (p.hundred ? p.hundred + '\u00d7 100+ \u00b7 ' : '') + p.fifty + '\u00d7 50+' + (recent.length ? ' \u00b7 ' + recent.length + ' stands in ' + sdRecentLabel() : '') + '</div></div>';
  }).join('');
  el.innerHTML = '<div class="sd-tools"><input id="bpSearch" class="search-box" placeholder="Find a player\u2019s partnerships" value="' + _esc(q) + '" oninput="renderBatPartnerships()">' +
    sdChip('partners', 'Current players only', onlyCur, 'SD.current.partners=!SD.current.partners;renderBatPartnerships()') + '<span class="sd-sub">* not out</span></div>' + tiles +
    (ps.length ? '<div class="sd-two">' + sdPanel('By wicket', 'average stand, recent seasons and the record', wkHtml) + sdPanel('Highest partnerships', 'tap for the scorecard', topHtml) + '</div>' +
      sdPanel('Best pairs', 'at least 3 partnerships together \u00b7 compared with what the club usually scores for the same wickets', pairCards ? '<div class="sd-pairs">' + pairCards + '</div>' : '<p class="sd-none">No pair has batted together three times here.</p>')
      : '<p class="sd-none">No partnerships match.</p>');
  var inp = document.getElementById('bpSearch'); if (q && inp) { inp.focus(); inp.setSelectionRange(q.length, q.length); }
}

// ---------- Batting → How we get out (with head-to-heads)
function renderBatDismissals() {
  var el = document.getElementById('bat-dismissals-content'); if (!el) return;
  if (!sdHasDetail()) { el.innerHTML = SD_EMPTY; return; }
  var ix = sdIndex(), who = (document.getElementById('bdWho') || {}).value || '', cur = sdCurrent(), onlyCur = SD.current.dismissals;
  var all = sdRows('dismissals').filter(function(r) { return !NOT_PLAYERS.has(r.Batter); });
  var pool = onlyCur ? all.filter(function(r) { return cur.has(r.Batter); }) : all;
  var batters = [...new Set(pool.map(function(r) { return r.Batter; }))].sort();
  if (who && batters.indexOf(who) < 0) who = '';
  var mine = who ? pool.filter(function(r) { return r.Batter === who; }) : pool;
  var mix = function(rows) { var h = {}; rows.forEach(function(r) { h[r.How] = (h[r.How] || 0) + 1; }); return h; };
  var how = mix(mine), clubHow = mix(all), recentHow = mix(mine.filter(sdIsRecent));
  var tot = mine.length, clubTot = all.length, recTot = mine.filter(sdIsRecent).length;
  // head-to-head for each opposition bowler: games he bowled when this batter (or any of ours) batted, and wickets
  var foes = {};
  mine.filter(function(r) { return r.Bowler; }).forEach(function(r) {
    var k = sdOppKey(r.BowlerId, r.Bowler, r.Opponent), f = foes[k] || (foes[k] = { k: k, outs: 0, victims: {}, last: r });
    f.outs++; f.victims[r.Batter] = (f.victims[r.Batter] || 0) + 1; if (r.Date > f.last.Date) f.last = r;
  });
  Object.values(foes).forEach(function(f) {
    var games = Object.keys(ix.oppBowl[f.k] || {});
    if (who) {
      var faced = games.filter(function(g) { return ix.ourBat[who] && ix.ourBat[who][g]; });
      f.games = faced.length;
      var runs = faced.reduce(function(a, g) { return a + (typeof ix.ourBat[who][g].Runs === 'number' ? ix.ourBat[who][g].Runs : 0); }, 0);
      f.avgIn = faced.length ? runs / faced.length : null;
    } else { f.games = games.length; }
    f.rate = f.games ? f.outs / f.games : null;
  });
  var myInns = who ? Object.values(ix.ourBat[who] || {}) : [];
  var myRpi = myInns.length ? myInns.reduce(function(a, r) { return a + (typeof r.Runs === 'number' ? r.Runs : 0); }, 0) / myInns.length : null;
  var flist = Object.values(foes).sort(function(a, b) { return b.outs - a.outs || (b.rate || 0) - (a.rate || 0); });
  var tough = Object.values(foes).filter(function(f) { return f.games >= (who ? 2 : 4) && f.outs >= 2; }).sort(function(a, b) { return b.rate - a.rate || b.outs - a.outs; }).slice(0, 8);
  var main = Object.keys(how).sort(function(a, b) { return how[b] - how[a]; })[0];
  var pct = function(h, k, t) { return t ? 100 * (h[k] || 0) / t : null; };
  var tiles = sdTiles([
    [tot, who ? 'Times ' + _esc(who.split(' ')[0]) + ' has been out' : 'Dismissals', who ? (myRpi !== null ? myInns.length + ' innings \u00b7 ' + sdF(myRpi) + ' runs per innings' : '') : batters.length + ' batters'],
    main && [Math.round(pct(how, main, tot)) + '%', _esc(main), who ? 'club ' + Math.round(pct(clubHow, main, clubTot)) + '% ' + sdCmp(pct(how, main, tot), pct(clubHow, main, clubTot), 0, 0, ' pts') : sdRecentLabel() + ': ' + Math.round(pct(recentHow, main, recTot) || 0) + '%'],
    flist[0] && [flist[0].outs, 'Most by one bowler', '<b>' + sdOppName(flist[0].k) + '</b> \u00b7 ' + _esc(ix.oppClub[flist[0].k] || '') + (flist[0].games ? ' \u00b7 in ' + flist[0].games + ' games' : '')],
    tough[0] && [sdF(tough[0].rate, 2), 'Wickets per game: toughest matchup', sdOppName(tough[0].k) + ' \u00b7 ' + tough[0].outs + ' wickets in ' + tough[0].games + ' games' + (who ? ' bowling at him' : '')]
  ]);
  var card = function(f) {
    var vic = Object.keys(f.victims).sort(function(x, y) { return f.victims[y] - f.victims[x]; });
    var h2h = f.games ? '<div class="sd-h2h"><span><b>' + f.games + '</b> games</span><span><b>' + f.outs + '</b> ' + (who ? 'out' : 'wickets') + '</span><span><b>' + sdF(f.rate, 2) + '</b> per game</span>' +
      (who && f.avgIn !== null ? '<span>avg <b>' + sdF(f.avgIn) + '</b> in them ' + sdCmp(f.avgIn, myRpi, 1, 1) + '</span>' : '') + '</div>' : '';
    return '<div class="sd-foe' + (f.rate >= 0.5 && f.games >= 2 ? ' hot' : '') + '"><div class="sd-foe-n">' + f.outs + '<small>' + (who ? 'times' : 'wickets') + '</small></div><div class="sd-foe-main"><div class="sd-foe-name">' + sdOppName(f.k) + '</div><div class="sd-sub">' + _esc(ix.oppClub[f.k] || '') + ' \u00b7 last ' + _shortDate(f.last.Date) + '</div>' + h2h +
      (who ? '' : '<div class="sd-chips-s">' + vic.slice(0, 4).map(function(v) { return '<span>' + _esc(v) + (f.victims[v] > 1 ? ' \u00d7' + f.victims[v] : '') + '</span>'; }).join('') + (vic.length > 4 ? '<span>+' + (vic.length - 4) + '</span>' : '') + '</div>') + '</div></div>';
  };
  var ringCmp = '<table class="sd-mini"><thead><tr><th>How</th><th>' + (who ? _esc(who.split(' ')[0]) : 'All') + '</th><th>' + (who ? 'Club' : sdRecentLabel()) + '</th></tr></thead><tbody>' +
    Object.keys(how).sort(function(a, b) { return how[b] - how[a]; }).map(function(k) {
      var me = pct(how, k, tot), other = who ? pct(clubHow, k, clubTot) : pct(recentHow, k, recTot);
      return '<tr><td><i class="sd-sw" style="background:' + (SD_HOW_COL[k] || 'var(--purple)') + '"></i>' + _esc(k) + '</td><td>' + Math.round(me) + '%</td><td>' + (other === null ? '\u2013' : Math.round(other) + '% ') + (other === null ? '' : sdCmp(me, other, 0, 0, '')) + '</td></tr>';
    }).join('') + '</tbody></table>';
  el.innerHTML = '<div class="sd-tools"><label class="sd-label">Batter <select id="bdWho" onchange="renderBatDismissals()">' + sdOpts(batters, who, 'All our batters') + '</select></label>' +
    sdChip('dismissals', 'Current players only', onlyCur, 'SD.current.dismissals=!SD.current.dismissals;renderBatDismissals()') + '<span class="sd-sub">Tap a bowler\u2019s name for his full record against us</span></div>' + tiles +
    (tot ? '<div class="sd-two sd-two-wide">' + sdPanel(who ? _esc(who) + '\u2019s bowlers' : 'Who gets us out', who ? 'every bowler who has dismissed him \u00b7 games = games he bowled when ' + _esc(who.split(' ')[0]) + ' batted' : 'games = games he bowled against us',
        '<div class="sd-foes">' + flist.slice(0, who ? 16 : 14).map(card).join('') + '</div>') +
      '<div>' + sdPanel(who ? 'How ' + _esc(who.split(' ')[0]) + ' gets out' : 'How we get out', who ? 'compared with the whole club' : 'compared with ' + sdRecentLabel(), sdRing(how, tot) + ringCmp) +
      (tough.length ? sdPanel('Toughest matchups', 'most wickets per game bowled at ' + (who ? 'him' : 'us') + ' (2+ wickets)', tough.map(function(f) { return sdBarRow({ title: sdOppName(f.k), sub: _esc(ix.oppClub[f.k] || '') + ' \u00b7 ' + f.outs + ' wickets in ' + f.games + ' games', value: f.rate, max: tough[0].rate, label: sdF(f.rate, 2) + ' per game', cls: 'warm' }); }).join('')) : '') + '</div></div>'
      : '<p class="sd-none">No dismissals here.</p>');
}

// ---------- Bowling → Wickets & victims (with head-to-heads)
function renderBowlVictims() {
  var el = document.getElementById('bowl-victims-content'); if (!el) return;
  if (!sdHasDetail()) { el.innerHTML = SD_EMPTY; return; }
  var ix = sdIndex(), who = (document.getElementById('bvWho') || {}).value || '', cur = sdCurrent(), onlyCur = SD.current.victims, topOnly = SD.topOnly;
  var allOb = sdRows('opp_batting').filter(function(r) { return r.Bowler && !NOT_PLAYERS.has(r.Bowler) && r.Dismissal !== 'Run Out'; });
  var ob = onlyCur ? allOb.filter(function(r) { return cur.has(r.Bowler); }) : allOb;
  var top = function(r) { return typeof r.Pos === 'number' && r.Pos <= 4; };
  var bowlers = [...new Set(ob.map(function(r) { return r.Bowler; }))].sort();
  if (who && bowlers.indexOf(who) < 0) who = '';
  var chips = sdChip('victims', 'Current players only', onlyCur, 'SD.current.victims=!SD.current.victims;renderBowlVictims()') + sdChip('victims', 'Top order only', topOnly, 'SD.topOnly=!SD.topOnly;renderBowlVictims()');
  var picker = '<label class="sd-label">Bowler <select id="bvWho" onchange="renderBowlVictims()">' + sdOpts(bowlers, who, 'All our bowlers') + '</select></label>';
  var clubTopPct = allOb.length ? 100 * allOb.filter(top).length / allOb.length : null;
  var victimRuns = function(rows) { return rows.length ? rows.reduce(function(a, r) { return a + (r.Runs || 0); }, 0) / rows.length : null; };
  var clubVR = victimRuns(allOb);
  if (topOnly) ob = ob.filter(top);
  if (!who) {
    var by = {};
    ob.forEach(function(r) { var b = by[r.Bowler] || (by[r.Bowler] = { n: 0, top: 0, rec: 0, runs: 0, how: {} }); b.n++; b.runs += r.Runs || 0; if (top(r)) b.top++; if (sdIsRecent(r)) b.rec++; b.how[r.Dismissal] = (b.how[r.Dismissal] || 0) + 1; });
    var names = Object.keys(by).filter(function(n) { return by[n].n >= 5; }).sort(function(a, b) { return by[b].n - by[a].n; });
    var max = names.length ? by[names[0]].n : 1, mostTop = names.slice().sort(function(a, b) { return by[b].top - by[a].top; })[0];
    var rows = names.slice(0, 20).map(function(n) {
      var b = by[n], w1 = Math.max(2, Math.round(100 * b.top / max)), w2 = Math.round(100 * (b.n - b.top) / max), g = Object.keys(ix.ourBowl[n] || {}).length;
      return '<div class="sd-row"><div class="sd-row-main"><div class="sd-row-t">' + sdLink(n) + '</div><div class="sd-row-s">' + (g ? sdF(b.n / g, 2) + ' a game \u00b7 ' : '') + Math.round(100 * b.top / b.n) + '% top order ' + sdCmp(100 * b.top / b.n, clubTopPct, 1, 0, ' pts') + ' \u00b7 victims made ' + sdF(b.runs / b.n) + ' ' + sdCmp(b.runs / b.n, clubVR, -1, 1) + (b.rec ? ' \u00b7 ' + b.rec + ' in ' + sdRecentLabel() : '') + '</div></div>' +
        '<div class="sd-track sd-stack"><span class="sd-fill" style="width:' + w1 + '%"></span><span class="sd-fill rest" style="left:' + w1 + '%;width:' + w2 + '%"></span><b>' + b.n + '</b></div></div>';
    }).join('');
    el.innerHTML = '<div class="sd-tools">' + picker + chips + '</div>' + sdTiles([
        names[0] && [by[names[0]].n, topOnly ? 'Most top-order wickets' : 'Most wickets', sdLink(names[0])],
        !topOnly && mostTop && [by[mostTop].top, 'Most top-order wickets', sdLink(mostTop) + ' \u00b7 batting 1\u20134'],
        [sdF(clubTopPct, 0) + '%', 'Club top-order share', 'of all our wickets \u00b7 ' + sdRecentLabel() + ': ' + sdF(allOb.filter(sdIsRecent).length ? 100 * allOb.filter(sdIsRecent).filter(top).length / allOb.filter(sdIsRecent).length : null, 0) + '%'],
        [sdF(clubVR), 'Runs per victim', 'what batters had made when we got them out \u00b7 lower is better']
      ]) + sdPanel('Our bowlers\u2019 wickets', '<i class="sd-dot"></i> top order (1\u20134) <i class="sd-dot rest"></i> the rest \u00b7 green/red = better/worse than the club \u00b7 pick a bowler for his victims', rows || '<p class="sd-none">No bowler with 5+ wickets here.</p>');
    return;
  }
  var mine = ob.filter(function(r) { return r.Bowler === who; }), vic = {}, how = {};
  var myGames = ix.ourBowl[who] || {};
  mine.forEach(function(r) {
    how[r.Dismissal] = (how[r.Dismissal] || 0) + 1;
    var k = sdOppKey(r.BatterId, r.Batter, r.Opponent), v = vic[k] || (vic[k] = { k: k, n: 0, top: 0, how: {}, games: [], last: r });
    v.n++; if (top(r)) v.top++; v.how[r.Dismissal] = (v.how[r.Dismissal] || 0) + 1; v.games.push(r); if (r.Date > v.last.Date) v.last = r;
  });
  Object.values(vic).forEach(function(v) {   // head-to-head: games where both played
    var met = Object.keys(ix.oppBat[v.k] || {}).filter(function(g) { return myGames[g]; });
    v.met = met.length; v.rate = met.length ? v.n / met.length : null;
    v.runsVs = met.length ? met.reduce(function(a, g) { return a + (ix.oppBat[v.k][g].Runs || 0); }, 0) / met.length : null;
  });
  var list = Object.values(vic).sort(function(a, b) { return b.n - a.n || (b.rate || 0) - (a.rate || 0) || b.last.Date.localeCompare(a.last.Date); });
  var topN = mine.filter(top).length, rep = list.filter(function(v) { return v.n >= 2; }), g = Object.keys(myGames).length;
  var tile = function(v) {
    return '<div class="sd-foe' + (v.n >= 2 ? ' hot' : '') + '"><div class="sd-foe-n">' + v.n + '<small>' + (v.n === 1 ? 'time' : 'times') + '</small></div><div class="sd-foe-main"><div class="sd-foe-name">' + sdOppName(v.k) + (v.top ? ' <span class="sd-tag">top order</span>' : '') + '</div>' +
      '<div class="sd-sub">' + _esc(ix.oppClub[v.k] || '') + ' \u00b7 ' + Object.keys(v.how).map(function(h) { return _esc(h).toLowerCase() + (v.how[h] > 1 ? ' \u00d7' + v.how[h] : ''); }).join(', ') + '</div>' +
      (v.met ? '<div class="sd-h2h"><span><b>' + v.met + '</b> met</span><span><b>' + sdF(v.rate, 2) + '</b> per game</span><span>he averaged <b>' + sdF(v.runsVs) + '</b></span></div>' : '') +
      '<div class="sd-chips-s">' + v.games.slice(-4).map(function(gm) { return '<span class="sd-click" role="button" tabindex="0" title="Open the scorecard" onclick="openMatchDetail(\'' + gm.Date + '\',' + _esc(JSON.stringify(gm.Opponent)) + ',\'' + gm.Team + '\')">' + _shortDate(gm.Date) + '</span>'; }).join('') + '</div></div></div>';
  };
  var myVR = victimRuns(mine), recent = mine.filter(sdIsRecent);
  el.innerHTML = '<div class="sd-tools">' + picker + chips + '<span class="sd-sub">Tap a batter\u2019s name for his full record against us</span></div>' + sdTiles([
      [mine.length, 'Wickets', list.length + ' different batters \u00b7 ' + (g ? sdF(mine.length / g, 2) + ' a game' : '') + (recent.length ? ' \u00b7 ' + recent.length + ' in ' + sdRecentLabel() : '')],
      [topN, 'Top-order wickets', (mine.length ? Math.round(100 * topN / mine.length) + '% ' : '') + '\u00b7 club ' + sdF(clubTopPct, 0) + '% ' + (mine.length ? sdCmp(100 * topN / mine.length, clubTopPct, 1, 0, ' pts') : '')],
      [sdF(myVR), 'Runs per victim', 'club ' + sdF(clubVR) + ' ' + sdCmp(myVR, clubVR, -1, 1) + ' \u00b7 lower = gets them early'],
      [rep.length, 'Repeat victims', 'dismissed more than once']
    ]) + '<div class="sd-two sd-two-wide">' + sdPanel('Victims', 'repeat victims first \u00b7 met = games they both played \u00b7 tap a date for the scorecard', list.length ? '<div class="sd-foes">' + list.slice(0, 40).map(tile).join('') + '</div>' : '<p class="sd-none">No wickets here.</p>') +
    sdPanel('How his wickets came', 'compared with the whole club', mine.length ? sdRing(how, mine.length) + (function() {
      var club = {}; allOb.forEach(function(r) { club[r.Dismissal] = (club[r.Dismissal] || 0) + 1; });
      return '<table class="sd-mini"><thead><tr><th>How</th><th>' + _esc(who.split(' ')[0]) + '</th><th>Club</th></tr></thead><tbody>' + Object.keys(how).sort(function(a, b) { return how[b] - how[a]; }).map(function(k) {
        var me = 100 * how[k] / mine.length, c = 100 * (club[k] || 0) / allOb.length;
        return '<tr><td><i class="sd-sw" style="background:' + (SD_HOW_COL[k] || 'var(--purple)') + '"></i>' + _esc(k) + '</td><td>' + Math.round(me) + '%</td><td>' + Math.round(c) + '% ' + sdCmp(me, c, 0, 0, '') + '</td></tr>';
      }).join('') + '</tbody></table>';
    })() : '') + '</div>';
}

// ---------- Opponents → Opposition players (with context)
function renderOppPlayers() {
  var el = document.getElementById('opp-players-content'); if (!el) return;
  if (!sdHasDetail()) { el.innerHTML = SD_EMPTY; return; }
  var ix = sdIndex(), ob = sdRows('opp_batting'), ow = sdRows('opp_bowling');
  var last = {}; ob.concat(ow).forEach(function(r) { if (!last[r.Opponent] || r.Date > last[r.Opponent]) last[r.Opponent] = r.Date; });
  var opps = Object.keys(last).sort(function(a, b) { return last[b].localeCompare(last[a]); });
  var sel = document.getElementById('opWho'), opp = sel && sel.value && opps.indexOf(sel.value) >= 0 ? sel.value : opps[0];
  if (window._opForce) { if (opps.indexOf(window._opForce) < 0) { el.innerHTML = '<p class="fx-empty">No scorecard detail for their players yet.</p>'; return; } opp = window._opForce; }
  var batAgg = function(rows) { var runs = 0, outs = 0; rows.forEach(function(r) { runs += r.Runs || 0; if (!/not out|retired/i.test(r.Dismissal || '')) outs++; }); return { runs: runs, outs: outs, avg: sdAvg(runs, outs), inns: rows.length }; };
  var bowlAgg = function(rows) { var b = 0, r = 0, w = 0; rows.forEach(function(x) { b += oversToBalls(x.Overs || 0); r += x.Runs || 0; w += x.Wickets || 0; }); return { w: w, avg: w ? r / w : null, econ: b ? r / (b / 6) : null }; };
  var oppBat = ob.filter(function(r) { return r.Opponent === opp; }), oppBowl = ow.filter(function(r) { return r.Opponent === opp; });
  var allB = batAgg(ob), clubB = batAgg(oppBat), recB = batAgg(oppBat.filter(sdIsRecent));
  var allW = bowlAgg(ow), clubW = bowlAgg(oppBowl), recW = bowlAgg(oppBowl.filter(sdIsRecent));
  var bat = {}, bwl = {};
  oppBat.forEach(function(r) { var k = sdOppKey(r.BatterId, r.Batter, r.Opponent); (bat[k] = bat[k] || []).push(r); });
  oppBowl.forEach(function(r) { var k = sdOppKey(r.BowlerId, r.Bowler, r.Opponent); (bwl[k] = bwl[k] || []).push(r); });
  var bl = Object.keys(bat).map(function(k) { var a = batAgg(bat[k]); a.k = k; a.rows = bat[k]; a.hs = bat[k].slice().sort(function(x, y) { return (y.Runs || 0) - (x.Runs || 0); })[0]; a.last = bat[k].reduce(function(m, r) { return r.Date > m ? r.Date : m; }, ''); a.fifty = bat[k].filter(function(r) { return (r.Runs || 0) >= 50; }).length; return a; }).sort(function(a, b) { return b.runs - a.runs; });
  var wl = Object.keys(bwl).map(function(k) { var a = bowlAgg(bwl[k]); a.k = k; a.n = bwl[k].length; a.last = bwl[k].reduce(function(m, r) { return r.Date > m ? r.Date : m; }, ''); return a; }).sort(function(a, b) { return b.w - a.w; });
  var mxB = bl.length ? bl[0].runs : 1, mxW = wl.length ? wl[0].w : 1;
  var nNo = function(r) { return (r.Runs || 0) + (/not out/i.test(r.Dismissal || '') ? '*' : ''); };
  var batRows = bl.slice(0, 10).map(function(b) { return sdBarRow({ title: sdOppName(b.k), sub: b.inns + ' inns \u00b7 avg ' + sdF(b.avg) + ' ' + sdCmp(b.avg, allB.avg, -1, 1) + ' \u00b7 best ' + nNo(b.hs) + (b.fifty ? ' \u00b7 ' + b.fifty + '\u00d7 50' : '') + ' \u00b7 last ' + b.last.slice(0, 4), value: b.runs, max: mxB, label: b.runs, cls: 'warm' }); }).join('');
  var bowlRows = wl.slice(0, 10).map(function(b) { return sdBarRow({ title: sdOppName(b.k), sub: b.n + ' games \u00b7 avg ' + sdF(b.avg) + ' ' + sdCmp(b.avg, allW.avg, 1, 1) + ' \u00b7 econ ' + sdF(b.econ, 2) + ' \u00b7 last ' + b.last.slice(0, 4), value: b.w, max: mxW, label: b.w, cls: 'warm' }); }).join('');
  var hs = ob.filter(function(r) { return typeof r.Runs === 'number'; }).sort(function(a, b) { return b.Runs - a.Runs; }).slice(0, 8);
  var bb = ow.filter(function(r) { return (r.Wickets || 0) > 0; }).sort(function(a, b) { return b.Wickets - a.Wickets || (a.Runs || 0) - (b.Runs || 0); }).slice(0, 8);
  var recRow = function(fig, k, name, r) { return '<div class="sd-rec"><b class="sd-click" role="button" tabindex="0" title="Open the scorecard" onclick="openMatchDetail(\'' + r.Date + '\',' + _esc(JSON.stringify(r.Opponent)) + ',\'' + r.Team + '\')">' + fig + '</b><span><span class="sd-row-t">' + sdOppName(k, name) + '</span><span class="sd-row-s">' + sdGame(r) + '</span></span></div>'; };
  // note: for opposition batters a LOWER average against us is better for Hessle (and a higher bowling average)
  el.innerHTML = '<div class="sd-tools"><label class="sd-label">Opponent <select id="opWho" onchange="renderOppPlayers()">' + opps.map(function(o) { return '<option' + (o === opp ? ' selected' : '') + '>' + _esc(o) + '</option>'; }).join('') + '</select></label><span class="sd-sub">Tap a player for his full record against us \u00b7 green/red = good/bad for Hessle</span></div>' +
    sdTiles([
      [sdF(clubB.avg), 'Their batting average v us', 'all clubs ' + sdF(allB.avg) + ' ' + sdCmp(clubB.avg, allB.avg, -1, 1) + ' \u00b7 ' + sdRecentLabel() + ': ' + sdF(recB.avg)],
      [sdF(clubW.avg), 'Their bowling average v us', 'all clubs ' + sdF(allW.avg) + ' ' + sdCmp(clubW.avg, allW.avg, 1, 1) + ' \u00b7 ' + sdRecentLabel() + ': ' + sdF(recW.avg)],
      bl[0] && [bl[0].runs, 'Most runs against us', sdOppName(bl[0].k) + ' \u00b7 ' + bl[0].inns + ' innings'],
      wl[0] && [wl[0].w, 'Most wickets against us', sdOppName(wl[0].k) + ' \u00b7 ' + wl[0].n + ' games']
    ]) +
    '<div class="sd-two">' + sdPanel(_esc(opp) + '\u2019s danger batters', 'most runs against Hessle \u00b7 average compared with all opposition batters (' + sdF(allB.avg) + ')', batRows || '<p class="sd-none">No batting recorded.</p>') +
    sdPanel(_esc(opp) + '\u2019s danger bowlers', 'most wickets against Hessle \u00b7 average compared with all opposition bowlers (' + sdF(allW.avg) + ')', bowlRows || '<p class="sd-none">No bowling recorded.</p>') + '</div>' +
    '<div class="sd-two">' + sdPanel('Highest scores against Hessle', 'any club \u00b7 tap the score for the scorecard', hs.map(function(r) { return recRow(nNo(r), sdOppKey(r.BatterId, r.Batter, r.Opponent), r.Batter, r); }).join('')) +
    sdPanel('Best bowling against Hessle', 'any club \u00b7 tap the figures for the scorecard', bb.map(function(r) { return recRow((r.Wickets || 0) + '/' + (r.Runs || 0), sdOppKey(r.BowlerId, r.Bowler, r.Opponent), r.Bowler, r); }).join('')) + '</div>';
}

// ---------- an opposition player's full record against Hessle
function sdOppCard(k) {
  var ix = sdIndex(), name = ix.oppName[k] || '?', club = ix.oppClub[k] || '';
  var id = k.indexOf('id:') === 0 ? k.slice(3) : null;
  var same = function(r, idf, nf) { return id ? r[idf] === id : sdOppKey(r[idf], r[nf], r.Opponent) === k; };
  var batRows = (CRICKET_DATA.opp_batting || []).filter(function(r) { return same(r, 'BatterId', 'Batter'); });
  var bowlRows = (CRICKET_DATA.opp_bowling || []).filter(function(r) { return same(r, 'BowlerId', 'Bowler'); });
  var ourOuts = (CRICKET_DATA.dismissals || []).filter(function(r) { return same(r, 'BowlerId', 'Bowler'); });
  var seasons = [...new Set(batRows.concat(bowlRows).map(function(r) { return r.Date.slice(0, 4); }))].sort().reverse();
  var tot = { inns: 0, runs: 0, outs: 0, hs: null, w: 0, b: 0, r: 0 };
  var rows = seasons.map(function(y) {
    var bt = batRows.filter(function(r) { return r.Date.slice(0, 4) === y; }), bw = bowlRows.filter(function(r) { return r.Date.slice(0, 4) === y; });
    var runs = 0, outs = 0, hs = null; bt.forEach(function(r) { runs += r.Runs || 0; if (!/not out|retired/i.test(r.Dismissal || '')) outs++; if (!hs || (r.Runs || 0) > (hs.Runs || 0)) hs = r; });
    var w = 0, b = 0, rc = 0; bw.forEach(function(r) { w += r.Wickets || 0; b += oversToBalls(r.Overs || 0); rc += r.Runs || 0; });
    tot.inns += bt.length; tot.runs += runs; tot.outs += outs; tot.w += w; tot.b += b; tot.r += rc; if (hs && (!tot.hs || (hs.Runs || 0) > (tot.hs.Runs || 0))) tot.hs = hs;
    var nNo = function(r) { return r ? (r.Runs || 0) + (/not out/i.test(r.Dismissal || '') ? '*' : '') : '\u2013'; };
    return '<tr><td><b>' + y + '</b></td><td>' + (bt.length || '\u2013') + '</td><td>' + (bt.length ? runs : '\u2013') + '</td><td>' + sdF(sdAvg(runs, outs)) + '</td><td>' + nNo(hs) + '</td><td>' + (bw.length || '\u2013') + '</td><td>' + (bw.length ? w : '\u2013') + '</td><td>' + (w ? sdF(rc / w) : '\u2013') + '</td><td>' + (b ? sdF(rc / (b / 6), 2) : '\u2013') + '</td></tr>';
  }).join('');
  var byOurBowler = {}; batRows.filter(function(r) { return r.Bowler; }).forEach(function(r) { byOurBowler[r.Bowler] = (byOurBowler[r.Bowler] || 0) + 1; });
  var hisVictims = {}; ourOuts.forEach(function(r) { hisVictims[r.Batter] = (hisVictims[r.Batter] || 0) + 1; });
  var list = function(o, fmt) { var ks = Object.keys(o).sort(function(a, b) { return o[b] - o[a]; }); return ks.length ? ks.slice(0, 6).map(fmt).join('') : '<p class="sd-none">None</p>'; };
  var html = '<div class="sd-oc-head"><div><h2>' + _esc(name) + '</h2><div class="sd-sub">' + _esc(club) + ' \u00b7 against Hessle ' + (seasons.length ? seasons[seasons.length - 1] + '\u2013' + seasons[0] : '') + '</div></div><button type="button" class="sd-oc-x" aria-label="Close" onclick="sdOppCardClose()">\u2715</button></div>' +
    sdTiles([
      tot.inns && [tot.runs, 'Runs against us', tot.inns + ' innings \u00b7 avg ' + sdF(sdAvg(tot.runs, tot.outs)) + ' \u00b7 best ' + (tot.hs ? (tot.hs.Runs || 0) + (/not out/i.test(tot.hs.Dismissal || '') ? '*' : '') : '\u2013')],
      bowlRows.length && [tot.w, 'Wickets against us', bowlRows.length + ' games \u00b7 avg ' + (tot.w ? sdF(tot.r / tot.w) : '\u2013') + ' \u00b7 econ ' + (tot.b ? sdF(tot.r / (tot.b / 6), 2) : '\u2013')]
    ]) +
    '<div class="table-wrap"><table class="sd-mini sd-oc-table"><thead><tr><th>Season</th><th>Inns</th><th>Runs</th><th>Avg</th><th>Best</th><th>Games bowled</th><th>Wkts</th><th>Avg</th><th>Econ</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
    '<div class="sd-two" style="margin-top:14px">' + sdPanel('Who gets him out', 'our bowlers', list(byOurBowler, function(b) { return '<div class="sd-rv"><span class="sd-rv-n">' + byOurBowler[b] + '\u00d7</span><span>' + sdLink(b) + '</span></div>'; })) +
    sdPanel('Who he gets out', 'our batters', list(hisVictims, function(b) { return '<div class="sd-rv"><span class="sd-rv-n">' + hisVictims[b] + '\u00d7</span><span>' + sdLink(b) + '</span></div>'; })) + '</div>';
  var ov = document.getElementById('sd-oc'); if (!ov) { ov = document.createElement('div'); ov.id = 'sd-oc'; ov.className = 'sd-oc'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    ov.addEventListener('click', function(e) { if (e.target === ov) sdOppCardClose(); }); document.body.appendChild(ov); }
  ov.innerHTML = '<div class="sd-oc-box">' + html + '</div>'; ov.style.display = 'flex'; ov.setAttribute('aria-label', name + ' against Hessle');
  var x = ov.querySelector('.sd-oc-x'); if (x) x.focus();
}
function sdOppCardClose() { var ov = document.getElementById('sd-oc'); if (ov) ov.style.display = 'none'; }
document.addEventListener('keydown', function(e) { if (e.key === 'Escape') sdOppCardClose(); });

// ---------- Player profile: partners and rivals




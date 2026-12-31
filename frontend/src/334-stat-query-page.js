// ════ Stat Query: filter sidebar + leaderboard with podium; tap a player for their charts by season and by opponent ════
// The old builder's controls stay in the page (hidden) and still do the sums: this view sets them, runs the query, and draws the answer.
var SQX = { stack: [], asked: '', copied: 0, sort: null, keep: null, runs: 0, held: false };
// Its own pickers decide what's counted. When the year or XI has changed on another page, they start on that, where you can see it.
var _sqxPick = '|';
onPageShown(function(page) {
  if (page !== 'statquery') return;
  var pick = rsKeySafe(); if (pick === _sqxPick) return; _sqxPick = pick;
  if (getURLParam('q')) return;
  var y = [...selYears].sort();
  _sqs('sq-team', filterTeam); _sqs('sq-yearfrom', y[0] || ''); _sqs('sq-yearto', y[y.length - 1] || ''); _sqxRun();
});
// what the seasons and XI in the question leave out
function _sqxGaps() {
  if (_sqxPshp()) return '';   // stands say their own
  var f = _sqv('sq-yearfrom'), t = _sqv('sq-yearto'), team = _sqv('sq-team');
  var ys = Object.keys(seasonCover()).filter(function(y) { return (!f || y >= f) && (!t || y <= t); });
  return ys.length ? gapNote(ys, team ? [team] : []) : '';
}
function _sqv(id) { var e = document.getElementById(id); return e ? e.value : ''; }
function _sqs(id, v) { var e = document.getElementById(id); if (e) e.value = v == null ? '' : v; }
function _sqxState() { return ['sq-category', 'sq-view', 'sq-measure', 'sq-groupby', 'sq-player', 'sq-team', 'sq-opponent', 'sq-homeaway', 'sq-result', 'sq-innings', 'sq-position', 'sq-wicket', 'sq-yearfrom', 'sq-yearto', 'sq-min'].reduce(function(o, k) { o[k] = _sqv(k); return o; }, {}); }
function _sqxApply(st) { _sqs('sq-category', st['sq-category']); _sqs('sq-view', st['sq-view']); sqUpdateOptions(); Object.keys(st).forEach(function(k) { if (k !== 'sq-category' && k !== 'sq-view') _sqs(k, st[k]); }); sqToggleMinField(); }
function _sqxMeasure() { var c = _sqv('sq-category') || 'batting'; return (RQ_MEASURES[c] || []).find(function(m) { return m.key === _sqv('sq-measure'); }) || (RQ_MEASURES[c] || [])[0]; }
function _sqxLowBest(m) { return m && (m.agg === 'economy' || m.agg === 'bowlingavg'); }
function _sqxNum(v) { var s = String(v); if (s.indexOf('/') !== -1) return parseFloat(s); return parseFloat(s.replace('*', '')); }
function _sqxNice(l) { return String(l || '').replace(/^Total /, '').replace(/^6s$/, 'Sixes').replace(/^4s$/, 'Fours'); }
// a title in sentence case that keeps WAR in capitals
function _sqxLower(l) { return String(l || '').toLowerCase().replace(/\bwar\b/g, 'WAR'); }
function _sqxRun() { SQX.asked = ''; SQX.held = false; try { runStatQuery(); } catch (e) { console.warn('stat query', e); } }
function sqxSet(id, v) {
  if ((id === 'sq-category' || id === 'sq-view') && _sqv(id) === String(v)) return;     // tapping the one you're on changes nothing
  if (id === 'sq-category' || id === 'sq-measure') SQX.sort = null;                       // a new measure is ranked by itself again
  if (id === 'sq-category') SQX.keep = null;
  // a pair ("A & B") only means something in Partnerships: leaving it, start from that category's leaderboard
  if (id === 'sq-category' && v !== 'partnerships' && _sqv('sq-player').indexOf(' & ') !== -1) { _sqs('sq-player', ''); _sqs('sq-groupby', 'player'); SQX.stack = []; }
  _sqs(id, v);
  if (id === 'sq-category' && v === 'war' && _sqv('sq-groupby') === 'opponent') _sqs('sq-groupby', 'player');   // WAR is per season: no by-opponent
  if (id === 'sq-category' || id === 'sq-view') { sqUpdateOptions(); if (id === 'sq-view' && v === 'list') _sqs('sq-min', ''); }
  if (id === 'sq-measure' || id === 'sq-min') sqToggleMinField();
  _sqxRun();
}
// "Every innings" lists single innings, so a career measure (an average) and its minimum don't apply there. Keep them,
// and give them back on the way out unless a different measure was chosen in the list.
function sqxMode(m) {
  if (m === 'list') {
    if (_sqv('sq-view') !== 'list') SQX.keep = { measure: _sqv('sq-measure'), min: _sqv('sq-min') };
    _sqs('sq-view', 'list'); sqUpdateOptions(); if (SQX.keep) SQX.keep.listMeasure = _sqv('sq-measure'); _sqs('sq-min', '');
  } else {
    if (_sqv('sq-view') !== 'leaderboard') {
      var k = SQX.keep, chosen = _sqv('sq-measure');
      _sqs('sq-view', 'leaderboard'); sqUpdateOptions();
      if (k && chosen === k.listMeasure) _sqs('sq-measure', k.measure); else _sqs('sq-measure', chosen);
      if (k) _sqs('sq-min', k.min);
      sqToggleMinField(); SQX.keep = null;
    }
    _sqs('sq-groupby', m);
  }
  _sqxRun();
}
function sqxDrill(name) {
  SQX.stack.push(_sqxState());
  _sqs('sq-player', name); if (_sqv('sq-view') !== 'leaderboard') { _sqs('sq-view', 'leaderboard'); sqUpdateOptions(); } _sqs('sq-groupby', 'season');
  var m = _sqxMeasure(); if (m && m.needsMin) _sqs('sq-min', 1);
  _sqxRun(); window.scrollTo(0, 0);
}
function sqxBack() { var st = SQX.stack.pop(); if (!st) { _sqs('sq-player', ''); _sqs('sq-groupby', 'player'); _sqxRun(); return; } _sqxApply(st); _sqxRun(); }
function sqxReset() { SQX.stack = []; SQX.sort = null; SQX.keep = null; sqReset(); _sqxRun(); }
function sqxAsk(e) {
  if (e) e.preventDefault();
  var v = (document.getElementById('sqxQ') || {}).value || ''; if (!v.trim()) return;
  var q = null; try { q = askParse(v); } catch (err) {}
  if (!q || !q.meas) { openSearch(v.trim()); return; }   // a player, a club, "Callis v Driffield": the main search answers those
  SQX.stack = []; document.getElementById('askBox').value = v.trim(); askRun();
}
function sqxCopy() {
  var base = location.href.split('?')[0].split('#')[0];
  var url = SQX.asked ? base + '?page=statquery&q=' + encodeURIComponent(SQX.asked) : base + '?page=statquery&sq=' + encodeURIComponent(JSON.stringify(_sqxState()));
  var done = function() { SQX.copied = Date.now(); sqxPaint(); setTimeout(sqxPaint, 2100); };
  try { navigator.clipboard.writeText(url).then(done, function() { prompt('Copy this link', url); }); } catch (e) { prompt('Copy this link', url); }
}

function _sqxFace(n, cls) {
  if (typeof _hbFace !== 'function') return '';
  var two = String(n).split(' & ');
  return two.length === 2 ? '<span class="sqx-pair">' + _hbFace(two[0], cls) + _hbFace(two[1], cls) + '</span>' : _hbFace(n, cls);
}
// a pair in a narrow cell: "J Adams & S Cooper"
function _sqxShort(n) { var two = String(n).split(' & '); return two.length === 2 ? two.map(function(x) { var w = x.trim().split(/\s+/); return w.length > 1 ? w[0][0] + ' ' + w.slice(1).join(' ') : x; }).join(' & ') : String(n); }
function _sqxPshp() { return _sqv('sq-category') === 'partnerships'; }
function _sqxOrd(n) { n = +n; return n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'); }
// what one row of the list is: an innings, a spell, a dismissal or a stand
function _sqxEvery(cat) { return cat === 'bowling' ? 'spell' : cat === 'fielding' ? 'dismissal' : cat === 'partnerships' ? 'stand' : 'innings'; }
function _sqxSummary() {
  var bits = [], t = _sqv('sq-team'), yf = _sqv('sq-yearfrom'), yt = _sqv('sq-yearto');
  bits.push(t ? t + ' XI' : 'All XIs');
  bits.push(yf && yt ? (yf === yt ? yf : yf + '–' + yt) : yf ? yf + '–now' : yt ? 'to ' + yt : 'all seasons');
  if (_sqv('sq-opponent')) bits.push('v ' + _sqv('sq-opponent'));
  if (_sqv('sq-homeaway')) bits.push(_sqv('sq-homeaway').toLowerCase());
  if (_sqv('sq-result')) bits.push(_sqv('sq-result') === 'W' ? 'in wins' : 'in defeats');
  if (_sqv('sq-innings')) bits.push(_sqv('sq-innings') === '1' ? '1st innings' : '2nd innings');
  if (_sqv('sq-position')) bits.push(_sqv('sq-position') === 'open' ? 'openers' : 'batting at ' + _sqv('sq-position'));
  if (_sqxPshp() && _sqv('sq-wicket')) bits.push(_sqxOrd(_sqv('sq-wicket')) + ' wicket');
  return bits.join(' · ');
}

// ── the sidebar
function _sqxSide() {
  var cat = _sqv('sq-category') || 'batting', view = _sqv('sq-view') || 'leaderboard', m = _sqxMeasure();
  var seg = function(id, opts) { return '<div class="sqx-seg' + (id === 'sq-category' ? ' cat' : '') + '">' + opts.map(function(o) { return '<button type="button" data-set="' + id + '" data-v="' + o[0] + '"' + (_sqv(id) === o[0] ? ' class="on"' : '') + '>' + o[1] + '</button>'; }).join('') + '</div>'; };
  var radio = function(id, opts) { return opts.map(function(o) { var on = _sqv(id) === o[0]; return '<button type="button" class="sqx-opt' + (on ? ' on' : '') + '" data-set="' + id + '" data-v="' + _esc(o[0]) + '"><i></i>' + _esc(o[1]) + '</button>'; }).join(''); };
  var grp = function(t, body) { return '<div class="sqx-grp"><div class="sqx-gt">' + t + '</div>' + body + '</div>'; };
  var sel = function(id, label) { var src = document.getElementById(id); return '<label class="sqx-sel"><span>' + label + '</span><select data-sel="' + id + '">' + (src ? src.innerHTML : '') + '</select></label>'; };
  var measures = (RQ_MEASURES[cat] || []).filter(function(x) { return view === 'leaderboard' || !x.needsMin; }).map(function(x) { return [x.key, _sqxNice(x.label)]; });
  var xis = [['', 'All']].concat(XI_ORDER.filter(function(x) { return CRICKET_DATA.matches.some(function(g) { return g.Team === x; }); }).map(function(x) { return [x, x]; }));
  var minShown = ((document.getElementById('sq-minwrap') || {}).style && document.getElementById('sq-minwrap').style.display !== 'none') || (SQX.sort && SQX.sort.col === 'rate');
  var open = SQX.filtOpen != null ? SQX.filtOpen : window.innerWidth > 900;
  var catName = { batting: 'Batting', bowling: 'Bowling', fielding: 'Fielding', partnerships: 'Partnerships', war: 'WAR' }[cat] || 'Batting';
  var bits = _sqxSummary().split(' · '), pills = [catName, _sqxNice(m ? m.label : '')].concat(bits.map(function(x) { return x.charAt(0).toUpperCase() + x.slice(1); }));
  var h = '<details class="sqx-filt"' + (open ? ' open' : '') + '><summary aria-label="Filters: ' + _esc(pills.join(', ')) + '"><span class="sqx-pills" aria-hidden="true">' +
    pills.map(function(x) { return '<span class="sqx-pill">' + _esc(x) + '</span>'; }).join('') + '<span class="sqx-pill add">+ Filter</span></span></summary><div class="sqx-filt-in"><div class="sqx-ftop"><span>Filters</span><button type="button" class="sqx-reset" onclick="sqxReset()">Reset filters</button></div>' +
    seg('sq-category', [['batting', 'Batting'], ['bowling', 'Bowling'], ['fielding', 'Fielding'], ['partnerships', 'Partnerships'], ['war', 'WAR']]) +
    grp('MEASURE', radio('sq-measure', measures)) +
    grp('TEAM', seg('sq-team', xis)) +
    grp('SEASONS', '<div class="sqx-two">' + sel('sq-yearfrom', 'From') + sel('sq-yearto', 'To') + '</div>') +
    grp('SITUATION', seg('sq-innings', [['', 'Any'], ['1', '1st inns'], ['2', '2nd inns']]) + seg('sq-homeaway', [['', 'Home & away'], ['Home', 'Home'], ['Away', 'Away']]) + seg('sq-result', [['', 'Any result'], ['W', 'Wins'], ['L', 'Defeats']]) + (cat === 'partnerships' ? sel('sq-wicket', 'Wicket') : '')) +
    '<details class="sqx-more"' + (_sqv('sq-opponent') || _sqv('sq-position') || _sqv('sq-player') || minShown ? ' open' : '') + '><summary>More filters</summary>' +
      sel('sq-opponent', 'Opponent') + (cat === 'batting' ? sel('sq-position', 'Batting position') : '') +
      '<label class="sqx-sel"><span>' + (cat === 'partnerships' ? 'Player or pair' : 'Player') + '</span><input data-inp="sq-player" list="sq-players" placeholder="Any player" value="' + _esc(_sqv('sq-player')) + '"></label>' +
      (minShown ? '<label class="sqx-sel"><span>' + _esc(SQX.sort && SQX.sort.col === 'rate' ? 'Min ' + (SQX.unit === 'inns' ? 'innings' : SQX.unit || 'games') : (document.getElementById('sq-minlabel') || {}).textContent || 'Minimum') + '</span><input data-inp="sq-min" type="number" min="0" value="' + _esc(_sqv('sq-min')) + '"></label>' : '') + '</details>' +
    '</div></details>';
  return h;
}

// ── the hero: the question box, and a few questions to try
var SQX_TRY = ['most sixes since 2020', 'most wickets last season', 'highest partnership for the 1st wicket'];
function _sqxHero() {
  var first = firstSeason();
  return '<section class="sqx-hero"><div class="sqx-hero-l"><p class="sqx-eye">Stat Query' + (first ? ' · league games since ' + first : '') + '</p><p class="sqx-hero-t">Ask the numbers</p></div>' +
    '<div class="sqx-hero-r"><form class="sqx-ask" onsubmit="sqxAsk(event)" role="search"><label for="sqxQ" class="sr-only">Ask a question</label><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
    '<input id="sqxQ" type="search" autocomplete="off" placeholder="Try &quot;most sixes since 2020&quot;" value="' + _esc(SQX.asked) + '">' + SEARCH_X + '<button type="submit">Ask</button></form>' +
    (SQX.asked ? '' : '<div class="sqx-tries">' + SQX_TRY.map(function(q) { return '<button type="button" class="sqx-try" data-try="' + _esc(q) + '">' + _esc(q.charAt(0).toUpperCase() + q.slice(1)) + '</button>'; }).join('') + '</div>') +
    '</div></section>';
}
function sqxTry(q) { var i = document.getElementById('sqxQ'); if (i) i.value = q; sqxAsk(); }

// ── the answer, drawn to suit the question
// Which rate column a table has: per innings, per spell or per game, for measures that are counts
function _sqxRate(m, count) {
  if (!m || ['sum', 'threshold', 'dismissal', 'duck', 'count'].indexOf(m.agg) === -1 || /seasons|xis/i.test(count) || /played/i.test(m.label)) return '';
  if (m.field === 'Balls' && /innings/i.test(count)) return 'Balls per inns';
  return /innings/i.test(count) ? 'Per inns' : /spell/i.test(count) ? 'Per spell' : /stand/i.test(count) ? 'Per stand' : /game/i.test(count) ? 'Per game' : '';
}
function _sqxRateOf(r) { var c = parseFloat(r.count), v = _sqxNum(r.value); return c ? v / c : NaN; }
// Order every row (not only the top 25) by a column. A rate (runs per innings) needs a fair sample, so only rows with at
// least the minimum count (10 unless changed) take part.
function _sqxSorted(rows, m) {
  var srt = SQX.sort; if (!srt) return rows;
  var all = (window._SQ_LB_ALL && window._SQ_LB_ALL.length) ? window._SQ_LB_ALL.slice() : rows.slice();
  var val = function(r) {
    if (srt.col === 'name') return String(r.name);
    if (srt.col === 'count') return parseFloat(r.count) || 0;
    if (srt.col === 'rate') return _sqxRateOf(r);
    if (m && m.agg === 'bestbowl') { var p = String(r.value).split('/'); return (+p[0] || 0) * 1000 - (+p[1] || 0); }
    return _sqxNum(r.value);
  };
  if (srt.col === 'rate') { var min = parseInt(_sqv('sq-min'), 10) || 10; all = all.filter(function(r) { return (parseFloat(r.count) || 0) >= min && !isNaN(_sqxRateOf(r)); }); }
  all.sort(function(a, b) { var x = val(a), y = val(b); if (typeof x === 'string') return srt.dir * x.localeCompare(y); if (isNaN(x)) return 1; if (isNaN(y)) return -1; return srt.dir * (x - y); });
  return all.slice(0, 25);
}
function sqxSort(col) {
  var m = _sqxMeasure(), first = col === 'name' ? 1 : (col === 'value' && _sqxLowBest(m)) ? 1 : -1;
  SQX.sort = SQX.sort && SQX.sort.col === col ? { col: col, dir: -SQX.sort.dir } : { col: col, dir: first };
  if (col === 'rate' && !String(_sqv('sq-min')).trim()) _sqs('sq-min', 10);
  sqxPaint();
}
function _sqxTable(rows, m, count, drill, lead) {
  var rateLbl = _sqxRate(m, count), rate = !!rateLbl, srt = SQX.sort;
  var vals = rows.map(function(r) { return _sqxNum(r.value); }).filter(function(v) { return !isNaN(v) && v > 0; }), low = _sqxLowBest(m);
  var top = vals.length ? (low ? Math.min.apply(null, vals) : Math.max.apply(null, vals)) : 0;
  var bar = function(r) { var v = _sqxNum(r.value); return isNaN(v) || v <= 0 || !top ? 0 : Math.round(100 * (low ? top / v : v / top)); };
  // on a phone the count and the rate sit under the name, so they say what they are ("181 innings", "21.04 per inns")
  var cu = ' ' + String(count || '').toLowerCase(), ru = ' ' + String(rateLbl || '').toLowerCase();
  var th = function(col, label) { if (!label) return '<span></span>'; var on = srt && srt.col === col;
    return '<span><button type="button" class="sqx-sort' + (on ? ' on' : '') + '" data-sort="' + col + '"' + (on ? ' aria-sort="' + (srt.dir > 0 ? 'ascending' : 'descending') + '"' : '') + '>' + _esc(label) + (on ? '<i aria-hidden="true">' + (srt.dir > 0 ? '▲' : '▼') + '</i>' : '') + '</button></span>'; };
  return '<div class="sqx-tbl"><div class="sqx-tr sqx-th' + (rate ? ' r4' : '') + '"><span>#</span>' + th('name', drill ? (_sqxPshp() ? 'Pair' : 'Player') : 'Season') + th('value', m ? (m.label === 'Runs Together' ? 'Runs' : _sqxNice(m.label)) : '') + th('count', count) + (rate ? th('rate', rateLbl) : '') + '</div>' +
    rows.map(function(r, i) {
      var n = String(r.name), q = _sqxRateOf(r);
      var ld = lead && i === 0;
      return '<button type="button" class="sqx-tr' + (rate ? ' r4' : '') + (ld ? ' lead' : '') + (drill ? meCls(n.split(' —')[0]) : '') + '"' + (drill ? ' data-drill="' + _esc(n.split(' —')[0]) + '"' : '') + '><span class="sqx-rk">' + (i + 1) + '</span><span class="sqx-nm' + (drill && n.indexOf(' & ') !== -1 ? ' two' : '') + '">' + (drill ? _sqxFace(n, ld ? 'lg gold' : '') : '') +
        '<span class="sqx-nmt">' + (ld ? '<small class="sqx-eye">Top of the list</small>' : '') + '<span title="' + _esc(n) + '">' + _esc(drill ? _sqxShort(n) : n) + (drill ? meTag(n.split(' —')[0]) : '') + '</span><i class="sqx-bl" style="width:' + bar(r) + '%"></i></span></span><b>' + _esc(r.value) + '</b><span data-u="' + _esc(cu) + '">' + _esc(r.count) + '</span>' + (rate ? '<span data-u="' + _esc(ru) + '">' + (isNaN(q) ? '–' : q.toFixed(2)) + '</span>' : '') + '</button>';
    }).join('') + '</div>' +
    (srt && srt.col === 'rate' ? '<p class="sqx-note">Ranked by ' + _esc(_sqxLower(_sqxNice(m ? m.label : '')) + ' ' + rateLbl.toLowerCase().replace('inns', 'innings')) + ' among players with at least ' + (parseInt(_sqv('sq-min'), 10) || 10) + ' ' + _esc(SQX.unit === 'inns' ? 'innings' : SQX.unit) + '. Change the minimum under More filters.</p>' : '');
}
function _sqxSeasons(rows, m, w) {
  var pts = rows.map(function(r) { var y = (String(r.name).match(/(\d{4})\s*$/) || [])[1]; return y ? { y: +y, v: _sqxNum(r.value), t: r.value, c: r.count } : null; }).filter(Boolean);
  if (!pts.length) return '';
  var lo = Math.min.apply(null, pts.map(function(p) { return p.y; })), hi = Math.max.apply(null, pts.map(function(p) { return p.y; }));
  var by = {}; pts.forEach(function(p) { by[p.y] = p; });
  var years = []; for (var y = lo; y <= hi; y++) years.push(y);
  var low = _sqxLowBest(m), vals = pts.map(function(p) { return p.v; }).filter(function(v) { return !isNaN(v); });
  var mx = Math.max.apply(null, vals) || 1, best = low ? Math.min.apply(null, vals) : Math.max.apply(null, vals);
  var H = 230, W = Math.max(300, w), pad = 30, bw = (W - pad) / years.length, fs = W < 520 ? 10 : 12;
  var topN = pts.slice().sort(function(a, b) { return low ? a.v - b.v : b.v - a.v; }).slice(0, W < 520 ? 5 : 99).map(function(p) { return p.y; });
  var out = '<svg class="sqx-chart" viewBox="0 -24 ' + W + ' ' + (H + 56) + '" role="img" aria-label="By season">';
  [0.25, 0.5, 0.75, 1].forEach(function(f) { var yy = H - H * f; out += '<line x1="' + pad + '" x2="' + W + '" y1="' + yy + '" y2="' + yy + '" stroke="#21262d"/><text x="' + (pad - 6) + '" y="' + (yy + 4) + '" text-anchor="end" fill="#8b949e" font-size="' + (fs - 1) + '">' + (Math.round(mx * f * 10) / 10) + '</text>'; });
  out += '<line x1="' + pad + '" x2="' + W + '" y1="' + H + '" y2="' + H + '" stroke="#30363d"/>';
  years.forEach(function(y, i) {
    var x = pad + i * bw, p = by[y], g = Math.max(2, bw * 0.14);
    if (p && !isNaN(p.v)) {
      var bh = Math.max(2, H * p.v / mx), isB = p.v === best;
      out += '<g class="sqx-bar" data-year="' + y + '"><title>' + y + ': ' + _esc(p.t) + ' (' + _esc(p.c) + ')</title><rect x="' + (x + g) + '" y="' + (H - bh) + '" width="' + (bw - 2 * g) + '" height="' + bh + '" rx="4" fill="' + (isB ? '#e5484d' : '#3d444d') + '"/>' +
        (topN.indexOf(y) !== -1 ? '<text x="' + (x + bw / 2) + '" y="' + (H - bh - 6) + '" text-anchor="middle" fill="' + (isB ? '#e6edf3' : '#c9d1d9') + '" font-size="' + fs + '" font-weight="' + (isB ? 700 : 500) + '">' + _esc(p.t) + '</text>' : '') + '</g>';
    } else out += '<text x="' + (x + bw / 2) + '" y="' + (H - 6) + '" text-anchor="middle" fill="#6e7681" font-size="' + fs + '">–</text>';
    out += '<text x="' + (x + bw / 2) + '" y="' + (H + 18) + '" text-anchor="middle" fill="#a8b3bd" font-size="' + (fs - 1) + '">' + String(y).slice(2) + '</text>';
  });
  return out + '</svg>';
}
function _sqxOpps(rows, m) {
  var vals = rows.map(function(r) { return _sqxNum(r.value); }), mx = Math.max.apply(null, vals.filter(function(v) { return !isNaN(v); })) || 1, low = _sqxLowBest(m);
  return '<div class="sqx-obars">' + rows.slice(0, 15).map(function(r, i) {
    var o = String(r.name).replace(/^.*?—\s*(vs\s*)?/, ''), v = _sqxNum(r.value);
    return '<div class="sqx-ob">' + (crestHTML(o, 'crest-xs') || '<span class="mt-nocrest"></span>') + '<span class="sqx-on">' + _esc(o.replace(/ CC$/, '')) + '</span><span class="sqx-track"><i style="width:' + (isNaN(v) ? 0 : (low ? Math.max(8, 100 * (vals.filter(function(x) { return !isNaN(x); }).reduce(function(a, b) { return Math.min(a, b); }, Infinity) / v)) : 100 * v / mx)).toFixed(0) + '%"' + (i === 0 ? ' class="top"' : '') + '></i></span><b>' + _esc(r.value) + '</b><small>' + _esc(r.count) + ' ' + _esc(SQX.unit || '') + '</small></div>';
  }).join('') + '</div>';
}
function _sqxList() {
  var L = window._SQ_LIST; if (!L || !L.rows) return '';
  var cat = L.cat;
  return '<div class="sqx-list">' + L.rows.map(function(r) {
    var who = cat === 'batting' ? r.Batter : cat === 'bowling' ? r.Bowler : cat === 'partnerships' ? r.Pair : r.Fielder;
    var val = cat === 'partnerships' ? (r.Runs || 0) + (r.Unbroken ? '*' : '') : cat === 'batting' ? r.Runs + (wasNotOut(r) ? '*' : '') + (r.Balls ? '<small> (' + r.Balls + ')</small>' : '') : cat === 'bowling' ? (r.Wickets || 0) + '-' + (r.Runs || 0) + (r.Overs ? '<small> (' + r.Overs + ' ov)</small>' : '') : _esc(r.Dismissal || '');
    var res = r['W/L'] || ((CRICKET_DATA.matches.find(function(g) { return g.Date === r.Date && g.Team === r.Team && g.Opponent === r.Opponent; }) || {}).Result) || '';
    return '<button type="button" class="sqx-li" data-mc="' + _esc(r.Date + '|' + r.Team + '|' + r.Opponent) + '"><span class="sqx-ld">' + _shortDate(r.Date) + '<small style="color:' + ((typeof MT_XIC !== 'undefined' && MT_XIC[r.Team]) || '#a8b3bd') + '">' + _esc(r.Team) + ' XI</small></span>' +
      '<span class="sqx-lw">' + _sqxFace(who) + '<span><b' + (cat === 'partnerships' ? ' class="two"' : '') + ' title="' + _esc(who) + '">' + _esc(cat === 'partnerships' ? _sqxShort(who) : who) + '</b><small>' + (cat === 'partnerships' ? _sqxOrd(r.Wicket) + ' wkt · ' : '') + 'v ' + _esc(String(r.Opponent).replace(/ CC$/, '')) + '</small></span></span>' + (crestHTML(r.Opponent, 'crest-xs') || '<span class="mt-nocrest"></span>') +
      '<b class="sqx-lv">' + val + '</b>' + (res ? '<span class="mt-res mt-res-' + (res === 'W' || res === 'L' ? res : 'D') + ' sm">' + _esc(res === 'W' || res === 'L' ? res : 'D') + '</span>' : '<span></span>') + '</button>';
  }).join('') + '</div>' + (L.rows.length >= 100 ? '<p class="sqx-note">Showing the first 100.</p>' : '');
}

function sqxPaint() {
  var host = document.getElementById('sqx'); if (!host) return;
  var focus = document.activeElement && document.activeElement.id === 'sqxQ';
  var view = _sqv('sq-view') || 'leaderboard', gb = _sqv('sq-groupby') || 'player', m = _sqxMeasure(), player = _sqv('sq-player').trim();
  var mode = view === 'list' ? 'list' : gb;
  var count = ((document.querySelector('#sq-thead th:nth-child(4)') || {}).textContent || 'Innings').trim();
  SQX.unit = /innings/i.test(count) ? 'inns' : /spell/i.test(count) ? 'spells' : /stand/i.test(count) ? 'stands' : 'games';
  var rows = view === 'list' || SQX.held ? [] : _sqxSorted(window._SQ_LB || [], m);
  var title = m ? (view === 'list' ? 'Every ' + _sqxEvery(_sqv('sq-category')) + ': ' + _sqxLower(_sqxNice(m.label)) : (_sqxLowBest(m) ? 'Best ' : (m.agg === 'max' || m.agg === 'bestbowl' ? '' : 'Most ')) + _sqxLower(_sqxNice(m.label).replace(/^Highest Score$/, 'Highest score').replace(/^Best Figures \(single match\)$/, 'Best figures'))) : 'Stat Query';
  title = title.charAt(0).toUpperCase() + title.slice(1);
  var modes = [['player', 'Leaderboard'], ['season', 'By season']];
  if (_sqv('sq-category') !== 'war') modes.push(['opponent', 'By opponent']);     // WAR is worked out per season
  if (_sqv('sq-category') !== 'war') modes.push(['list', 'Every ' + _sqxEvery(_sqv('sq-category'))]);
  var head = SQX.held ? '<div class="sqx-head"><div><h1>Which one did you mean?</h1></div></div>' : '<div class="sqx-head">' +
    (player ? '<div class="sqx-who">' + (SQX.stack.length ? '<button type="button" class="sqx-back" onclick="sqxBack()" aria-label="Back">‹ Back</button>' : '') + _sqxFace(player, 'lg gold') + '<div><h2>' + _esc(player) + '</h2><p>' + _esc(m ? _sqxNice(m.label) : '') + (mode === 'season' ? ' by season' : mode === 'opponent' ? ' by opponent' : '') + ' · ' + _esc(_sqxSummary()) + '</p></div></div>'
      : '<div><h1>' + _esc(title) + '</h1><p>' + _esc(_sqxSummary()) + '</p></div>') +
    '<div class="sqx-tools"><div class="sqx-seg wide">' + modes.map(function(x) { return '<button type="button" data-mode="' + x[0] + '"' + (mode === x[0] ? ' class="on"' : '') + '>' + x[1] + '</button>'; }).join('') + '</div>' +
    '<button type="button" class="sqx-copy sqx-share" onclick="sqxCopy()" aria-label="Copy a link to this answer" title="Copy a link to this answer">' +
      (Date.now() - SQX.copied < 2000 ? 'Copied' : '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 3v12M7 8l5-5 5 5M4 14v6h16v-6"/></svg>') + '</button>' +
    '<span class="sr-only" aria-live="polite">' + (Date.now() - SQX.copied < 2000 ? 'Link copied' : '') + '</span></div></div>';
  var asked = SQX.asked ? '<div class="sqx-asked">' + (document.getElementById('askUnderstood') || {}).innerHTML + (document.getElementById('askAnswer') || {}).innerHTML + '</div>' : '';
  var body = '';
  var empty = '<p class="sqx-empty">No results for this combination. Try fewer filters or a wider range of seasons.</p>';
  if (SQX.held) body = '';                    // the Ask box is asking which one you meant: no answer yet, and no old one
  else if (window._SQ_LOADING) body = '<p class="sqx-empty">Loading scorecards\u2026</p>';
  else if (mode === 'list') body = (window._SQ_LIST && window._SQ_LIST.rows && window._SQ_LIST.rows.length) ? _sqxList() : empty;
  else if (!rows.length) body = empty;
  else if ((mode === 'season' || mode === 'opponent') && !player) {
    body = '<p class="sqx-note" style="margin-top:0">' + (mode === 'season' ? 'The best single seasons' : 'The best records against one club') + '. Tap a ' + (_sqxPshp() ? 'pair' : 'player') + ' for their own chart.</p><section class="sqx-card">' + _sqxTable(rows, m, count, true) + '</section>';
  } else if (mode === 'season') {
    var w = Math.min(900, (host.querySelector('.sqx-main') || host).clientWidth || 800) - 40;
    body = '<section class="sqx-card">' + _sqxSeasons(rows, m, w) + '</section><section class="sqx-card">' + _sqxTable(rows.map(function(r) { return { name: String(r.name).replace(/^.*?—\s*/, ''), value: r.value, count: r.count }; }), m, count, false) + '</section>';
  } else if (mode === 'opponent') body = '<section class="sqx-card">' + _sqxOpps(rows, m) + '</section>';
  else if (player && rows.length === 1) {
    var r0 = rows[0];
    body = '<section class="sqx-card sqx-solo"><b>' + _esc(r0.value) + '</b><span>' + _esc(m ? m.label.replace(/^Total /, '') : '') + '</span><small>' + _esc(r0.count) + ' ' + _esc(count.toLowerCase()) + '</small>' +
      '<div class="sqx-solo-go"><button type="button" class="sqx-copy" data-mode="season">See it by season</button><button type="button" class="sqx-copy" data-mode="opponent">By opponent</button>' + (player.indexOf(' & ') === -1 ? '<button type="button" class="sqx-copy" onclick="sdOpenProfile(' + _jsArg(player) + ')">Open profile</button>' : '') + '</div></section>';
  } else {
    var own = !SQX.sort || (SQX.sort.col === 'value' && SQX.sort.dir === (_sqxLowBest(m) ? 1 : -1));   // ranked by its own measure
    body = '<section class="sqx-card">' + _sqxTable(rows, m, count, true, own && rows.length >= 3) + '</section>' +
      '<p class="sqx-note">Tap a ' + (_sqxPshp() ? 'pair' : 'player') + ' to see their numbers by season' + (_sqv('sq-category') === 'war' ? '' : ' and by opponent') + '.</p>';
  }
  if (_sqxPshp() && !SQX.held) body += '<p class="sqx-note">' + _standsCover(true) + ' (mostly 2017 onwards).</p>';
  if (m && m.realBalls && !SQX.held) body += '<p class="sqx-note">Balls are only fully recorded from 2025 (most innings from 2021, few before 2017).</p>';
  if (!SQX.held) body += _sqxGaps();
  var scope = (yearFilterLabel() || teamFilterLabel()) ? '<p class="sqx-note">The year and XI you’ve picked also apply (' + _esc([yearFilterLabel(), teamFilterLabel()].filter(Boolean).join(' · ')) + ').</p>' : '';
  var side = host.querySelector('.sqx-side'), keepOpen = side && side.querySelector('details[open]');
  host.innerHTML = _sqxHero() + '<aside class="sqx-side" aria-label="Filters">' + _sqxSide() + '</aside><div class="sqx-main">' + head + asked + body + scope + '</div>';
  host.querySelectorAll('[data-try]').forEach(function(b) { b.onclick = function() { sqxTry(b.dataset.try); }; });
  if (keepOpen) { var d = host.querySelector('.sqx-more'); if (d) d.open = true; }
  var fd = host.querySelector('.sqx-filt'); if (fd) fd.addEventListener('toggle', function() { SQX.filtOpen = fd.open; });
  // wire up
  host.querySelectorAll('[data-set]').forEach(function(b) { b.onclick = function() { sqxSet(b.dataset.set, b.dataset.v); }; });
  host.querySelectorAll('[data-sel]').forEach(function(s) { s.value = _sqv(s.dataset.sel); s.onchange = function() { sqxSet(s.dataset.sel, s.value); }; });
  host.querySelectorAll('[data-inp]').forEach(function(s) { s.onchange = function() { sqxSet(s.dataset.inp, s.value); }; });
  host.querySelectorAll('[data-mode]').forEach(function(b) { b.onclick = function() { sqxMode(b.dataset.mode); }; });
  host.querySelectorAll('[data-drill]').forEach(function(b) { b.onclick = function() { sqxDrill(b.dataset.drill); }; });
  host.querySelectorAll('[data-sort]').forEach(function(b) { b.onclick = function() { sqxSort(b.dataset.sort); }; });
  host.querySelectorAll('[data-mc]').forEach(function(b) { b.onclick = function() { var a = b.dataset.mc.split('|'); openMatchCentre(a[0], a[1], a.slice(2).join('|')); }; });
  host.querySelectorAll('.sqx-bar').forEach(function(g) { g.style.cursor = 'pointer'; g.addEventListener('click', function() { SQX.stack.push(_sqxState()); _sqs('sq-yearfrom', g.dataset.year); _sqs('sq-yearto', g.dataset.year); _sqs('sq-groupby', 'opponent'); _sqxRun(); }); });
  if (focus) { var q = document.getElementById('sqxQ'); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }
}

(function() {
  // record what each run produced, then redraw
  var _rs = runStatQuery;
  runStatQuery = function() { SQX.runs++; var r = _rs.apply(this, arguments); try { if (document.getElementById('sqx')) sqxPaint(); } catch (e) { console.warn('sqx', e); } return r; };
  var _ar = askRun;
  askRun = function() { var v = (document.getElementById('askBox') || {}).value || '', before = SQX.runs; SQX.sort = null; var r = _ar.apply(this, arguments); SQX.asked = v.trim(); SQX.held = !!SQX.asked && SQX.runs === before; SQX.stack = []; try { sqxPaint(); } catch (e) {} return r; };
  var _ai = askInit;
  askInit = function() {
    var first = !document.getElementById('askExamples').dataset.ready;
    // 3rd XI (and any other) in the old team list
    var t = document.getElementById('sq-team');
    if (t && CRICKET_DATA) { t.querySelector('option[value=""]').textContent = 'All XIs'; XI_ORDER.forEach(function(x) { if (!t.querySelector('option[value="' + x + '"]') && CRICKET_DATA.matches.some(function(g) { return g.Team === x; })) t.insertAdjacentHTML('beforeend', '<option value="' + x + '">' + x + ' XI</option>'); }); }
    _ai.apply(this, arguments);
    if (!first) return;
    var sq = getURLParam('sq');
    if (sq && getURLParam('page') === 'statquery') { try { _sqxApply(JSON.parse(sq)); } catch (e) {} }
    var q = getURLParam('q'); if (q && getURLParam('page') === 'statquery') SQX.asked = q;
    try { runStatQuery(); } catch (e) {}
  };
})();



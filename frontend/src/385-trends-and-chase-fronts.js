// ════ Trends, Chase & Defend: the front of each view. A headline worked out from the games on show (so it changes with the
// Years and Team filters, and says so when there are too few), then the detail. The charts and full tables sit below it. ════
var TR = { all: {}, band: { chase: null, def: null }, bandAll: false, chase: null, def: null };
function _trRec(list) { var w = 0, l = 0; list.forEach(function(m) { if (m.Result === 'W') w++; else if (m.Result === 'L') l++; }); return { w: w, l: l, n: list.length, p: list.length ? Math.round(100 * w / list.length) : 0 }; }
// is a's win rate really above b's? 1 yes, -1 the other way, 0 too close to call, null not enough games
function _trEdge(a, b) {
  if (a.n < 10 || b.n < 10) return null;
  var d = 100 * a.w / a.n - 100 * b.w / b.n, p = (a.w + b.w) / (a.n + b.n), need = Math.max(3, 196 * Math.sqrt(p * (1 - p) * (1 / a.n + 1 / b.n)));   // a gap chance alone would give less than 1 time in 20
  return d >= need ? 1 : d <= -need ? -1 : 0;
}
function _trEye(what, n) { return _esc((what + ' · ' + n + ' game' + (n === 1 ? '' : 's') + ' · ' + (yearFilterLabel() || 'since ' + firstSeason()) + (teamFilterLabel() ? ' · ' + teamFilterLabel() : '')).toUpperCase()); }
function _trHero(eye, h, p, kpis) {
  return '<section class="st-hero tr-hero"><div class="st-hero-l"><div class="st-eye">' + eye + '</div><h2>' + h + '</h2><p>' + p + '</p></div>' +
    '<div class="st-hero-r"><div class="st-kpis' + (kpis.length === 3 ? ' k3' : '') + '">' + kpis.map(function(k) { return _stKpi(k[0], k[3] ? '<span class="tr-' + k[3] + '">' + k[1] + '</span>' : k[1], k[2]); }).join('') + '</div></div></section>';
}
function _trWon(r) { return 'won ' + r.w + ' of ' + r.n; }
var _TR_FEW = 'There need to be at least 10 games of each kind. Try more seasons, or all XIs.';
function _trCard(title, small, inner, cls) { return '<section class="st-card' + (cls ? ' ' + cls : '') + '"><h3>' + title + (small ? ' <small>' + small + '</small>' : '') + '</h3>' + inner + '</section>'; }

// ── two things side by side, season by season. rows: { y, a, b } (null = no games)
function _trYears(id, rows, la, lb, fmt, max) {
  var show = TR.all[id] ? rows : rows.slice(0, 8);
  var bar = function(v, c) { return '<i class="' + c + '" style="width:' + (v == null ? 0 : Math.max(1, Math.round(100 * v / max))) + '%"></i>'; };
  return '<div class="tr-key"><span><i class="a"></i>' + la + '</span><span><i class="b"></i>' + lb + '</span></div>' +
    show.map(function(r) {
      return '<div class="tr-yr"><b>' + r.y + '</b><span class="tr-yb" aria-hidden="true">' + bar(r.a, 'a') + bar(r.b, 'b') + '</span><b class="tr-n a"><span class="sr-only">' + la + ' </span>' + (r.a == null ? '–' : fmt(r.a)) + '</b><b class="tr-n b"><span class="sr-only">' + lb + ' </span>' + (r.b == null ? '–' : fmt(r.b)) + '</b></div>';
    }).join('') +
    (rows.length > 8 ? '<button type="button" class="tr-all" aria-expanded="' + !!TR.all[id] + '" onclick="trMore(\'' + id + '\')">' + (TR.all[id] ? 'Show fewer' : 'All ' + rows.length + ' seasons') + '</button>' : '');
}
function trMore(id) {
  TR.all[id] = !TR.all[id]; TR.draw[id]();
  var b = document.querySelector('#tr-' + id + ' .tr-all'); if (b) b.focus({ preventScroll: true });
}
TR.draw = {};
function _trSeasons(m, isA, isB) {
  return Array.from(new Set(m.map(function(r) { return r.Date.slice(0, 4); }))).sort().reverse().map(function(y) {
    var ym = m.filter(function(r) { return r.Date.slice(0, 4) === y; }), a = _trRec(ym.filter(isA)), b = _trRec(ym.filter(isB));
    return { y: y, a: a.n ? a.p : null, b: b.n ? b.p : null, ra: a, rb: b };
  });
}
// " It’s been true in 4 of the last 5 seasons."
function _trHeld(rows, dir) {
  var R = rows.filter(function(r) { return r.ra.n >= 3 && r.rb.n >= 3; }).slice(0, 5); if (R.length < 3) return '';
  var k = R.filter(function(r) { return dir * (r.ra.w / r.ra.n - r.rb.w / r.rb.n) > 0; }).length;
  return k * 2 > R.length ? ' It’s been true in ' + k + ' of the last ' + R.length + ' seasons.' : ' It’s only been true in ' + k + ' of the last ' + R.length + ' seasons, though.';
}
var _trPct = function(v) { return v + '%'; };
function _trMax(rows) { return Math.max.apply(null, rows.map(function(r) { return Math.max(r.a || 0, r.b || 0); }).concat([1])); }
function _trAvg(list, f) { return list.length ? Math.round(list.reduce(function(s, r) { return s + (r[f] || 0); }, 0) / list.length) : '–'; }
function _trScores(la, A, lb, B) {   // what we score and concede, two ways
  var box = function(l, L) { return '<div class="tr-box"><small>' + l + '</small><b>' + _trAvg(L, 'Runs Scored') + '</b><small>they make ' + _trAvg(L, 'Runs Conceded') + '</small></div>'; };
  return _trCard('What we score', 'average total', '<div class="tr-boxes">' + box(la, A) + box(lb, B) + '</div>');
}
function _trLinks(items) {
  return _trCard('Also in Trends', '', items.map(function(x) { return '<button type="button" class="tr-link" onclick="navViewGo(\'trends\',\'' + x[0] + '\')"><b>' + x[1] + '</b><span>' + x[2] + '<small>' + x[3] + '</small></span>' + _stIco(_ST_ARROW, 14) + '</button>'; }).join(''));
}

// ── Bat first vs second
function trTossFront(m) {
  var el = document.getElementById('tr-bf'); if (!el) return; TR.draw.bf = function() { trTossFront(m); };
  var isF = function(r) { return r['Bat/Field First'] === 'Field'; }, isB = function(r) { return r['Bat/Field First'] === 'Bat'; };
  var F = m.filter(isF), B = m.filter(isB), f = _trRec(F), b = _trRec(B), e = _trEdge(f, b), rows = _trSeasons(m, isF, isB);
  var h = e === null ? 'Not enough games to call it' : e > 0 ? 'Win the toss, field first' : e < 0 ? 'Win the toss, bat first' : 'No clear edge at the toss';
  var p = e === null ? _TR_FEW : e > 0 ? 'We win more when we field first.' + _trHeld(rows, 1) : e < 0 ? 'We win more when we bat first.' + _trHeld(rows, -1) : 'We’ve won ' + (f.p >= b.p ? 'a little more fielding first, but the gap is' : 'a little more batting first, but the gap is') + ' small enough to be chance.';
  var ha = m.filter(function(r) { return r['Home/Away'] === 'Home'; }), aw = m.filter(function(r) { return r['Home/Away'] === 'Away'; }), cl = _trClose(m);
  el.innerHTML = _trHero(_trEye('The toss', f.n + b.n), h, p, [['Fielding first', f.p + '%', _trWon(f)], ['Batting first', b.p + '%', _trWon(b)]]) +
    '<div class="tr-grid"><div>' + _trCard('Season by season', 'win percentage', _trYears('bf', rows, 'Fielding first', 'Batting first', _trPct, _trMax(rows))) + '</div><div>' + _trScores('When we bat first', B, 'When we chase', F) +
    _trLinks([['close', _trRec(cl.close).p + '%', 'Won in close games', _trRec(cl.other).p + '% when it isn’t close'], ['homeaway', _trRec(ha).p + '%', 'Won at home', _trRec(aw).p + '% away']]) + '</div></div>';
}
// ── Home vs away
function trHomeFront(m) {
  var el = document.getElementById('tr-ha'); if (!el) return; TR.draw.ha = function() { trHomeFront(m); };
  var isH = function(r) { return r['Home/Away'] === 'Home'; }, isA = function(r) { return r['Home/Away'] === 'Away'; };
  var H = m.filter(isH), A = m.filter(isA), h = _trRec(H), a = _trRec(A), e = _trEdge(h, a), rows = _trSeasons(m, isH, isA);
  el.innerHTML = _trHero(_trEye('Home and away', h.n + a.n), e === null ? 'Not enough games to call it' : e > 0 ? 'We’re better at home' : e < 0 ? 'We’re better away' : 'Home or away, it’s much the same',
      e === null ? _TR_FEW : e > 0 ? 'We win more at home than on the road.' + _trHeld(rows, 1) : e < 0 ? 'We win more on the road than at home.' + _trHeld(rows, -1) : 'There’s too little between them to call it.',
      [['At home', h.p + '%', _trWon(h)], ['Away', a.p + '%', _trWon(a)]]) +
    '<div class="tr-grid"><div>' + _trCard('Season by season', 'win percentage', _trYears('ha', rows, 'Home', 'Away', _trPct, _trMax(rows))) + '</div><div>' + _trScores('At home', H, 'Away', A) + '</div></div>';
}
// ── Net run rate
function trNrrFront(m, all) {
  var el = document.getElementById('tr-nrr'); if (!el) return; TR.draw.nrr = function() { trNrrFront(m, all); };
  var rate = function(L, r, o) { var ov = L.reduce(function(s, x) { return s + _ovDec(x[o]); }, 0); return ov ? L.reduce(function(s, x) { return s + (x[r] || 0); }, 0) / ov : null; };
  var f = rate(m, 'Runs Scored', 'Overs Batted'), a = rate(m, 'Runs Conceded', 'Overs Bowled'); if (f == null || a == null) { el.innerHTML = '<div class="st-none big">No overs recorded for these games.</div>'; return; }
  var f2 = function(v) { return v.toFixed(2); }, d = +f2(f) - +f2(a);   // from the figures shown, so the sum on the page adds up
  var rows = _trSeasons(m, function() { return true; }, function() { return true; }).map(function(r) { var L = m.filter(function(x) { return x.Date.slice(0, 4) === r.y; }); return { y: r.y, a: rate(L, 'Runs Scored', 'Overs Batted'), b: rate(L, 'Runs Conceded', 'Overs Bowled') }; });
  el.innerHTML = _trHero(_trEye('Run rate', m.length), d >= 0.1 ? 'We score faster than we concede' : d <= -0.1 ? 'They score faster than we do' : 'There’s next to nothing in it', 'Runs an over' + (all > m.length ? ' in the ' + m.length + ' of ' + all + ' games with both sides’ overs recorded' : ', across every game') + '. Net run rate is one minus the other.',
      [['We score', f2(f), 'an over'], ['We concede', f2(a), 'an over'], ['Net run rate', (d > 0 ? '+' : d < 0 ? '−' : '') + f2(Math.abs(d)), '', d >= 0.1 ? 'good' : d <= -0.1 ? 'bad' : '']]) +
    _trCard('Season by season', 'runs an over', _trYears('nrr', rows, 'We score', 'We concede', f2, _trMax(rows)));
}
// ── Close games: decided by 20 runs or fewer, or 2 wickets or fewer
function _closeMargin(r) {
  if (r.Result !== 'W' && r.Result !== 'L') return null;
  var bat = r['Bat/Field First'] === 'Bat', s = r['Runs Scored'] || 0, c = r['Runs Conceded'] || 0, runs = bat === (r.Result === 'W');
  var n = runs ? (bat ? s - c : c - s) : 10 - ((bat ? r['Wickets Taken'] : r['Wickets Lost']) || 0);
  if (n < 1) return null;   // a win with fewer runs on the card (Roos, 2006): no margin to go on
  return { margin: n, marginLabel: n + (runs ? ' run' : ' wicket') + (n !== 1 ? 's' : ''), hesslesBatFirst: bat, isClose: n <= (runs ? 20 : 2) };
}
function _trClose(m) {
  var o = { close: [], other: [] };
  m.forEach(function(r) { var c = _closeMargin(r); if (!c) return; if (c.isClose) o.close.push(Object.assign({}, r, c)); else o.other.push(r); });
  return o;
}
function trCloseFront(close, other) {
  var el = document.getElementById('tr-close'); if (!el) return;
  var c = _trRec(close), o = _trRec(other), e = _trEdge(c, o);
  var top = close.sort(function(a, b) { return a.margin - b.margin || (/run/.test(a.marginLabel) ? 0 : 1) - (/run/.test(b.marginLabel) ? 0 : 1) || (a.Date < b.Date ? 1 : -1); }).slice(0, 6);
  el.innerHTML = _trHero(_trEye('Close games', c.n), e === null ? 'Not enough games to call it' : e > 0 ? 'We hold our nerve' : e < 0 ? 'The tight ones get away from us' : 'Close or not, we win about as often',
      e === null ? _TR_FEW : 'Close means decided by 20 runs or fewer, or by 2 wickets or fewer.', [['In close games', c.p + '%', _trWon(c)], ['In the rest', o.p + '%', _trWon(o)]]) +
    (top.length ? _trCard('Closest of all', 'our total', top.map(function(m) { return _trGame(m, m['Runs Scored'], _trTop(m)); }).join(''), 'tr-list') : '');
}

// ── one game as a row: the big number, who and when, and how it ended
function _trGame(m, big, sub) {
  var won = m.Result === 'W', mg = _mcMargin(m); if (/-/.test(mg)) mg = '';   // the score and result don't add up (a revised target, or a slip in an old book)
  return '<button type="button" class="tr-game" onclick="' + _stMC(m) + '"><b class="tr-big">' + big + '</b><span class="tr-gm"><b>' + _esc(_stShort(m.Opponent)) + ', ' + _esc(m.Team) + ' XI</b><small>' + (sub ? _esc(sub) + ' · ' : '') + _shortDate(m.Date) + '</small></span>' +
    '<span class="' + (won ? 'tr-good' : m.Result === 'L' ? 'tr-bad' : '') + '">' + (won ? 'Won' : m.Result === 'L' ? 'Lost' : isTie(m) ? 'Tied' : 'Drawn') + (mg ? '<small>' + mg.replace(/wicket/, 'wkt') + '</small>' : '') + '</span></button>';
}
function _trTop(m) {   // our top scorer that day
  var t = CRICKET_DATA.batting.filter(function(b) { return b.Date === m.Date && b.Team === m.Team && b.Opponent === m.Opponent && b.Dismissal !== 'DNB' && typeof b.Runs === 'number'; }).sort(function(a, b) { return b.Runs - a.Runs; })[0];
  return t ? t.Batter + ' ' + t.Runs + (/not out/i.test(t.Dismissal || '') ? '*' : '') : '';
}

// ── Chasing and defending, by the size of the total
function _trOften(p) {
  if (p < 5) return 'hardly ever'; if (p > 95) return 'nearly every time';
  var W = [[10, 'one time in ten'], [20, 'one time in five'], [25, 'one time in four'], [33, 'one time in three'], [40, 'four times in ten'], [50, 'half the time'], [60, 'six times in ten'], [67, 'two times in three'], [70, 'seven times in ten'], [75, 'three times in four'], [80, 'eight times in ten'], [90, 'nine times in ten']];
  return W.reduce(function(a, b) { return Math.abs(b[0] - p) < Math.abs(a[0] - p) ? b : a; })[1];
}
// the total where it turns: the first band we lose more than we win (chasing), or win at least half (defending)
function _trTurn(B, def) {
  var sum = function(L) { var w = 0, n = 0; L.forEach(function(b) { w += b.won; n += b.played; }); return { w: w, n: n, p: n ? Math.round(100 * w / n) : 0 }; };
  for (var i = 1; i < B.length; i++) {
    if (B[i].played < 5 || (def ? B[i].wp < 50 : B[i].wp >= 50)) continue;
    var lo = sum(B.slice(0, i)), hi = sum(B.slice(i)), good = def ? hi : lo, bad = def ? lo : hi;
    return lo.n >= 10 && hi.n >= 10 && good.p >= 55 && bad.p <= 45 ? { at: B[i].min, lo: lo, hi: hi } : null;
  }
  return null;
}
function trRunsFront(kind, B, won, lost) {
  TR[kind] = [B, won, lost]; if (TR.band[kind] != null && !B[TR.band[kind]]) TR.band[kind] = null;
  _trRunsDraw(kind);
}
function _trRunsDraw(kind) {
  var el = document.getElementById('tr-' + kind), D = TR[kind]; if (!el || !D) return;
  var B = D[0], won = D[1], lost = D[2], def = kind === 'def', key = def ? 'Runs Scored' : 'Target', all = _trRec(won.concat(lost)), t = _trTurn(B, def);
  if (!all.n) { el.innerHTML = '<div class="st-none big">No games like that with these filters.</div>'; return; }
  var few = all.n < 10, h, p, k;
  if (t && !def) { h = 'Chasing under ' + t.at + ', we usually win'; p = 'Below that we chase it down ' + _trOften(t.lo.p) + '. From ' + t.at + ' up, it’s ' + _trOften(t.hi.p) + '.'; k = [['Chasing under ' + t.at, t.lo.p + '%', _trWon(t.lo), 'good'], ['Chasing ' + t.at + ' or more', t.hi.p + '%', _trWon(t.hi), 'bad']]; }
  else if (t) { h = 'Get to ' + t.at + ' and we usually win'; p = 'With ' + t.at + ' or more on the board we win ' + _trOften(t.hi.p) + '. With less, it’s ' + _trOften(t.lo.p) + '.'; k = [['Defending ' + t.at + ' or more', t.hi.p + '%', _trWon(t.hi), 'good'], ['Defending under ' + t.at, t.lo.p + '%', _trWon(t.lo), 'bad']]; }
  else { h = few ? 'Not enough games to call it' : def ? 'We defend our total ' + _trOften(all.p) : 'We chase it down ' + _trOften(all.p); p = few ? 'There need to be at least 10 games. Try more seasons, or all XIs.' : 'There’s no one total where it clearly turns.';
    k = [[def ? 'Defending' : 'Chasing', all.p + '%', _trWon(all)], [def ? 'We post' : 'Target', _trAvg(won.concat(lost), key), 'on average']]; }
  var sel = TR.band[kind], band = '';
  if (sel != null) {
    var b = B[sel], G = b.games.slice().sort(function(x, y) { return x.Date < y.Date ? 1 : -1; }), show = TR.bandAll ? G : G.slice(0, 5);
    band = '<div class="tr-band" tabindex="-1"><h4>' + (def ? 'Totals' : 'Targets') + ' ' + (b.max > 900 ? 'of ' + b.min + ' or more' : b.min ? 'of ' + b.min + ' to ' + b.max : 'under 100') + ' <small>won ' + b.won + ' of ' + b.played + '</small></h4>' +
      show.map(function(m) { return _trGame(m, m[key], ''); }).join('') + (G.length > 5 ? '<button type="button" class="tr-all" onclick="trBandAll(\'' + kind + '\')">' + (TR.bandAll ? 'Show fewer' : 'All ' + G.length + ' games') + '</button>' : '') + '</div>';
  }
  var bars = '<div class="tr-bars">' + B.map(function(b, i) {
    var lab = b.max > 900 ? b.min + '+' : b.min ? b.min + '+' : '&lt;100';
    return '<button type="button" class="tr-bar ' + (b.wp >= 50 ? 'good' : 'bad') + '" aria-pressed="' + (sel === i) + '" aria-label="' + (b.max > 900 ? b.min + ' or more' : b.min + ' to ' + b.max) + ': won ' + b.wp + '% of ' + b.played + ' games" onclick="trBand(\'' + kind + '\',' + i + ')"><b>' + b.wp + '%</b><i style="height:' + Math.max(3, Math.round(b.wp * 1.3)) + 'px"></i><span>' + lab + '<small>' + b.played + '</small></span></button>';
  }).join('') + '</div><p class="tr-note">The small number is games played. Tap a bar for those games.</p>';
  var L1 = def ? won.filter(function(m) { return m['Runs Scored'] >= m['Runs Conceded']; }).sort(function(a, b) { return (a[key] || 0) - (b[key] || 0); }) : won.slice().sort(function(a, b) { return (b[key] || 0) - (a[key] || 0); });
  var L2 = def ? lost.slice().sort(function(a, b) { return (b[key] || 0) - (a[key] || 0); }) : lost.slice().sort(function(a, b) { return (a['Runs Conceded'] - a['Runs Scored']) - (b['Runs Conceded'] - b['Runs Scored']); });
  var list = function(t2, L) { return L.length ? _trCard(t2, def ? 'our total' : 'target', L.slice(0, 5).map(function(m) { return _trGame(m, m[key], _trTop(m)); }).join(''), 'tr-list') : ''; };
  el.innerHTML = _trHero(_trEye(def ? 'Defending' : 'Chasing', all.n), h, p, k) + _trCard(def ? 'How often we defend it' : 'How often we chase it', def ? 'by our total' : 'by target', bars + band) +
    '<div class="tr-grid even"><div>' + list(def ? 'Lowest totals defended' : 'Biggest chases', L1) + '</div><div>' + list(def ? 'Not quite enough' : 'The ones that got away', L2) + '</div></div>';
}
function trBand(kind, i) {
  TR.band[kind] = TR.band[kind] === i ? null : i; TR.bandAll = false; _trRunsDraw(kind);
  var b = document.querySelectorAll('#tr-' + kind + ' .tr-bar')[i]; if (b) b.focus({ preventScroll: true });
}
function trBandAll(kind) { TR.bandAll = !TR.bandAll; _trRunsDraw(kind); var b = document.querySelector('#tr-' + kind + ' .tr-band .tr-all'); if (b) b.focus({ preventScroll: true }); }

// ════ Weather: pick Saturday's forecast, see how we've done on days like it ════
var WX_DAY = { t: [[null, 14, 'Cold', 'under 14°'], [14, 20, 'Mild', '14 to 20°'], [20, null, 'Warm', '20° and up']], r: [[null, 0.1, 'Dry', 'none all day'], [0.1, null, 'Wet', 'any rain']], w: [[null, 20, 'Calm', 'under 20'], [20, 30, 'Breezy', '20 to 30'], [30, null, 'Windy', '30 km/h up']] };
WX.day = null; WX.more = false;
function _wxDayI(k, v) { var c = WX_DAY[k]; for (var i = 0; i < c.length; i++) if ((c[i][0] == null || v >= c[i][0]) && (c[i][1] == null || v < c[i][1])) return i; return 0; }
function _wxDays(G) { var o = {}; G.forEach(function(x) { var k = [_wxDayI('t', x.w.t), _wxDayI('r', x.w.r), _wxDayI('w', x.w.w)].join(''); (o[k] = o[k] || []).push(x.m); }); return o; }
function wxFront(G) {
  var days = _wxDays(G), avg = _trRec(G.map(function(x) { return x.m; }));
  if (!WX.day) { var top = Object.keys(days).sort(function(a, b) { return days[b].length - days[a].length; })[0]; WX.day = { t: +top[0], r: +top[1], w: +top[2] }; }   // starts on the weather we play in most
  var D = WX.day, me = '' + D.t + D.r + D.w, L = days[me] || [], r = _trRec(L), few = r.n < 15, up = r.p >= avg.p + 5, down = r.p <= avg.p - 5;
  var row = function(k, name) { return '<div class="wx-pick" role="group" aria-label="' + name + '"><span>' + name + '</span><div>' + WX_DAY[k].map(function(c, i) { return '<button type="button" data-day="' + k + '" data-i="' + i + '" aria-pressed="' + (D[k] === i) + '">' + c[2] + '<small>' + c[3] + '</small></button>'; }).join('') + '</div></div>'; };
  var B = L.filter(function(m) { return m['Bat/Field First'] === 'Bat'; }), F = L.filter(function(m) { return m['Bat/Field First'] === 'Field'; }), b = _trRec(B), f = _trRec(F);
  var enough = b.n >= 20 && f.n >= 20, e = enough ? _trEdge(b, f) : 0, call = e > 0 ? 'bat' : e < 0 ? 'field' : '';
  var first = L.map(function(m) { return m['Bat/Field First'] === 'Bat' ? m['Runs Scored'] : m['Runs Conceded']; }).filter(_fxNum), par = first.length >= 5 ? Math.round(first.reduce(function(s, v) { return s + v; }, 0) / first.length) : '–';
  WX.say = r.n ? (few ? 'Too few games to say' : up ? 'Our kind of day' : down ? 'We’ve struggled in this' : 'About our usual') : 'We’ve never played in this';
  var rec = 'Won ' + r.w + ', lost ' + r.l + ' of ' + r.n + ' game' + (r.n === 1 ? '' : 's');
  var box = function(l, v, s, on) { return '<div class="tr-box' + (on ? ' on' : '') + '"><small>' + l + '</small><b>' + v + '</b><small>' + s + '</small></div>'; };
  return '<section class="st-hero tr-hero wx-day"><div class="st-hero-l"><h2>What’s Saturday looking like?</h2>' + row('t', 'Temp') + row('r', 'Rain') + row('w', 'Wind') + '</div>' +
      '<div class="wx-ans"><div class="wx-ans-t"><div><b>' + WX.say + '</b><span>' + rec + '</span></div>' + (r.n ? '<b class="wx-ans-p">' + r.p + '<small>%</small></b>' : '') + '</div>' +
      '<div class="wx-meter" aria-hidden="true"><i class="' + (few ? '' : up ? 'good' : down ? 'bad' : 'mid') + '" style="width:' + r.p + '%"></i><s style="left:' + avg.p + '%"></s></div><p>Won in this weather. The marker is our ' + avg.p + '% average.</p></div></section>' +
    _trCard('If we win the toss', '', '<p class="wx-toss">' + (call === 'bat' ? 'Bat first' : call === 'field' ? 'Field first' : enough ? 'No clear edge either way' : 'Not enough games to call it') + '</p><div class="tr-boxes k3">' +
      box('Batting first', b.n ? b.p + '%' : '–', _trWon(b), call === 'bat') + box('Fielding first', f.n ? f.p + '%' : '–', _trWon(f), call === 'field') + box('Par score', par, 'average') + '</div>');
}
function _wxDayName(k) { return WX_DAY.t[+k[0]][2] + ', ' + WX_DAY.r[+k[1]][2].toLowerCase() + ', ' + WX_DAY.w[+k[2]][2].toLowerCase(); }
function wxRest(G) {
  var days = _wxDays(G), avg = _trRec(G.map(function(x) { return x.m; })), me = '' + WX.day.t + WX.day.r + WX.day.w;
  var list = Object.keys(days).filter(function(k) { return days[k].length >= 20; }).map(function(k) { return { k: k, r: _trRec(days[k]) }; }).sort(function(a, b) { return b.r.p - a.r.p || b.r.n - a.r.n; });
  var max = Math.max.apply(null, list.map(function(x) { return x.r.p; }).concat([avg.p])) * 1.15;
  var kinds = list.length > 2 ? _trCard('Every kind of day', 'win percentage, games', list.map(function(x) {
    return '<button type="button" class="wx-kind' + (x.k === me ? ' on' : '') + '" data-kind="' + x.k + '"><span>' + _wxDayName(x.k) + '</span><span class="wx-kb" aria-hidden="true"><i style="width:' + Math.round(100 * x.r.p / max) + '%"></i><s style="left:' + (100 * avg.p / max).toFixed(1) + '%"></s></span><b>' + x.r.p + '%</b><small>' + x.r.n + '<span class="sr-only"> games</span></small></button>';
  }).join('') + '<p class="tr-note">Kinds of day we’ve played in at least 20 times. The line is our ' + avg.p + '% average.</p>') : '';
  // the wind: the biggest gap in the weather, from few games
  var W = WX_BUCKETS.w.cuts.map(function(c, i) { return _trRec(G.filter(function(x) { return _wxBucket('w', x.w.w) === i; }).map(function(x) { return x.m; })); }), g = W[3], bad = g.n >= 15 && g.p <= avg.p - 8;
  var lab = ['Under 15', '15 to 24', '25 to 34', '35 and up'];
  var wind = _trCard(bad ? 'We win less in a gale' : 'What the wind does', 'top wind, km/h', '<p class="wx-lead-p">' + (bad ? 'When the wind gets to 35 km/h we’ve won just ' + g.w + ' of ' + g.n + '. Our average is ' + avg.p + '%. That’s ' + g.n + ' games, so some of it could be chance.' : 'How often we win as it picks up.') + '</p>' +
    '<div class="tr-bars wind"><s style="bottom:' + (45 + avg.p * 1.4).toFixed(0) + 'px"></s>' + W.map(function(r, i) { return '<div class="tr-bar ' + (i === 3 && bad ? 'bad' : r.n < 10 ? 'few' : 'mid') + '"><b>' + (r.n ? r.p + '%' : '–') + '</b><i style="height:' + Math.max(3, Math.round(r.p * 1.4)) + 'px"></i><span>' + lab[i] + '<small>' + r.n + '</small></span></div>'; }).join('') + '</div><p class="tr-note">Win percentage. The dashed line is our average, and the small number is games played.</p>');
  return '<button type="button" class="tr-all wx-players">How each player goes in this weather</button><div class="tr-grid even"><div>' + kinds + '</div><div>' + wind + '</div></div>';
}
function wxPlayersInThis() {
  ['t', 'r', 'w'].forEach(function(k) { var c = WX_DAY[k][WX.day[k]]; WX.cond[k] = [c[0], c[1]]; });
  WX.tab = 'build'; WX.more = true; renderWeather();
  var m = document.getElementById('wx-more'); if (m) { m.scrollIntoView({ behavior: 'smooth', block: 'start' }); m.querySelector('summary').focus({ preventScroll: true }); }
}

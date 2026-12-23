// ════ Form: built on the Match Centre player ratings (out of 10, from each scorecard) ════
var _RATINGS = null, _formWin = 5;
function allRatings() {
  if (_RATINGS && _RATINGS.src === CRICKET_DATA.matches && _RATINGS.det === (typeof DETAIL_READY === 'undefined' || DETAIL_READY)) return _RATINGS.rows;
  var D = CRICKET_DATA, key = function(r) { return r.Date + '|' + r.Team; }, ix = {};
  ['batting', 'bowling', 'fielding', 'keeping'].forEach(function(k) { (D[k] || []).forEach(function(r) { var g = ix[key(r)] || (ix[key(r)] = { batting: [], bowling: [], fielding: [], keeping: [] }); g[k].push(r); }); });
  var rows = [];
  D.matches.forEach(function(m) {
    var g = ix[key(m)]; if (!g) return;
    var pos = function(a, b) { return (a.Pos || 99) - (b.Pos || 99); };
    var d = { bat: g.batting.slice().sort(pos), bowl: g.bowling, fld: g.fielding, keep: g.keeping, oBat: [], oBowl: [], pts: [], motm: '' };
    _mcPerformers(m, d).forEach(function(p) {
      if (p.side !== 'us' || NOT_PLAYERS.has(p.name)) return;
      if (!p.balls && !p.runs && !p.o && !p.ct && !p.st && !p.ro) return; // didn't bat, bowl or take a catch: no rating
      rows.push({ name: p.name, r: _mcRating(p.score), line: p.line, m: m });
    });
  });
  _RATINGS = { src: D.matches, det: (typeof DETAIL_READY === 'undefined' || DETAIL_READY), rows: rows };
  return rows;
}
function _ratingPill(x, small) {
  return '<button type="button" class="fm-pill' + (small ? ' sm' : '') + ' ' + (x.r >= 8 ? 'a' : x.r >= 7 ? 'b' : x.r >= 6 ? 'c' : 'd') + '" title="' + _esc(x.m.Opponent + ', ' + _shortDate(x.m.Date) + ' · ' + x.line.replace(/&middot;/g, '·')) + '"' +
    ' onclick="openMatchCentre(' + _esc(JSON.stringify(x.m.Date)) + ',' + _esc(JSON.stringify(x.m.Team)) + ',' + _esc(JSON.stringify(x.m.Opponent)) + ')">' + x.r.toFixed(1) + '</button>';
}
function _avgChip(v) { return '<span class="mc2-chip mc2-c' + (v >= 8 ? 'a' : v >= 7 ? 'b' : v >= 6 ? 'c' : 'd') + '">' + v.toFixed(2) + '</span>'; }
function setFormWindow(n) { _formWin = n; renderForm(); }
function renderForm() {
  var host = document.getElementById('form-root'); if (!host) return;
  var keep = {}; getFiltered(CRICKET_DATA.matches).forEach(function(m) { keep[m.Date + '|' + m.Team + '|' + m.Opponent] = 1; });
  var R = allRatings().filter(function(x) { return keep[x.m.Date + '|' + x.m.Team + '|' + x.m.Opponent]; });
  if (!R.length) { host.innerHTML = '<p class="ov-empty">No rated games for these filters.</p>'; return; }
  var year = R.reduce(function(y, x) { return x.m.Date.slice(0, 4) > y ? x.m.Date.slice(0, 4) : y; }, '');
  var by = {}; R.forEach(function(x) { (by[x.name] = by[x.name] || []).push(x); });
  Object.keys(by).forEach(function(n) { by[n].sort(function(a, b) { return a.m.Date < b.m.Date ? -1 : a.m.Date > b.m.Date ? 1 : 0; }); });
  var avg = function(l) { return l.reduce(function(a, x) { return a + x.r; }, 0) / l.length; };
  var inYear = function(x) { return x.m.Date.slice(0, 4) === year; };

  // Player of the Month: best average in each month of the latest season (2+ games)
  var months = {}; R.filter(inYear).forEach(function(x) { var k = x.m.Date.slice(0, 7); (months[k] = months[k] || {}); (months[k][x.name] = months[k][x.name] || []).push(x); });
  var potm = Object.keys(months).sort().reverse().map(function(k) {
    var list = Object.keys(months[k]).map(function(n) { return { name: n, g: months[k][n], a: avg(months[k][n]) }; }).filter(function(p) { return p.g.length >= 2; })
      .sort(function(a, b) { return b.a - a.a || b.g.length - a.g.length; });
    return { k: k, top: list.slice(0, 3) };
  }).filter(function(x) { return x.top.length; });
  var mName = function(k) { return new Date(k + '-01T12:00:00').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }); };
  // a month is only awarded once it's over (plus the pipeline's 3 days' grace for late scorecards): until then it's a race
  var _monthOver = function(k) { var y = +k.slice(0, 4), mo = +k.slice(5, 7); return Date.now() >= new Date(y, mo, 1).getTime() + 3 * 86400000; };
  var bestLine = function(p) { var b = p.g.slice().sort(function(a, c) { return c.r - a.r; })[0]; return p.g.length + ' games · best ' + b.r.toFixed(1) + ' v ' + _esc(b.m.Opponent); };
  var potmHTML = potm.length ? '<section class="fm-potm"><div class="fm-potm-main"><div class="mc2-kick gold">' + (_monthOver(potm[0].k) ? '&#9733; Player of the Month · ' + mName(potm[0].k) : 'Leading the way · ' + mName(potm[0].k) + ' so far') + '</div>' +
      '<div class="fm-star">' + _mcAv(potm[0].top[0].name) + '<span class="mc2-sn">' + sdLink(potm[0].top[0].name) + '<small>' + bestLine(potm[0].top[0]) + '</small></span>' + _avgChip(potm[0].top[0].a) + '</div>' +
      (potm[0].top.length > 1 ? '<ol class="fm-runners" start="2">' + potm[0].top.slice(1).map(function(p) { return '<li><span>' + sdLink(p.name) + ' <small>' + p.g.length + ' games</small></span>' + _avgChip(p.a) + '</li>'; }).join('') + '</ol>' : '') + '</div>' +
      (potm.length > 1 ? '<div class="fm-months"><div class="mc2-grp">Earlier in ' + year + '</div><ul>' + potm.slice(1).map(function(x) { return '<li><span class="mc2-mut">' + mName(x.k).split(' ')[0] + '</span><span class="fm-mn">' + sdLink(x.top[0].name) + '</span>' + _avgChip(x.top[0].a) + '</li>'; }).join('') + '</ul></div>' : '') +
    '</section>' : '';

  // Form table: players who played in the latest season, last N rated games
  var N = _formWin;
  var form = Object.keys(by).filter(function(n) { return by[n].some(inYear); }).map(function(n) {
    var all = by[n], last = all.slice(-N), season = all.filter(inYear);
    return { name: n, last: last, a: avg(last), s: avg(season), sg: season.length, c: avg(all), n: all.length };
  }).filter(function(p) { return p.last.length >= Math.min(3, N); }).sort(function(a, b) { return b.a - a.a; });
  if (N === 999) form.sort(function(a, b) { return b.s - a.s; });
  var trend = function(p) { var d = (N === 999 ? p.s : p.a) - p.c; if (Math.abs(d) < 0.15) return '<span class="fm-tr mc2-mut" title="About their usual level">&rarr;</span>'; return '<span class="fm-tr ' + (d > 0 ? 'up' : 'down') + '" title="' + (d > 0 ? 'Above' : 'Below') + ' their career average of ' + p.c.toFixed(2) + '">' + (d > 0 ? '&uarr;' : '&darr;') + ' ' + Math.abs(d).toFixed(1) + '</span>'; };
  var formHTML = '<section class="table-card fm-card"><div class="table-header fm-th"><span class="table-title">Form table</span>' +
    '<span class="fm-seg" role="group" aria-label="How many games">' + [[5, 'Last 5'], [10, 'Last 10'], [999, 'Season']].map(function(o) { return '<button type="button" class="' + (o[0] === N ? 'on' : '') + '" aria-pressed="' + (o[0] === N) + '" onclick="setFormWindow(' + o[0] + ')">' + o[1] + '</button>'; }).join('') + '</span></div>' +
    '<p class="fm-note">Average match rating over each player’s last ' + (N === 999 ? 'games of the season' : N + ' games') + ', for everyone who played in ' + year + '. Tap a rating to open that game.</p>' +
    '<div class="table-wrap"><table class="fm-t"><thead><tr><th>#</th><th>Player</th><th class="fm-hide">Ratings, oldest to newest</th><th>Avg</th><th title="Compared with their career average">Trend</th><th class="fm-hide">' + year + '</th></tr></thead><tbody>' +
    form.map(function(p, i) {
      var list = N === 999 ? p.last.filter(inYear) : p.last, a = N === 999 ? p.s : p.a;
      return '<tr' + (i >= 15 ? ' class="fm-more"' : '') + '><td class="mc2-mut">' + (i + 1) + '</td><td><b>' + sdLink(p.name) + '</b><div class="fm-pills fm-show">' + list.slice(-5).map(function(x) { return _ratingPill(x, true); }).join('') + '</div></td>' +
        '<td class="fm-hide"><div class="fm-pills">' + list.map(function(x) { return _ratingPill(x); }).join('') + '</div></td><td>' + _avgChip(a) + '</td><td>' + trend(p) + '</td><td class="fm-hide mc2-mut">' + p.s.toFixed(2) + ' <small>(' + p.sg + ')</small></td></tr>';
    }).join('') + '</tbody></table></div>' + (form.length > 15 ? '<button type="button" class="fm-all" onclick="this.closest(\'.fm-card\').classList.add(\'open\')">Show all ' + form.length + ' players</button>' : '') + '</section>';

  // Season leaderboard (8+ games) and best single games
  var lead = Object.keys(by).map(function(n) { var s = by[n].filter(inYear); return { name: n, g: s, a: s.length ? avg(s) : 0 }; }).filter(function(p) { return p.g.length >= 8; }).sort(function(a, b) { return b.a - a.a; }).slice(0, 10);
  var best = R.filter(inYear).slice().sort(function(a, b) { return b.r - a.r; }).slice(0, 10);
  var side = '<div class="fm-side">' +
    (lead.length ? '<section class="table-card fm-card"><div class="table-header"><span class="table-title">' + year + ' ratings leaderboard</span></div><p class="fm-note">Season average, 8 games or more.</p><ol class="fm-list">' +
      lead.map(function(p) { return '<li><span class="fm-ln">' + sdLink(p.name) + ' <small>' + p.g.length + ' games</small></span>' + _avgChip(p.a) + '</li>'; }).join('') + '</ol></section>' : '') +
    (best.length ? '<section class="table-card fm-card"><div class="table-header"><span class="table-title">Best single games of ' + year + '</span></div><ol class="fm-list">' +
      best.map(function(x) { return '<li><span class="fm-ln">' + sdLink(x.name) + ' <small>' + x.line + ' v ' + _esc(x.m.Opponent) + '</small></span>' + _ratingPill(x) + '</li>'; }).join('') + '</ol></section>' : '') + '</div>';

  // Team form: last 10 results, each opening its Match Centre
  var team = getFiltered(CRICKET_DATA.matches).slice().sort(function(a, b) { return a.Date < b.Date ? 1 : -1; }).slice(0, 10).reverse();
  var teamHTML = '<div class="fm-team"><span class="mc2-mut">Last ' + team.length + ' results</span>' + team.map(function(m) {
    var r = m.Result === 'W' ? 'W' : m.Result === 'L' ? 'L' : 'D';
    return '<button type="button" class="form-dot ' + (r === 'D' ? '' : r) + '" title="' + _esc(m.Team + ' XI v ' + m.Opponent + ', ' + _shortDate(m.Date)) + '" onclick="openMatchCentre(' + _esc(JSON.stringify(m.Date)) + ',' + _esc(JSON.stringify(m.Team)) + ',' + _esc(JSON.stringify(m.Opponent)) + ')">' + r + '</button>';
  }).join('') + '</div>';

  host.innerHTML = teamHTML + potmHTML + '<div class="fm-grid"><div>' + formHTML + '</div>' + side + '</div>' +
    '<p class="fm-foot">Ratings come from the scorecard: runs and strike rate, wickets and economy, and catches, stumpings and run-outs, scored out of 10 for each game. They’re the same ratings shown in each Match Centre, and they decide every Man of the Match and Player of the Month.</p>';
}


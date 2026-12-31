// ════ What to work on: your last five seasons against the rest of the club, for whoever you've picked as "This is me".
// A gap is only shown when there's enough cricket behind it and it's bigger than luck would usually give (z of 1.5 or more, and
// a real difference in size); under 2 it says it could be partly luck. The figures are public scorecards: it's shown only to
// "you" so nobody's weak points are put on show, not because it's secret. ════
var WO_Z = 1.5, WO_MIN = 20;
function _woFrom() { return String(+_latestMatchDate().slice(0, 4) - 4); }
function _woOuts(rows) { return rows.filter(function(r) { return !wasNotOut(r); }).length; }
function _woRuns(rows) { return rows.reduce(function(s, r) { return s + (+r.Runs || 0); }, 0); }
function _woAvg(rows) { return _woRuns(rows) / Math.max(1, _woOuts(rows)); }
function _woPer(v) { return v.toFixed(1); }
// a share of times out (or innings) against the club's: how many more than you'd expect, in standard deviations
function _woShare(n, of, rate) { var e = of * rate; return (n - e) / Math.sqrt(Math.max(0.01, e * (1 - rate))); }
function woFor(p) {
  var from = _woFrom(), bad = [], good = [];
  var bat = CRICKET_DATA.batting.filter(function(r) { return r.Date.slice(0, 4) >= from && r.Dismissal !== 'DNB' && _pf2N(r.Runs) && !NOT_PLAYERS.has(r.Batter); });
  var bowl = CRICKET_DATA.bowling.filter(function(r) { return r.Date.slice(0, 4) >= from && _pf2N(r.Wickets) && oversToBalls(r.Overs || 0) > 0 && !NOT_PLAYERS.has(r.Bowler); });
  var B = bat.filter(function(r) { return r.Batter === p; }), W = bowl.filter(function(r) { return r.Bowler === p; }), outs = _woOuts(B);
  if (B.length >= WO_MIN && outs >= 15) {
    // set against the same part of the order: the top seven, or numbers 8 to 11
    var up = B.filter(function(r) { return r.Pos <= 7; }).length * 2 >= B.length, peers = bat.filter(function(r) { return r.Pos && (r.Pos <= 7) === up; }), them = up ? 'Our top seven' : 'Our numbers 8 to 11', po = _woOuts(peers);
    var split = function(k, a, b, na, nb, tryA, tryB) {
      var A = B.filter(function(r) { return r[k] === a; }), Z = B.filter(function(r) { return r[k] === b; }), oa = _woOuts(A), oz = _woOuts(Z); if (oa < 10 || oz < 10) return;
      var x = _woAvg(A), y = _woAvg(Z), z = Math.abs(x - y) / Math.sqrt(x * x / oa + y * y / oz || 1), lowA = x < y, lo = Math.min(x, y), hi = Math.max(x, y), pr = _woAvg(peers.filter(function(r) { return r[k] === (lowA ? a : b); }));
      if (z < WO_Z || lo > hi * 0.7 || lo >= pr) return;   // it's only something to work on if it's below the others too
      var n = lowA ? na : nb, m = lowA ? nb : na;
      bad.push({ z: z, title: _cfCap(n), line: 'You average ' + _woPer(lo) + ' ' + n + ' and ' + _woPer(hi) + ' ' + m + '.', short: 'average ' + _woPer(lo), tip: lowA ? tryA : tryB,
        art: _woBars([['You, ' + n, _woPer(lo), lo, 'b'], ['You, ' + m, _woPer(hi), hi, 'g'], [them + ', ' + n, _woPer(pr), pr, 't']]) });
    };
    split('Innings', 1, 2, 'batting first', 'chasing', 'Bat without a target. Pick a time to still be in, such as 20 minutes, and make that the only goal.', 'Give yourself a target every time you bat: so many to win off so many overs.');
    split('Home/Away', 'Home', 'Away', 'at home', 'away', 'Bat on a pitch as close to ours as you can find, and start slowly.', 'Change nets, bowlers or surface each week, so new conditions feel normal.');
    var well = _woAvg(B) >= _woAvg(peers) * 1.2, how = function(name, test, title, tip, goodText) {
      var n = B.filter(test).length, c = peers.filter(test).length / po, z = _woShare(n, outs, c), rate = n / outs, exp = c * outs;
      var item = { z: Math.abs(z), title: title, short: n + ' of ' + outs + ' dismissals', tip: tip, art: outs <= 120 ? _woDots(n, outs, title) : '',
        line: n + ' of your ' + outs + ' dismissals were ' + name + '. ' + them + ' would have about ' + Math.max(1, Math.round(exp)) + '.' };
      if (z >= WO_Z && rate >= c * 1.25 && n >= 4 && !(name === 'catches' && well)) bad.push(item);   // good batters are mostly out caught
      else if (goodText && z <= -WO_Z && rate <= c * 0.7 && exp >= 4) good.push({ z: -z, v: n, t: goodText, s: 'in ' + outs + '; ' + them.toLowerCase() + ' would have about ' + Math.round(exp) });
    };
    var was = function(rx) { return function(r) { return rx.test(r.Dismissal || ''); }; };
    how('bowled', was(/^bowled$/i), 'Getting bowled', 'Drill the forward defence with a stump behind you. Anything that hits it is out, so start again from nought.');
    how('lbw', was(/^lbw$/i), 'LBW', 'Bat with your front leg outside the line, and play straight balls back past the bowler.', 'times lbw');
    how('catches', was(/^(caught|ct & b)$/i), 'Getting caught', 'Play a session where anything in the air is out, then bring the big shots back one at a time.');
    how('run outs', was(/^run out$/i), 'Run outs', 'Bat in pairs and call every ball: yes, no or wait.', 'times run out');
    how('stumpings', was(/^stumped$/i), 'Getting stumped', 'Face spin with a line on the crease, and check your back foot after every shot.');
    how('for under 10', function(r) { return !wasNotOut(r) && r.Runs < 10; }, 'Getting started', 'Treat the first 15 balls of every net as a new innings. If you’re out, get out and swap.', 'times out for under 10');
    var st20 = B.filter(function(r) { return r.Runs >= 20; }), p20 = peers.filter(function(r) { return r.Runs >= 20; }), f = function(L) { return L.filter(function(r) { return r.Runs >= 50; }).length; }, pc = f(p20) / Math.max(1, p20.length);
    if (st20.length >= 10) {
      var z5 = _woShare(f(st20), st20.length, pc);
      if (z5 <= -WO_Z) bad.push({ z: -z5, title: 'Going on to fifty', short: f(st20) + ' from ' + st20.length + ' starts', tip: 'Bat for twice as long as you normally would, and play the second half tired.', art: _woDots(f(st20), st20.length, 'Fifties from starts', true),
        line: 'You’ve reached 20 runs in ' + st20.length + ' innings and gone on to fifty in ' + (f(st20) || 'none') + '. ' + them + ' would have about ' + Math.max(1, Math.round(pc * st20.length)) + '.' });
      else if (z5 >= WO_Z) good.push({ z: z5, v: f(st20), t: 'fifties from ' + st20.length + ' starts', s: them.toLowerCase() + ' would have about ' + Math.round(pc * st20.length) });
    }
    var sr = function(L) { var m = L.filter(function(r) { return _pf2N(r.Balls) && r.Balls > 0 && !r.BallsEstimated; }), b = m.reduce(function(s, r) { return s + r.Balls; }, 0); return { b: b, v: b ? 100 * _woRuns(m) / b : 0 }; }, s1 = sr(B), s2 = sr(peers);
    if (s1.b >= 300 && s1.v >= s2.v * 1.15) good.push({ z: 2 * s1.v / s2.v, v: Math.round(s1.v), t: 'runs per 100 balls', s: them.toLowerCase() + ' score ' + Math.round(s2.v) });
    var av = _woAvg(B), pa = _woAvg(peers), za = (av - pa) / (av / Math.sqrt(outs) || 1); if (za >= WO_Z && av >= pa * 1.2) good.push({ z: za, v: _woPer(av), t: 'batting average', s: them.toLowerCase() + ' average ' + _woPer(pa) });
  }
  var balls = function(L) { return L.reduce(function(s, r) { return s + oversToBalls(r.Overs || 0); }, 0); }, tot = function(L, k) { return L.reduce(function(s, r) { return s + (+r[k] || 0); }, 0); };
  var b1 = balls(W), bc = balls(bowl);
  if (W.length >= WO_MIN && b1 >= 600) {
    var ten = function(n, b) { return 60 * n / b; }, ov = Math.floor(b1 / 6);
    [['No Balls', 'No-balls', 'no-balls', 'Mark a front line and have someone call it, every ball of every spell.'], ['Wides', 'Wides', 'wides', 'Put two cones either side of off stump and count how many of 30 balls go between them.']].forEach(function(x) {
      var n = tot(W, x[0]), exp = b1 * tot(bowl, x[0]) / bc, z = (n - exp) / Math.sqrt(Math.max(1, exp));
      if (z >= WO_Z && n >= exp * 1.25) bad.push({ z: z, title: x[1], short: n + ' in ' + ov + ' overs', tip: x[3], art: _woSeasons(W, x[0], x[1]), line: n + ' in ' + ov + ' overs. A typical Hessle bowler would have ' + Math.round(exp) + '.' });
      else if (z <= -WO_Z && n <= exp * 0.8) good.push({ z: -z, v: _woPer(ten(n, b1)), t: x[2] + ' every ten overs', s: 'our bowlers average ' + _woPer(ten(exp, b1)) });
    });
    var F = W.filter(function(r) { return r.Innings === 1; }), D = W.filter(function(r) { return r.Innings === 2; }), wf = tot(F, 'Wickets'), wd = tot(D, 'Wickets');
    if (wf >= 10 && wd >= 10) {
      var sf = balls(F) / wf, sd = balls(D) / wd, zz = Math.abs(Math.log(sf / sd)) / Math.sqrt(1 / wf + 1 / wd), slow1 = sf > sd, inn = slow1 ? 1 : 2, C = bowl.filter(function(r) { return r.Innings === inn; }), sc = balls(C) / tot(C, 'Wickets'), hi = Math.max(sf, sd), lo = Math.min(sf, sd), n1 = slow1 ? 'bowling first' : 'defending a score', n2 = slow1 ? 'defending a score' : 'bowling first', ev = function(v) { return 'every ' + Math.round(v) + ' balls'; };
      if (zz >= WO_Z && hi >= lo * 1.3 && hi > sc) bad.push({ z: zz, title: _cfCap(n1), short: 'a wicket ' + ev(hi), line: 'You take a wicket ' + ev(hi) + ' ' + n1 + ', and ' + ev(lo) + ' ' + n2 + '.', tip: slow1 ? 'Set a chase to defend in every spell, so the first ball matters as much.' : 'Bowl to a target: so many runs to play with, and work out where the wickets come from.',
        art: _woBars([['You, ' + n1, ev(hi), hi, 'b'], ['You, ' + n2, ev(lo), lo, 'g'], ['Hessle bowlers, ' + n1, ev(sc), sc, 't']]) });
    }
    var ce = tot(bowl, 'Runs') / bc, diff = W.map(function(r) { return (+r.Runs || 0) - ce * oversToBalls(r.Overs || 0); }), sum = diff.reduce(function(a, x) { return a + x; }, 0), ze = sum / Math.sqrt(diff.reduce(function(a, x) { return a + x * x; }, 0) || 1), e = 6 * tot(W, 'Runs') / b1;
    if (ze >= WO_Z && e >= 6 * ce * 1.08) bad.push({ z: ze, title: 'Runs an over', short: e.toFixed(1) + ' an over', tip: 'Bowl six at one spot, with a field set for it. Start the over again if one goes for four.', line: 'You go for ' + e.toFixed(1) + ' an over. Our bowlers go for ' + (6 * ce).toFixed(1) + '.', art: _woBars([['You', e.toFixed(1), e, 'b'], ['Hessle bowlers', (6 * ce).toFixed(1), 6 * ce, 't']]) });
    else if (ze <= -WO_Z && e <= 6 * ce * 0.9) good.push({ z: -ze, v: e.toFixed(1), t: 'runs an over', s: 'our bowlers go for ' + (6 * ce).toFixed(1) });
    var wk = tot(W, 'Wickets'), ew = b1 * tot(bowl, 'Wickets') / bc, zw = (wk - ew) / Math.sqrt(ew);
    if (zw <= -WO_Z) bad.push({ z: -zw, title: 'Taking wickets', short: 'one every ' + Math.round(b1 / Math.max(1, wk)) + ' balls', tip: 'Bowl at the stumps in sets of 12 and count the balls that would hit.', line: 'You take a wicket every ' + Math.round(b1 / Math.max(1, wk)) + ' balls. Our bowlers take one every ' + Math.round(b1 / ew) + '.', art: _woBars([['You', 'every ' + Math.round(b1 / Math.max(1, wk)) + ' balls', b1 / Math.max(1, wk), 'b'], ['Hessle bowlers', 'every ' + Math.round(b1 / ew) + ' balls', b1 / ew, 't']]) });
    else if (zw >= WO_Z) good.push({ z: zw, v: Math.round(b1 / wk), t: 'balls for each wicket', s: 'our bowlers need ' + Math.round(b1 / ew) });
  }
  var s = function(a, b) { return b.z - a.z; };
  return { from: from, inn: B.length, spells: W.length, ok: (B.length >= WO_MIN && outs >= 15) || (W.length >= WO_MIN && b1 >= 600), bad: bad.sort(s).slice(0, 3), good: good.sort(s).slice(0, 3) };
}
function _woBars(rows) { var mx = Math.max.apply(null, rows.map(function(r) { return r[2]; })) * 1.08 || 1; return '<div class="wo-bars">' + rows.map(function(r) { return '<div><span>' + _esc(r[0]) + '</span><b>' + _esc(r[1]) + '</b><i><u class="' + r[3] + '" style="width:' + Math.round(100 * r[2] / mx) + '%"></u></i></div>'; }).join('') + '</div>'; }
function _woDots(n, of, label, good) { var h = ''; for (var i = 0; i < of; i++) h += '<i' + (i < n ? ' class="' + (good ? 'g' : 'b') + '"' : '') + '></i>'; return '<div class="wo-dots" role="img" aria-label="' + _esc(label + ': ' + n + ' of ' + of) + '">' + h + '</div>'; }
// so many every ten overs, season by season; seasons with under 20 overs join the one after (or before, for the last)
function _woSeasons(W, k, title) {
  var Y = {}; W.forEach(function(r) { var y = r.Date.slice(0, 4), a = Y[y] = Y[y] || { f: y, t: y, n: 0, b: 0 }; a.n += +r[k] || 0; a.b += oversToBalls(r.Overs || 0); });
  var L = [], hold = null; Object.keys(Y).sort().forEach(function(y) { var a = Y[y]; if (hold) { a.f = hold.f; a.n += hold.n; a.b += hold.b; hold = null; } if (a.b < 120) hold = a; else L.push(a); });
  if (hold && L.length) { var z = L[L.length - 1]; z.t = hold.t; z.n += hold.n; z.b += hold.b; }
  if (L.length < 2) return '';
  var v = function(a) { return 60 * a.n / a.b; }, mx = Math.max.apply(null, L.map(v)) || 1;
  return '<p class="wo-cap">' + title + ' every ten overs</p><div class="wo-cols">' + L.map(function(a, i) { return '<div><b>' + _woPer(v(a)) + '</b><i style="height:' + Math.round(78 * v(a) / mx) + 'px"' + (i === L.length - 1 ? ' class="now"' : '') + '></i><small>' + a.f + (a.t !== a.f ? '–' + a.t.slice(2) : '') + '<br>' + Math.floor(a.b / 6) + ' overs</small></div>'; }).join('') + '</div>';
}
function woMini(p) {   // on your own profile
  if (!isMe(p)) return ''; var w = woFor(p); if (!w.ok || !(w.bad.length + w.good.length)) return '';
  var li = function(c, t, s) { return '<li class="' + c + '"><b>' + _esc(t) + '</b><span>' + _esc(s) + '</span></li>'; };
  return _pf2Card('What to work on', '<ul class="wo-mini">' + w.bad.slice(0, 2).map(function(x) { return li('b', x.title, x.short); }).join('') + w.good.slice(0, w.bad.length ? 1 : 2).map(function(x) { return li('g', _cfCap(x.t), x.v + ''); }).join('') + '</ul><button type="button" class="w-more" onclick="showPage(\'workon\')">' + (w.bad.length ? 'See what to do about it' : 'See more') + '</button>', '<small>since ' + w.from + '</small>');
}
function renderWorkOn() {
  var el = document.getElementById('wo'); if (!el || !hnNumbers().list.length) return;
  var p = meName();
  if (!p) { el.innerHTML = '<section class="wi-red"><h2>Which one’s you?</h2><p>Pick your name to see what to work on this winter.</p><button type="button" class="cf-go" onclick="mePick()">Pick your name</button></section>'; return; }
  var w = woFor(p), n = function(v, t) { return v + ' ' + t + (v === 1 ? '' : 's'); }, played = [w.inn ? n(w.inn, 'inning').replace(/inning$/, 'innings') : '', w.spells ? n(w.spells, 'spell') : ''].filter(Boolean).join(', ') || 'No games';
  var tip = function(x) { return (x.z < 2 ? '<p class="wo-luck">It could be partly luck, so see if it carries on.</p>' : '') + '<div class="wo-try"><b>Try in nets</b><p>' + x.tip + '</p></div>'; };
  el.innerHTML = '<div class="wo-who">' + _hbFace(p, 'lg') + '<span><b>' + _esc(p) + '</b><small>' + played + ' since ' + w.from + '</small></span></div>' +
    (!w.ok ? '<section class="st-card"><h3>Not enough to go on yet</h3><p class="hn-p">This needs 20 innings (out at least 15 times), or 20 spells and 100 overs, since ' + w.from + '. Fewer than that and a couple of good or bad days would decide it.</p></section>'
      : w.bad.map(function(x, i) { return i ? '<section class="st-card"><h3>' + x.title + '</h3><p class="hn-p">' + _esc(x.line) + '</p>' + x.art + tip(x) + '</section>' : '<section class="wi-red"><small>Start here</small><h2>' + x.title + '</h2><p>' + _esc(x.line) + '</p>' + x.art + tip(x) + '</section>'; }).join('') || '<section class="wi-red"><h2>Nothing stands out</h2><p>None of your figures is far enough behind the rest of the club to pick out.</p></section>') +
    (w.good.length ? '<section class="st-card"><h3>Working well</h3>' + w.good.map(function(x) { return '<div class="cf-li g"><b>' + _esc(x.v) + '</b><span><strong>' + _esc(x.t) + '</strong><small>' + _esc(x.s) + '</small></span></div>'; }).join('') + '</section>' : '') +
    '<p class="wi-note">This shows for whoever is picked as “This is me” on this phone. It uses the scorecards everyone can see, and isn’t linked from anyone else’s profile.</p>' +
    '<details class="wi-how"><summary>How it’s worked out</summary><p>Your last five seasons are set against the club’s over the same time: the top seven, or numbers 8 to 11, for batting, and everyone who bowled for bowling. A gap is shown only if luck alone would rarely make one that big. Dot balls aren’t on the scorecards, so they aren’t here.</p></details>';
}
PAGE_RENDERERS.workon = ['renderWorkOn'];

// ════ The loading screen's club records ════
// Worked out once the page is open and kept on the phone for next time, so the loading screen never waits for them, is always up to
// date and has no names written into the site's code. A record two people share is left out. Cards shows the same ones.
function clubRecords() {
  var D = CRICKET_DATA, out = [], n0 = function(n) { return Number(n).toLocaleString('en-GB'); };
  var v = function(r) { return r.Opponent.replace(/ CC$/, ''); }, day = function(r) { return _isoDay(r.Date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }); };
  var best = function(rows, f) { var top = null, ties = 0; rows.forEach(function(r) { var x = f(r); if (top === null || x > top.x) { top = { r: r, x: x }; ties = 0; } else if (x === top.x) ties++; }); return top && top.x > 0 && !ties ? top : null; };
  var add = function(t, num, title, line) { if (t) out.push([num(t), title(t), line(t)]); };
  var sum = function(rows, who, val, key) { var o = {}; rows.forEach(function(r) { var k = r[who] + (key ? '|' + key(r) : ''); o[k] = (o[k] || 0) + (val(r) || 0); }); return Object.keys(o).map(function(k) { return { k: k.split('|'), n: o[k] }; }); };
  var runs = function(r) { return r.Runs; }, wkts = function(r) { return r.Wickets; }, n = function(r) { return r.n; }, year = function(r) { return r.Date.slice(0, 4); }, name = function(t) { return t.r.k[0]; };
  var bat = D.batting.filter(function(r) { return typeof r.Runs === 'number'; });
  add(best(bat, runs), function(t) { return n0(t.x); }, function(t) { return t.r.Batter + ' v ' + v(t.r); }, function(t) { return day(t.r) + '. The highest score by a Hessle player in our records.'; });
  add(best(D.bowling, function(r) { return (r.Wickets || 0) * 1000 - (r.Runs || 0); }), function(t) { return t.r.Wickets + '-' + t.r.Runs; }, function(t) { return t.r.Bowler + ' v ' + v(t.r); }, function(t) { return day(t.r) + '. The best bowling in our records.'; });
  add(best(D.matches, function(m) { return m['Runs Scored'] || 0; }), function(t) { return n0(t.x); }, function(t) { return t.r.Team + ' XI v ' + v(t.r); }, function(t) { return day(t.r) + '. Our highest team score.'; });
  add(best(sum(bat, 'Batter', runs), n), function(t) { return n0(t.x); }, name, function() { return 'The most runs for Hessle in our records.'; });
  add(best(sum(D.bowling, 'Bowler', wkts), n), function(t) { return n0(t.x); }, name, function() { return 'The most wickets for Hessle in our records.'; });
  add(best(sum(bat, 'Batter', runs, year), n), function(t) { return n0(t.x); }, name, function(t) { return 'Runs in ' + t.r.k[1] + ', the most in one season.'; });
  add(best(sum(D.bowling, 'Bowler', wkts, year), n), function(t) { return n0(t.x); }, name, function(t) { return 'Wickets in ' + t.r.k[1] + ', the most in one season.'; });
  add(best(sum(D.fielding.filter(function(r) { return r.Dismissal === 'Caught'; }), 'Fielder', function() { return 1; }), n), function(t) { return n0(t.x); }, name, function() { return 'The most catches in the field.'; });
  var g = gamesByPlayer(); add(best(Object.keys(g).map(function(p) { return { k: [p], n: Object.keys(g[p]).length }; }), n), function(t) { return n0(t.x); }, name, function() { return 'The most games for Hessle in our records.'; });
  return out;
}
function saveClubRecords() {
  var list = clubRecords(); if (!list.length) return;
  try { var old = JSON.parse(localStorage.getItem('hessle.records') || '{}'); localStorage.setItem('hessle.records', JSON.stringify({ games: CRICKET_DATA.matches.length.toLocaleString('en-GB'), next: old.next || 0, list: list })); } catch (e) {}
}


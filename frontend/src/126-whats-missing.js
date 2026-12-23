// ============================================================
// WHAT'S MISSING: which games have no scorecard, which were abandoned, and the notes that say so
// ============================================================
var _GAPS = null;
// { '2016': { n: games with a result, cards: with a scorecard, ab: abandoned, inns: innings batted, balls: with balls recorded, xi: { '1st': {...} } } }
function seasonCover() {
  if (_GAPS && _GAPS.src === CRICKET_DATA.matches) return _GAPS.by;
  var D = CRICKET_DATA, by = {}, card = {};
  var at = function(r, f) {
    var y = r.Date.slice(0, 4), s = by[y] = by[y] || { n: 0, cards: 0, ab: 0, inns: 0, balls: 0, xi: {} }, x = s.xi[r.Team] = s.xi[r.Team] || { n: 0, cards: 0, ab: 0, inns: 0, balls: 0 };
    f(s); f(x);
  };
  D.batting.forEach(function(r) {
    card[r.Date + '|' + r.Team] = 1;
    if (r.Dismissal !== 'DNB') at(r, function(s) { s.inns++; if (realBalls(r)) s.balls++; });
  });
  D.bowling.forEach(function(r) { card[r.Date + '|' + r.Team] = 1; });
  D.matches.forEach(function(m) { at(m, function(s) { s.n++; if (card[m.Date + '|' + m.Team]) s.cards++; }); });
  (D.abandoned || []).forEach(function(m) { at(m, function(s) { s.ab++; }); });
  _GAPS = { src: D.matches, by: by };
  return by;
}
// One line on what these seasons and XIs leave out ('' when nothing). years and teams are lists; empty means all.
function gapText(years, teams) {
  var by = seasonCover(), ys = Object.keys(by).filter(function(y) { return !years || !years.length || years.indexOf(y) !== -1; }).sort(), t = { n: 0, cards: 0, ab: 0 }, worst = [];
  ys.forEach(function(y) {
    var s = { n: 0, cards: 0, ab: 0 };
    Object.keys(by[y].xi).forEach(function(x) { if (teams && teams.length && teams.indexOf(x) === -1) return; ['n', 'cards', 'ab'].forEach(function(k) { s[k] += by[y].xi[x][k]; t[k] += by[y].xi[x][k]; }); });
    if (s.n && s.cards < s.n / 2) worst.push(y);
  });
  var gone = t.n - t.cards, one = ys.length === 1, out = [];
  var ab = t.ab ? (t.ab === 1 ? 'one abandoned game' : t.ab + ' abandoned games') : '';
  if (gone && one) out.push('Only ' + t.cards + ' of ' + t.n + ' games in ' + ys[0] + ' have a scorecard, so these figures are ' + (t.cards < t.n / 2 ? 'well ' : '') + 'short.');
  if (one && t.n && t.n < 10 && by[ys[0]].n < 10) out.push('Only ' + by[ys[0]].n + ' games are on record for ' + ys[0] + ', so some may be missing.');
  if (gone && !one) out.push('Not in these figures: ' + (gone === 1 ? 'a game' : gone + ' games') + ' with no scorecard' + (worst.length ? ' (mostly ' + worst.join(', ').replace(/, (\d+)$/, ' and $1') + ')' : '') + (ab ? ' and ' + ab : '') + '.');
  else if (ab) out.push('Not in these figures: ' + ab + '.');
  return out.join(' ');
}
function gapLink() { return ' <button type="button" class="gap-more" onclick="gapOpen()">What’s missing</button>'; }
function gapNote(years, teams) { var t = gapText(years, teams); return t ? '<p class="gap-note">' + t + gapLink() + '</p>' : ''; }
function gapOpen() { showPage('methodology'); setTimeout(function() { var el = document.getElementById('meth-gaps'); if (el) el.scrollIntoView({ block: 'start' }); }, 60); }
// the pages that carry the note have a <div data-gap>; filled on every draw, so it follows the Years and Team filters
function fillGapNotes(page) {
  var el = document.querySelector('#page-' + page + ' [data-gap]');
  if (el) el.innerHTML = gapNote([...selYears], [...selTeams]);
}
// About: every season, what it has and what it hasn't
function gapTable() {
  var by = seasonCover();
  return '<p>Cards: games with a scorecard. Balls: how many innings have balls faced written down. Off: abandoned games.</p><table class="gap-t"><thead><tr><th>Season</th><th class="num">Games</th><th class="num">Cards</th><th class="num">Balls</th><th class="num">Off</th></tr></thead><tbody>' +
    Object.keys(by).sort().reverse().map(function(y) {
      var s = by[y], pc = s.inns ? Math.round(100 * s.balls / s.inns) : null;
      return '<tr><td>' + y + '</td><td class="num">' + s.n + '</td><td class="num' + (s.cards < s.n ? ' gap-low' : '') + '">' + s.cards + '</td><td class="num">' + (pc === null ? '–' : pc === 100 && s.balls < s.inns ? '99%' : pc + '%') + '</td><td class="num">' + (s.ab || '–') + '</td></tr>';
    }).join('') + '</tbody></table>';
}

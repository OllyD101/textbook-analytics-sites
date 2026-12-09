// ============================================================
// OVERVIEW
// ============================================================
// ============================================================
// ON THIS DAY — a past match/milestone from today's calendar date
// ============================================================
function openOnThisDayMatch(date, opponent, team) {
  // The match scorecard panel lives physically inside the Matches page, so
  // it stays invisible if opened while on a different page — navigate there
  // first, then open the detail once that page is actually showing.
  openMatchDetail(date, opponent, team);
}

// ============================================================
// LAST UPDATED STAMP + LATEST RESULTS
// ============================================================
var _MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
var _DAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
function _isoDay(iso) { var p = iso.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
function _shortDate(iso, withDay) {
  var d = _isoDay(iso);
  return (withDay ? _DAYS[d.getDay()] + ' ' : '') + ('0' + d.getDate()).slice(-2) + ' ' + _MONTHS[d.getMonth()] + ' ' + String(d.getFullYear()).slice(2);
}
function _esc(v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function _latestMatchDate() {
  return CRICKET_DATA.matches.reduce(function(a, m) { return m.Date > a ? m.Date : a; }, '');
}

function renderDataStamp() {
  var el = document.getElementById('data-stamp');
  if (!el || !CRICKET_DATA) return;
  var latest = [window._dataMeta && window._dataMeta.latest_match, _latestMatchDate()].filter(Boolean).sort().pop();
  var parts = [];
  var up = window._dataMeta && window._dataMeta.updated ? new Date(window._dataMeta.updated) : null;
  if (up && !isNaN(up)) {
    var now = new Date(), day = function(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
    var diff = Math.round((day(now) - day(up)) / 86400000);
    var time = up.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Europe/London' }).replace(' ', '');
    var when = diff === 0 ? 'today, ' + time : diff === 1 ? 'yesterday, ' + time : ('0' + up.getDate()).slice(-2) + ' ' + _MONTHS[up.getMonth()] + ' ' + String(up.getFullYear()).slice(2);
    parts.push('Updated <b>' + when + '</b>');
    el.title = 'Data last changed ' + up.toLocaleString('en-GB', { timeZone: 'Europe/London' });
  }
  if (latest) parts.push('<span class="ds-res">Results to <b>' + _shortDate(latest) + '</b></span>');
  el.innerHTML = parts.join('<span class="ds-res"> &middot; </span>');
}



function renderLatestResults() {
  var el = document.getElementById('latest-results-card');
  if (!el || !CRICKET_DATA) return;
  var pool = CRICKET_DATA.matches.filter(function(m) { return teamInFilter(m.Team); });
  if (!pool.length) { el.style.display = 'none'; return; }
  var latest = pool.reduce(function(a, m) { return m.Date > a ? m.Date : a; }, '');
  // only on the most recent season, or with no year chosen
  if (selYears.size && !yearInFilter(latest.slice(0, 4))) { el.style.display = 'none'; return; }
  // the weekend of the latest game: Saturday to Monday (a midweek game stands on its own)
  var ld = _isoDay(latest), dow = ld.getDay();
  var start = new Date(ld); start.setDate(ld.getDate() - (dow === 0 ? 1 : dow === 1 ? 2 : 0));
  var startIso = start.getFullYear() + '-' + String(start.getMonth() + 1).padStart(2, '0') + '-' + String(start.getDate()).padStart(2, '0');
  var games = pool.filter(function(m) { return m.Date >= startIso && m.Date <= latest; })
    .sort(function(a, b) { return a.Date.localeCompare(b.Date) || (XI_ORDER.indexOf(a.Team) - XI_ORDER.indexOf(b.Team)); });
  var multiDay = games.some(function(m) { return m.Date !== games[0].Date; });
  var motm = {};
  CRICKET_DATA.motm.forEach(function(r) { motm[r.Date + '|' + r.Team] = r.MOTM; });
  var season = latest.slice(0, 4);
  var sm = pool.filter(function(m) { return m.Date.slice(0, 4) === season; });
  var rec = { W: 0, L: 0, D: 0 };
  sm.forEach(function(m) { if (rec[m.Result] != null) rec[m.Result]++; });

  var rows = games.map(function(m) {
    var k = m.Date + '|' + m.Team;
    var word = m.Result === 'W' ? 'beat' : m.Result === 'L' ? 'lost to' : 'drew with';
    var col = m.Result === 'W' ? 'var(--green)' : m.Result === 'L' ? 'var(--red)' : 'var(--muted)';
    var line = function(name, runs, wk, ov, us) {
      if (typeof runs !== 'number') return '';
      var sc = wk === 10 ? runs : runs + '/' + (typeof wk === 'number' ? wk : '?');
      var lose = (us && m.Result === 'L') || (!us && m.Result === 'W');
      return '<span class="t' + (us ? ' us' : '') + (lose ? ' lose' : '') + '">' + name + '</span><span class="n' + (lose ? ' lose' : '') + '">' + sc + (ov != null && ov !== '' ? '<small>(' + ov + ')</small>' : '') + '</span>';
    };
    var ours = line('Hessle', m['Runs Scored'], m['Wickets Lost'], m['Overs Batted'], true);
    var theirs = line(crestHTML(m.Opponent, 'crest-xs') + _esc(m.Opponent), m['Runs Conceded'], m['Wickets Taken'], m['Overs Bowled'], false);
    var score = m['Bat/Field First'] === 'Field' ? theirs + ours : ours + theirs;
    var bats = CRICKET_DATA.batting.filter(function(r) { return r.Date === m.Date && r.Team === m.Team && typeof r.Runs === 'number'; })
      .sort(function(a, b) { return b.Runs - a.Runs; });
    var bowls = CRICKET_DATA.bowling.filter(function(r) { return r.Date === m.Date && r.Team === m.Team && typeof r.Wickets === 'number'; })
      .sort(function(a, b) { return b.Wickets - a.Wickets || (a.Runs || 0) - (b.Runs || 0); });
    var stars = [];
    bats.filter(function(r, i) { return i === 0 || r.Runs >= 30; }).slice(0, 2).forEach(function(r) {
      if (r.Runs > 0) stars.push(_esc(r.Batter) + ' ' + r.Runs + (r.Dismissal === 'Not Out' || r.Dismissal === 'Retired Not Out' ? '*' : ''));
    });
    bowls.filter(function(r, i) { return (i === 0 && r.Wickets > 0) || r.Wickets >= 3; }).slice(0, 2).forEach(function(r) {
      stars.push(_esc(r.Bowler) + ' ' + r.Wickets + '/' + (r.Runs || 0));
    });
    // the Man of the Match gets a star on their own figures, or on their name if they had none above
    var star = ' <span title="Man of the Match" aria-label="Man of the Match" style="color:var(--gold)">&#9733;</span>';
    var starred = false;
    stars = stars.map(function(t) { if (motm[k] && !starred && t.indexOf(_esc(motm[k]) + ' ') === 0) { starred = true; return t + star; } return t; });
    var line2 = (motm[k] && !starred ? [_esc(motm[k]) + star] : []).concat(stars);
    var resTxt = m.Result === 'W' ? 'WON' : m.Result === 'L' ? 'LOST' : m.Result === 'D' ? 'DRAWN' : _esc(m.Result || '');
    return '<div class="lr-row" role="button" tabindex="0" style="--lr-col:' + col + '" data-date="' + _esc(m.Date) + '" data-team="' + _esc(m.Team) + '" data-opp="' + _esc(m.Opponent) + '"' +
        ' aria-label="Open the scorecard: ' + _esc(m.Team) + ' XI ' + word + ' ' + _esc(m.Opponent) + '">' +
      '<div class="lr-top"><span class="badge badge-' + xiClass(m.Team) + '">' + _esc(m.Team) + '</span>' +
        '<span>' + (m['Home/Away'] === 'Home' ? 'Home' : 'Away') + (multiDay ? ' &middot; ' + _DAYS[_isoDay(m.Date).getDay()] : '') + '</span>' +
        '<span class="lr-res">' + resTxt + '</span></div>' +
      '<div class="lr-sc">' + score + '</div>' +
      (line2.length ? '<div class="lr-stars">' + line2.join(' &middot; ') + '</div>' : '') +
    '</div>';
  }).join('');

  var label = multiDay || dow === 6 || dow === 0 || dow === 1 ? 'Latest results &middot; weekend of ' + _shortDate(startIso, true) : 'Latest result &middot; ' + _shortDate(latest, true);
  el.style.display = 'block';
  el.innerHTML = '<div class="lr-card"><div class="lr-head"><span class="lr-title">' + label + '</span>' +
    '<span class="lr-record"><a href="#" onclick="showPage(\'matches\');return false" class="lr-all">All results &rarr;</a> &middot; ' + season + (selTeams.size ? ' ' + _esc(teamFilterLabel()) : '') + ' so far: ' + rec.W + 'W ' + rec.L + 'L' + (rec.D ? ' ' + rec.D + 'D' : '') + '</span></div>' +
    '<div class="lr-grid">' + rows + '</div></div>';
  el.querySelectorAll('.lr-row').forEach(function(r) {
    var open = function() { openOnThisDayMatch(r.dataset.date, r.dataset.opp, r.dataset.team); };
    r.addEventListener('click', open);
    r.addEventListener('keydown', function(e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
  });
}






// ════ Matches page: latest matchday cards on top, then every result weekend by weekend ════
var MT = { xi: 'all', res: 'all', ha: 'all', q: '', shown: 5, wk: 0 };
var MT_XIC = Object.assign({}, XI_COL, { '1st': 'var(--red-text)' });   // for words: the plain red is too dark to read on the cards
function _mtCol(t) { return MT_XIC[t] || '#a8b3bd'; }
function _mtSame(m) { return function(r) { return r.Date === m.Date && r.Team === m.Team && r.Opponent === m.Opponent; }; }
function _mtShortOpp(o) { return String(o || '').replace(/ CC$/, '').replace('South Cave & Brantingham', 'South Cave'); }
function _mtPerf(m) {   // top score, best bowling and MoTM for one game (Hessle players only)
  var A = CRICKET_DATA._all || CRICKET_DATA, s = _mtSame(m);
  var bat = (A.batting || []).filter(s).filter(function(r) { return typeof r.Runs === 'number'; }).sort(function(a, b) { return b.Runs - a.Runs; })[0];
  var bowl = (A.bowling || []).filter(s).sort(function(a, b) { return (b.Wickets || 0) - (a.Wickets || 0) || (a.Runs || 0) - (b.Runs || 0); })[0];
  return {
    bat: bat ? bat.Batter + ' ' + bat.Runs + (/not out/i.test(bat.Dismissal || '') ? '*' : '') + (typeof bat.Balls === 'number' ? ' (' + bat.Balls + ')' : '') : '',
    bowl: bowl && (bowl.Wickets || 0) > 0 ? bowl.Bowler + ' ' + bowl.Wickets + '/' + bowl.Runs : '',
    motm: getMOTM(m.Date, m.Opponent, m.Team) || ''
  };
}
function _mtWeekKey(iso) { var d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() - ((d.getDay() + 1) % 7)); return d.toISOString().slice(0, 10); }
function _mtWeekLabel(ms) {
  var ds = Array.from(new Set(ms.map(function(m) { return m.Date; }))).sort();
  var D = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var f = function(s, mon) { var d = new Date(s + 'T12:00:00'); return D[d.getDay()] + ' ' + d.getDate() + (mon ? ' ' + M[d.getMonth()] : ''); };
  var a = new Date(ds[0] + 'T12:00:00'), b = new Date(ds[ds.length - 1] + 'T12:00:00'), y = ' ' + String(b.getFullYear()).slice(2);
  if (ds.length === 1) return f(ds[0], true) + y;
  return f(ds[0], a.getMonth() !== b.getMonth()) + ' – ' + f(ds[ds.length - 1], true) + y;
}
function _mtDayLabel(iso) { var d = new Date(iso + 'T12:00:00'); return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()] + ' ' + d.getDate() + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()]; }
function _mtRes(r, cls) { return '<span class="mt-res mt-res-' + r + (cls ? ' ' + cls : '') + '">' + r + '</span>'; }
function _mtXI(t) { return '<span class="mt-xi" style="color:' + _mtCol(t) + '">' + _esc(t) + ' XI</span>'; }
function _mtMargin(m) {
  if (m.Result === 'D') return isTie(m) ? 'Tied' : 'Drawn';
  return (m.Result === 'W' ? 'Won ' : 'Lost ') + (_mcMargin(m) || '');
}
function _mtRec(ms) { var r = { W: 0, L: 0, D: 0 }; ms.forEach(function(m) { r[m.Result] = (r[m.Result] || 0) + 1; }); return r; }
function _mtLogo(cls) { return '<span class="crest ' + (cls || '') + '"><img src="logo.png" alt="Hessle CC"></span>'; }

// one team line: crest, name, score, overs (winner in bold)
function _mtTeams(m) {
  var us = m.Result === 'W', them = m.Result === 'L';
  var line = function(crest, name, runs, wk, ov, win) {
    return '<div class="mt-tl' + (win ? ' win' : '') + '">' + crest + '<span class="mt-tn">' + _esc(name) + '</span><b>' + runs + '/' + wk + '</b><small>' + (ov != null && ov !== '' ? ov + ' ov' : '') + '</small></div>';
  };
  var a = line(_mtLogo('crest-xs'), 'Hessle ' + m.Team + ' XI', m['Runs Scored'], m['Wickets Lost'], m['Overs Batted'], us);
  var b = line(crestHTML(m.Opponent, 'crest-xs') || '<span class="mt-nocrest"></span>', _mtShortOpp(m.Opponent), m['Runs Conceded'], m['Wickets Taken'], m['Overs Bowled'], them);
  return m['Bat/Field First'] === 'Bat' ? a + b : b + a;
}
function _mtKey(m) { return _esc(m.Date + '|' + m.Team + '|' + m.Opponent); }

// big matchday scoreboard card
function _mtBug(m) {
  var p = _mtPerf(m);
  var side = function(crest, name, runs, wk, ov, me) {
    return '<div class="mt-bs' + (me ? ' me' : '') + '">' + crest + '<span class="mt-bn">' + _esc(name) + '</span><b>' + runs + '/' + wk + '</b><small>' + (ov != null && ov !== '' ? ov + ' overs' : '') + '</small></div>';
  };
  var L = side(_mtLogo('crest-lg'), 'Hessle ' + m.Team, m['Runs Scored'], m['Wickets Lost'], m['Overs Batted'], true);
  var R = side(crestHTML(m.Opponent, 'crest-lg') || '<span class="mt-nocrest lg"></span>', _mtShortOpp(m.Opponent), m['Runs Conceded'], m['Wickets Taken'], m['Overs Bowled'], false);
  if (m['Bat/Field First'] !== 'Bat') { var t = L; L = R; R = t; }
  var verdict = m.Result === 'D' ? _mtMargin(m) : (m.Result === 'W' ? 'Hessle' : _mtShortOpp(m.Opponent)) + ' won ' + (_mcMargin(m) || '');
  var facts = [['Man of the Match', p.motm ? '★ ' + p.motm : ''], ['Top score', p.bat], ['Best bowling', p.bowl]].filter(function(f) { return f[1]; })
    .map(function(f) { return '<div><span>' + f[0] + '</span><b>' + _esc(f[1]) + '</b></div>'; }).join('');
  return '<button type="button" class="mt-bug" data-mc="' + _mtKey(m) + '" style="--xi:' + _mtCol(m.Team) + '">' +
    '<div class="mt-bug-h"><b>' + _esc(m.Team.toUpperCase()) + ' XI</b><span>' + _mtDayLabel(m.Date) + ' · ' + _esc(m['Home/Away']) + '</span></div>' +
    '<div class="mt-bug-s">' + L + '<span class="mt-v">v</span>' + R + '</div>' +
    '<div class="mt-verdict mt-verdict-' + m.Result + '">' + _esc(verdict) + '</div>' +
    '<div class="mt-facts">' + facts + '</div></button>';
}

// one row in the weekend feed
function _mtRow(m) {
  var p = _mtPerf(m);
  var perf = (p.bat ? '<div><span>Bat</span> ' + _esc(p.bat) + '</div>' : '') + (p.bowl ? '<div><span>Bowl</span> ' + _esc(p.bowl) + '</div>' : '') + (p.motm ? '<div class="mt-motm">★ ' + _esc(p.motm) + '</div>' : '');
  return '<div class="mt-row" role="button" tabindex="0" data-mc="' + _mtKey(m) + '">' +
    '<div class="mt-row-xi">' + _mtXI(m.Team) + '<small>' + _esc(m['Home/Away']) + '</small></div>' +
    '<div class="mt-row-t">' + _mtTeams(m) + '</div>' +
    '<div class="mt-row-r">' + _mtRes(resKey(m)) + '<span>' + _esc(_mtMargin(m).replace(/^(Won|Lost) /, '')) + '</span></div>' +
    '<div class="mt-row-p">' + perf + '</div>' +
    '<svg class="mt-chev" width="8" height="12" viewBox="0 0 8 12" aria-hidden="true"><path d="M2 2l4 4-4 4" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg></div>';
}
// an abandoned game: listed in the feed, never a result (it isn't in the matches that records read)
function _mtAbRow(m) {
  return '<div class="mt-row mt-row-ab">' +
    '<div class="mt-row-xi">' + _mtXI(m.Team) + '<small>' + _esc(m['Home/Away']) + '</small></div>' +
    '<div class="mt-row-t"><div class="mt-tl">' + _mtLogo('crest-xs') + '<span class="mt-tn">Hessle ' + _esc(m.Team) + ' XI</span></div>' +
    '<div class="mt-tl">' + (crestHTML(m.Opponent, 'crest-xs') || '<span class="mt-nocrest"></span>') + '<span class="mt-tn">' + _esc(_mtShortOpp(m.Opponent)) + '</span></div></div>' +
    '<div class="mt-row-r"><span class="mt-res mt-res-A">A</span><span>Abandoned</span></div><div class="mt-row-p"></div></div>';
}
function _mtWeekHead(ms) {
  var bits = ['W', 'L', 'T', 'D'].map(function(k) { var n = ms.filter(function(m) { return resKey(m) === k; }).length; return n ? n + ' ' + k : ''; }).filter(Boolean)
    .concat(ms.filter(function(m) { return m._ab; }).length ? [ms.filter(function(m) { return m._ab; }).length + ' abandoned'] : []).join(' · ');
  return '<div class="mt-wk-h"><b>' + _mtWeekLabel(ms) + '</b><span>' + bits + '</span></div>';
}

function _mtSide(all) {
  var teams = TEAMS.filter(function(t) { return all.some(function(m) { return m.Team === t; }); });
  var yrs = Array.from(new Set(all.map(function(m) { return m.Date.slice(0, 4); }))).sort();
  var label = yrs.length === 1 ? 'Season ' + yrs[0] : yrs[0] + '–' + yrs[yrs.length - 1];
  var R = _mtRec(all);
  var rows = teams.map(function(t) {
    var ms = all.filter(function(m) { return m.Team === t; }), r = _mtRec(ms), n = ms.length;
    return '<div class="mt-srec"><span class="mt-xi" style="color:' + _mtCol(t) + '">' + t + ' XI</span><div><div class="mt-srec-t"><span><b>' + r.W + '</b> W · <b>' + r.L + '</b> L' + (r.D ? ' · <b>' + r.D + '</b> D' : '') + '</span><em>' + Math.round(100 * r.W / n) + '%</em></div>' +
      '<div class="mt-wlbar"><i style="width:' + (100 * r.W / n).toFixed(1) + '%;background:#3fb06a"></i><i style="width:' + (100 * r.D / n).toFixed(1) + '%;background:#6e7681"></i><i style="width:' + (100 * r.L / n).toFixed(1) + '%;background:#e5484d"></i></div></div>' +
      '<div class="mt-dots">' + ms.slice(-5).map(function(m) { return _mtRes(resKey(m), 'sm'); }).join('') + '</div></div>';
  }).join('');
  var season = '<section class="mt-card"><div class="mt-card-h"><h3>' + label + '</h3><small>last 5 →</small></div><div class="mt-big"><b>' + R.W + '–' + R.L + '–' + R.D + '</b><span>won ' + Math.round(100 * R.W / all.length) + '% of ' + all.length + ' games</span></div>' + rows + '</section>';

  var streaks = teams.map(function(t) {
    var ms = all.filter(function(m) { return m.Team === t; }), last = resKey(ms[ms.length - 1]), n = 0, best = 0, c = 0;
    for (var i = ms.length - 1; i >= 0 && resKey(ms[i]) === last; i--) n++;
    ms.forEach(function(m) { c = m.Result === 'W' ? c + 1 : 0; best = Math.max(best, c); });
    var word = last === 'W' ? (n === 1 ? 'win' : 'wins') : last === 'L' ? (n === 1 ? 'loss' : 'losses') : last === 'T' ? (n === 1 ? 'tie' : 'ties') : (n === 1 ? 'draw' : 'draws');
    return '<div class="mt-kv"><span class="mt-xi" style="color:' + _mtCol(t) + '">' + t + ' XI</span><span><b class="mt-st-' + last + '">' + n + ' ' + word + '</b> <em>· best run ' + best + '</em></span></div>';
  }).join('');
  var streakCard = '<section class="mt-card"><div class="mt-card-h"><h3>' + (yrs.indexOf(String(new Date().getFullYear())) !== -1 ? 'Current streaks' : 'Streaks at season end') + '</h3><a href="#" class="mt-a" data-go="streaks">All streaks</a></div>' + streaks + '</section>';

  var A = CRICKET_DATA._all || CRICKET_DATA, keys = new Set(all.map(function(m) { return m.Date + '|' + m.Team + '|' + m.Opponent; }));
  var inSet = function(r) { return keys.has(r.Date + '|' + r.Team + '|' + r.Opponent); };
  var hi = all.slice().sort(function(a, b) { return b['Runs Scored'] - a['Runs Scored']; })[0];
  var big = all.filter(function(m) { return m.Result === 'W' && m['Bat/Field First'] === 'Bat'; }).sort(function(a, b) { return (b['Runs Scored'] - b['Runs Conceded']) - (a['Runs Scored'] - a['Runs Conceded']); })[0];
  var tb = (A.batting || []).filter(inSet).filter(function(r) { return typeof r.Runs === 'number'; }).sort(function(a, b) { return b.Runs - a.Runs; })[0];
  var bb = (A.bowling || []).filter(inSet).sort(function(a, b) { return (b.Wickets || 0) - (a.Wickets || 0) || (a.Runs || 0) - (b.Runs || 0); })[0];
  var hl = function(l, v, s, m) { return '<div class="mt-hl"' + (m ? ' data-mc="' + _mtKey(m) + '"' : '') + '><div><span>' + l + '</span><b>' + v + '</b></div><small>' + s + '</small></div>'; };
  var find = function(r) { return all.find(function(m) { return m.Date === r.Date && m.Team === r.Team && m.Opponent === r.Opponent; }); };
  var highs = (hi ? hl('Highest total', hi['Runs Scored'] + '/' + hi['Wickets Lost'], hi.Team + ' XI v ' + _esc(_mtShortOpp(hi.Opponent)) + ' · ' + _shortDate(hi.Date), hi) : '') +
    (big ? hl('Biggest win', (big['Runs Scored'] - big['Runs Conceded']) + ' runs', big.Team + ' XI v ' + _esc(_mtShortOpp(big.Opponent)) + ' · ' + _shortDate(big.Date), big) : '') +
    (tb ? hl('Top score', tb.Runs + (/not out/i.test(tb.Dismissal || '') ? '*' : '') + (typeof tb.Balls === 'number' ? ' (' + tb.Balls + ')' : ''), _esc(tb.Batter) + ' · ' + tb.Team + ' XI v ' + _esc(_mtShortOpp(tb.Opponent)), find(tb)) : '') +
    (bb && bb.Wickets ? hl('Best bowling', bb.Wickets + '/' + bb.Runs, _esc(bb.Bowler) + ' · ' + bb.Team + ' XI v ' + _esc(_mtShortOpp(bb.Opponent)), find(bb)) : '');
  var highCard = '<section class="mt-card"><div class="mt-card-h"><h3>' + (yrs.length === 1 ? 'Season highs' : 'Highs') + '</h3></div>' + highs + '</section>';
  return '<aside class="mt-side">' + season + streakCard + highCard + '</aside>';
}

function renderMatchesPage() {
  var host = document.getElementById('mt2'); if (!host) return;
  var all = getFiltered(CRICKET_DATA.matches).slice().sort(function(a, b) { return a.Date < b.Date ? -1 : a.Date > b.Date ? 1 : (a.Team < b.Team ? -1 : 1); });
  if (!all.length) { host.innerHTML = '<p class="mt-empty">No games for these filters.</p>'; return; }
  // weekends, oldest first
  var weeks = [];
  all.forEach(function(m) { var k = _mtWeekKey(m.Date); if (!weeks.length || weeks[weeks.length - 1].k !== k) weeks.push({ k: k, ms: [] }); weeks[weeks.length - 1].ms.push(m); });
  MT.wk = Math.max(0, Math.min(MT.wk, weeks.length - 1));
  var hw = weeks[weeks.length - 1 - MT.wk];
  var hero = '<section class="mt-hero"><div class="mt-hero-h"><div><small>' + (MT.wk === 0 ? 'LATEST MATCHDAY' : 'MATCHDAY') + '</small><h2>' + _mtWeekLabel(hw.ms) + '</h2></div>' +
    '<div class="mt-arrows"><button type="button" data-wk="1" aria-label="Earlier weekend"' + (MT.wk >= weeks.length - 1 ? ' disabled' : '') + '>‹</button><button type="button" data-wk="-1" aria-label="Later weekend"' + (MT.wk === 0 ? ' disabled' : '') + '>›</button></div></div>' +
    '<div class="mt-bugs">' + hw.ms.map(_mtBug).join('') + '</div>' +
    (hw.ms.length > 1 ? '<div class="mt-pips">' + hw.ms.map(function(_, i) { return '<i' + (i === 0 ? ' class="on"' : '') + '></i>'; }).join('') + '</div>' : '') + '</section>';

  var seg = function(k, opts) { return '<div class="mt-seg" role="group">' + opts.map(function(o) { return '<button type="button" data-f="' + k + '" data-v="' + o[0] + '"' + (MT[k] === o[0] ? ' class="on"' : '') + '>' + o[1] + '</button>'; }).join('') + '</div>'; };
  var teams = TEAMS.filter(function(t) { return all.some(function(m) { return m.Team === t; }); });
  var filt = '<div class="mt-filters">' + (teams.length > 1 ? seg('xi', [['all', 'All XIs']].concat(teams.map(function(t) { return [t, t]; }))) : '') +
    seg('res', [['all', 'All'], ['W', 'Won'], ['L', 'Lost']]) + seg('ha', [['all', 'Home & away'], ['Home', 'Home'], ['Away', 'Away']]) +
    '<input class="mt-q" type="search" placeholder="Search opponent" aria-label="Search opponent" value="' + _esc(MT.q) + '"></div>';

  // the feed skips the weekend shown in the header unless a filter is on
  var filtering = MT.xi !== 'all' || MT.res !== 'all' || MT.ha !== 'all' || MT.q;
  var keep = function(m) { return (MT.xi === 'all' || m.Team === MT.xi) && (MT.res === 'all' || (!m._ab && m.Result === MT.res)) && (MT.ha === 'all' || m['Home/Away'] === MT.ha) && (!MT.q || m.Opponent.toLowerCase().indexOf(MT.q.toLowerCase()) !== -1); };
  // the feed also lists abandoned games (the header and side panel are results only)
  var ab = getFiltered(CRICKET_DATA.abandoned || []).map(function(a) { return Object.assign({ _ab: true }, a); });
  var fweeks = [];
  all.concat(ab).sort(function(a, b) { return a.Date < b.Date ? -1 : a.Date > b.Date ? 1 : (a.Team < b.Team ? -1 : 1); })
    .forEach(function(m) { var k = _mtWeekKey(m.Date); if (!fweeks.length || fweeks[fweeks.length - 1].k !== k) fweeks.push({ k: k, ms: [] }); fweeks[fweeks.length - 1].ms.push(m); });
  var fw = fweeks.reverse().map(function(w) { return { k: w.k, ms: w.ms.filter(function(m) { return keep(m) && (filtering || w.k !== hw.k || m._ab); }) }; }).filter(function(w) { return w.ms.length; });
  var feed = '<h3 class="mt-feed-h">' + (filtering ? 'Results' : 'Earlier results') + '</h3>' +
    (fw.length ? fw.slice(0, MT.shown).map(function(w) { return '<section class="mt-wk">' + _mtWeekHead(w.ms) + w.ms.map(function(m) { return m._ab ? _mtAbRow(m) : _mtRow(m); }).join('') + '</section>'; }).join('') : '<p class="mt-empty">No games match.</p>') +
    (fw.length > MT.shown ? '<div class="mt-more"><button type="button" data-more="1">Show earlier weekends (' + (fw.length - MT.shown) + ' more)</button></div>' : '');

  // the side panel covers the season of the weekend in the header
  var hy = hw.ms[0].Date.slice(0, 4), sideSet = all.filter(function(m) { return m.Date.slice(0, 4) === hy; });
  host.innerHTML = hero + filt + '<div class="mt-cols"><div class="mt-feed">' + feed + '</div>' + _mtSide(sideSet) + '</div>';

  host.querySelectorAll('[data-mc]').forEach(function(el) {
    var go = function() { var q = el.dataset.mc.split('|'); openMatchCentre(q[0], q[1], q.slice(2).join('|')); };
    el.addEventListener('click', go);
    if (el.getAttribute('role') === 'button') el.addEventListener('keydown', function(e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
  });
  host.querySelectorAll('[data-wk]').forEach(function(b) { b.onclick = function() { MT.wk += +b.dataset.wk; renderMatchesPage(); }; });
  host.querySelectorAll('[data-f]').forEach(function(b) { b.onclick = function() { MT[b.dataset.f] = b.dataset.v; MT.shown = 5; renderMatchesPage(); }; });
  var more = host.querySelector('[data-more]'); if (more) more.onclick = function() { MT.shown += 5; renderMatchesPage(); };
  var q = host.querySelector('.mt-q');
  if (q) q.oninput = function() { var v = q.value, pos = q.selectionStart; clearTimeout(MT._t); MT._t = setTimeout(function() { MT.q = v; MT.shown = 5; renderMatchesPage(); var n = document.querySelector('#mt2 .mt-q'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} } }, 200); };
  var sk = host.querySelector('[data-go="streaks"]'); if (sk) sk.onclick = function(e) { e.preventDefault(); showPage('streaks'); };
  // phone: pips follow the swiped card
  var bugs = host.querySelector('.mt-bugs'), pips = host.querySelectorAll('.mt-pips i');
  if (bugs && pips.length) bugs.addEventListener('scroll', function() { var i = Math.round(bugs.scrollLeft / (bugs.scrollWidth / pips.length)); pips.forEach(function(p, j) { p.classList.toggle('on', j === i); }); }, { passive: true });
}
// the old table and streak banner are replaced by the page above
renderAllMatches = renderMatchesPage;
renderStreaks = function() {};



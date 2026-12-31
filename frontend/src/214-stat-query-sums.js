
function sqPopulateOpponents() {
  const opps = new Set();
  CRICKET_DATA.matches.forEach(m => opps.add(m.Opponent));
  const sel = document.getElementById('sq-opponent');
  if (!sel) return;
  sel.innerHTML = '<option value="">Any opponent</option>' +
    [...opps].sort().map(o => `<option value="${_esc(o)}">${_esc(o)}</option>`).join('');
  const dl = document.getElementById('sq-players');
  if (dl) dl.innerHTML = sqAllPlayers().map(n => `<option value="${_esc(n)}">`).join('');
}

function sqPopulateYears() {
  const years = new Set();
  CRICKET_DATA.matches.forEach(m => years.add(m.Date.slice(0, 4)));
  const sorted = [...years].sort();
  const fromSel = document.getElementById('sq-yearfrom');
  const toSel = document.getElementById('sq-yearto');
  if (!fromSel || !toSel) return;
  fromSel.innerHTML = '<option value="">Any</option>' + sorted.map(y => `<option value="${y}">${y}</option>`).join('');
  toSel.innerHTML = '<option value="">Any</option>' + sorted.map(y => `<option value="${y}">${y}</option>`).join('');
}

function sqUpdateOptions() {
  const catEl = document.getElementById('sq-category');
  const viewEl = document.getElementById('sq-view');
  const cat = (catEl && catEl.value) || 'batting';
  const view = (viewEl && viewEl.value) || 'leaderboard';
  const sel = document.getElementById('sq-measure');
  if (!sel || !RQ_MEASURES[cat]) return;

  // Rate-based career measures (batting/bowling average, strike rate, economy)
  // need a minimum-sample floor to mean anything, which doesn't translate to
  // a single innings/spell — so they're leaderboard-only.
  const measures = RQ_MEASURES[cat].filter(m => view === 'leaderboard' || !(m.needsMin || m.leaderboardOnly));
  const was = sel.value;
  sel.innerHTML = measures.map(m => `<option value="${m.key}">${m.label}</option>`).join('');
  if (measures.some(m => m.key === was)) sel.value = was;      // keep the measure when it still applies (e.g. on to Every innings)
  sel.onchange = sqToggleMinField;

  // Position filter only makes sense for batting
  const posWrap = document.getElementById('sq-posWrap');
  if (posWrap) posWrap.style.display = cat === 'batting' ? '' : 'none';
  const wkWrap = document.getElementById('sq-wicketWrap');
  if (wkWrap) wkWrap.style.display = cat === 'partnerships' ? '' : 'none';

  // Group-by only applies to the leaderboard view
  const groupWrap = document.getElementById('sq-groupbywrap');
  if (groupWrap) groupWrap.style.display = view === 'leaderboard' ? '' : 'none';

  sqToggleMinField();
}

function sqToggleMinField() {
  const catEl = document.getElementById('sq-category');
  const viewEl = document.getElementById('sq-view');
  const measureEl = document.getElementById('sq-measure');
  const wrap = document.getElementById('sq-minwrap');
  const label = document.getElementById('sq-minlabel');
  if (!catEl || !viewEl || !measureEl || !wrap) return;
  const cat = catEl.value || 'batting';
  const view = viewEl.value || 'leaderboard';
  const measure = RQ_MEASURES[cat] && RQ_MEASURES[cat].find(m => m.key === measureEl.value);
  if (!measure) { wrap.style.display = 'none'; return; }

  if (view === 'leaderboard') {
    wrap.style.display = measure.needsMin ? '' : 'none';
    const minEl = document.getElementById('sq-min');
    if (measure.needsMin && minEl && !String(minEl.value).trim()) minEl.value = 10;
    if (label) label.textContent = sqMinUnit() ? 'Min ' + sqMinUnit() : (cat === 'bowling') ? 'Min spells' : (cat === 'partnerships') ? 'Min stands' : 'Min innings';
  } else {
    // Innings/spell list — the same field doubles as a raw threshold filter
    // on the chosen measure's own value (e.g. "Min 50" for Runs).
    const listable = ['sum', 'max'].includes(measure.agg);
    wrap.style.display = listable ? '' : 'none';
    if (label) label.textContent = 'Min value';
  }
}

// "min 100 overs", "min 20 wickets", "min 500 runs": the Ask box notes the unit beside the number. It only holds while the box
// still has that number, so changing the minimum by hand goes back to innings or spells.
function sqMinUnit() { var e = document.getElementById('sq-min'), u = (e && e.dataset.unit || '').split(' '); return u[0] && u[1] === String(e.value) ? u[0] : ''; }

function sqReset() {
  ['sq-player','sq-team','sq-opponent','sq-homeaway','sq-result','sq-innings','sq-position','sq-wicket','sq-yearfrom','sq-yearto'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  document.getElementById('sq-view').value = 'leaderboard';
  document.getElementById('sq-category').value = 'batting';
  document.getElementById('sq-min').value = 10;
  document.getElementById('sq-measure').value = '';    // a reset starts from the first measure, not the one carried over
  sqUpdateOptions();
  document.querySelector('#tblStatQuery tbody').innerHTML = '';
  document.getElementById('sq-thead').innerHTML = '';
  document.querySelector('#tblStatQueryList tbody').innerHTML = '';
  document.getElementById('sq-list-thead').innerHTML = '';
}

// Shared filter step used by both the leaderboard and the list view —
// applies every standard query filter (team, opponent, H/A, result,
// innings, position, year range) to a category's rows.
// WAR as a Stat Query measure — reuses the same per-scope computation as the
// dedicated WAR Leaderboard page, but respects only Team and Year here since
// WAR's replacement-level baselines are computed once per team+season, not
// per innings, so opponent/home-away/innings/position filters don't apply.
function renderStatQueryWar(cat, measure) {
  const teamFilter = document.getElementById('sq-team').value;
  const yearFrom = document.getElementById('sq-yearfrom').value;
  const yearTo = document.getElementById('sq-yearto').value;
  const groupBy = document.getElementById('sq-groupby').value || 'player';

  const allYears = [...new Set(CRICKET_DATA.matches.map(m => m.Date.slice(0,4)))].sort();
  let years;
  if (yearFrom && yearTo) years = allYears.filter(y => y >= yearFrom && y <= yearTo);
  else if (yearFrom) years = allYears.filter(y => y >= yearFrom);
  else if (yearTo) years = allYears.filter(y => y <= yearTo);
  else years = allYears; // no year filter set -> full career, matching "All Time" on the WAR page

  const teams = teamFilter ? [teamFilter] : TEAMS.slice();
  const RPW = getWarRPW();

  function componentValue(perPlayerEntry) {
    if (measure.component === 'total') return (perPlayerEntry.bRAR||0) + (perPlayerEntry.bwRAR||0) + (perPlayerEntry.fRAR||0);
    return perPlayerEntry[measure.component] || 0;
  }

  const warPlayer = ((document.getElementById('sq-player') || {}).value || '').trim();
  let results;
  if (groupBy === 'season') {
    // One row per player and season, NOT summed across years, so the single best season anyone ever had can
    // surface ("highest Batting WAR in a season"). A season is a season: a player's XIs that year are added up.
    const bySeason = {};
    years.forEach(year => {
      teams.forEach(team => {
        const scope = computeWarForScope(year, team);
        Object.keys(scope.perPlayer).forEach(p => {
          const k = p + '—' + year, e = bySeason[k] || (bySeason[k] = { name: p + ' — ' + year, playerOnly: p, v: 0, xis: [] });
          e.v += componentValue(scope.perPlayer[p]); e.xis.push(team);
        });
      });
    });
    results = Object.values(bySeason).map(e => ({ name: e.name, playerOnly: e.playerOnly, value: (e.v / RPW).toFixed(2), count: e.xis.join(', ') }));
  } else {
    // Player: summed across the whole selected year range, matching the WAR Leaderboard page's career/range figures.
    // (WAR is worked out per season, so there is no by-opponent version: the page doesn't offer one.)
    const totals = {}, seasons = {};
    years.forEach(year => {
      teams.forEach(team => {
        const scope = computeWarForScope(year, team);
        Object.keys(scope.perPlayer).forEach(p => {
          totals[p] = (totals[p] || 0) + componentValue(scope.perPlayer[p]);
          (seasons[p] = seasons[p] || new Set()).add(year);
        });
      });
    });
    results = Object.keys(totals).map(p => ({ name: p, playerOnly: p, value: (totals[p] / RPW).toFixed(2), count: seasons[p].size }));
  }
  if (warPlayer) results = results.filter(r => r.playerOnly === warPlayer);   // before the top 25, so anyone can be looked up
  results.sort((x, y) => parseFloat(y.value) - parseFloat(x.value));
  window._SQ_LB_ALL = results;
  results = results.slice(0, 25);
  window._SQ_LB = results;

  const scopeLabel = (teamFilter ? teamFilter + ' XI' : allXisLabel()) + ', ' +
    (groupBy === 'season' ? 'by season' : (yearFrom || yearTo ? (yearFrom||allYears[0]) + '\u2013' + (yearTo||allYears[allYears.length-1]) : 'All Time'));

  document.getElementById('sq-thead').innerHTML =
    `<th>Rank</th><th>${groupBy === 'season' ? 'Player \u2014 Season' : 'Player'}</th><th>${measure.label}</th><th>${groupBy === 'season' ? 'XIs' : 'Seasons'}</th>`;
  document.querySelector('#tblStatQuery tbody').innerHTML =
    `<tr><td colspan="4" style="font-size:.75rem;color:var(--muted);padding:6px 10px;background:var(--surface2)">Showing ${scopeLabel} \u2014 opponent, home/away, innings and position filters don't apply to WAR</td></tr>` +
    (results.map((r, i) => `
    <tr>
      <td>${i+1}</td>
      <td style="cursor:pointer;color:var(--red-text)" onclick="goToPlayer(${_jsArg(r.playerOnly)})">${r.name}</td>
      <td><strong>${r.value}</strong></td>
      <td>${r.count}</td>
    </tr>
  `).join('') || '<tr><td colspan="4" style="text-align:center;color:var(--muted);padding:24px;">No results for this selection</td></tr>');
}

function sqApplyFilters(rows, cat, keepDNB) {   // keepDNB: a did-not-bat still played the game (matches played)
  const team = document.getElementById('sq-team').value;
  const opponent = document.getElementById('sq-opponent').value;
  const homeAway = document.getElementById('sq-homeaway').value;
  const result = document.getElementById('sq-result').value;
  const innings = document.getElementById('sq-innings').value;
  const position = document.getElementById('sq-position') ? document.getElementById('sq-position').value : '';
  const yearFrom = document.getElementById('sq-yearfrom').value;
  const yearTo = document.getElementById('sq-yearto').value;

  if (cat === 'batting' && !keepDNB) rows = rows.filter(r => r.Dismissal !== 'DNB');
  if (team) rows = rows.filter(r => r.Team === team);
  if (opponent) rows = rows.filter(r => r.Opponent === opponent);
  if (homeAway) rows = rows.filter(r => r['Home/Away'] === homeAway);
  if (result) {
    // Fielding (and any other category without its own W/L column) doesn't
    // carry a result on the row itself — look it up from the match record
    // instead of silently excluding every row, which is what happens when
    // r['W/L'] is undefined for an entire category.
    if (!_sqMatchResultLookup) {
      _sqMatchResultLookup = {};
      CRICKET_DATA.matches.forEach(function(m) {
        _sqMatchResultLookup[m.Date + '|' + m.Team + '|' + m.Opponent] = m.Result;
      });
    }
    rows = rows.filter(function(r) {
      var wl = r['W/L'] !== undefined ? r['W/L'] : _sqMatchResultLookup[r.Date + '|' + r.Team + '|' + r.Opponent];
      return wl === result;
    });
  }
  if (innings) rows = rows.filter(r => String(r.Innings) === innings);
  if (cat === 'batting' && position) rows = rows.filter(r => position === 'open' ? (r.Pos >= 1 && r.Pos <= 2) : String(Math.round(r.Pos)) === position);
  const wicket = cat === 'partnerships' ? ((document.getElementById('sq-wicket') || {}).value || '') : '';
  if (wicket) rows = rows.filter(r => String(r.Wicket) === wicket);
  const player = ((document.getElementById('sq-player') || {}).value || '').trim();
  if (player && cat === 'partnerships') rows = rows.filter(r => player.indexOf(' & ') !== -1 ? r.Pair === player : (r.Batter1 === player || r.Batter2 === player));
  else if (player) { const nf = {batting:'Batter', bowling:'Bowler', fielding:'Fielder', appearances:'Player'}[cat]; rows = rows.filter(r => r[nf] === player); }
  if (yearFrom) rows = rows.filter(r => r.Date.slice(0, 4) >= yearFrom);
  if (yearTo) rows = rows.filter(r => r.Date.slice(0, 4) <= yearTo);
  return rows;
}
var _sqMatchResultLookup = null;

// out first ball: no runs, one (really counted) ball, and out
function sqGoldenDuck(r) { return r.Runs === 0 && r.Balls === 1 && realBalls(r) && !['not out','retired not out'].includes((r.Dismissal||'').toLowerCase()); }
function runStatQuery() {
  window._SQ_LOADING = false;                     // only a partnerships run that is waiting for the scorecards sets it again
  const cat = document.getElementById('sq-category').value || 'batting';
  const view = document.getElementById('sq-view').value || 'leaderboard';
  const leaderboardWrap = document.getElementById('sq-leaderboard-wrap');
  const listWrap = document.getElementById('sq-list-wrap');
  leaderboardWrap.style.display = view === 'leaderboard' ? '' : 'none';
  listWrap.style.display = view === 'list' ? '' : 'none';

  if (view === 'leaderboard') runStatQueryLeaderboard(cat);
  else runStatQueryList(cat);
}

// "Fielding" as a category should mean every way a fielder can be involved
// in a dismissal — catches and run-outs live in CRICKET_DATA.fielding, but
// stumpings are recorded separately in CRICKET_DATA.keeping under a
// 'Keeper' field. Build one merged, normalized row set so measures like
// Stumpings and Total Dismissals actually see everything.
var _sqFieldingRowsCache = null;
function getSqFieldingRows() {
  if (_sqFieldingRowsCache) return _sqFieldingRowsCache;
  var fromFielding = CRICKET_DATA.fielding;
  var fromKeeping = CRICKET_DATA.keeping.map(function(r) {
    var copy = Object.assign({}, r);
    copy.Fielder = copy.Keeper; copy.AsKeeper = true;
    delete copy.Keeper;
    return copy;
  });
  _sqFieldingRowsCache = fromFielding.concat(fromKeeping);
  return _sqFieldingRowsCache;
}

// Partnerships as Stat Query rows: the match's home/away, result and innings (1 when Hessle batted first) looked up,
// and the pair named "A & B" in alphabetical order. Stands with "Unsure" or "Extras" as a batter are left out.
var _sqPshipCache = null;
function sqPartnershipRows() {
  var src = CRICKET_DATA.partnerships || [];
  if (_sqPshipCache && _sqPshipCache.src === src) return _sqPshipCache.rows;
  var M = {}; CRICKET_DATA.matches.forEach(function(m) { M[m.Date + '|' + m.Team] = m; });
  var rows = src.filter(function(r) { return r.Batter1 && r.Batter2 && !NOT_PLAYERS.has(r.Batter1) && !NOT_PLAYERS.has(r.Batter2); }).map(function(r) {
    var m = M[r.Date + '|' + r.Team] || {};
    return { Date: r.Date, Team: r.Team, Opponent: r.Opponent || m.Opponent, 'Home/Away': m['Home/Away'], 'W/L': m.Result,
      Innings: m['Bat/Field First'] === 'Bat' ? 1 : 2, Wicket: r.Wicket, Runs: r.Runs || 0, Unbroken: !!r.Unbroken,
      Batter1: r.Batter1, Batter2: r.Batter2, Pair: [r.Batter1, r.Batter2].sort().join(' & ') };
  });
  _sqPshipCache = { src: src, rows: rows };
  return rows;
}

// Matches played: one game per date and XI for every player on the scorecard (batted, did not bat,
// bowled, fielded or kept, or on an old team sheet / abandoned game's team sheet), the same count as the player pages. The filters apply to each part of the scorecard.
// Games each player (or player and season, or player and opponent) played under the current filters: batted, did not
// bat, bowled, fielded, kept, or on an old or abandoned game's team sheet. The same count as the player pages.
function sqGamesPlayed(groupBy) {
  const parts = [['batting', getFiltered(CRICKET_DATA.batting), 'Batter'], ['bowling', getFiltered(CRICKET_DATA.bowling), 'Bowler'],
                 ['fielding', getFiltered(getSqFieldingRows()), 'Fielder'], ['appearances', getFiltered(CRICKET_DATA.appearances || []), 'Player']];
  const games = {};
  parts.forEach(([cat, rows, nameField]) => {
    sqApplyFilters(rows, cat, true).forEach(r => {
      const name = r[nameField];
      if (!name || NOT_PLAYERS.has(name) || !r.Date || !r.Team) return;
      const key = groupBy === 'opponent' ? name + ' \u2014 vs ' + r.Opponent : groupBy === 'season' ? name + ' \u2014 ' + r.Date.slice(0, 4) : name;
      (games[key] = games[key] || new Set()).add(r.Date + '|' + r.Team);
    });
  });
  const out = {}; Object.keys(games).forEach(k => { out[k] = games[k].size; });
  return out;
}

function renderStatQueryGames(measure, groupBy) {
  const parts = [['batting', getFiltered(CRICKET_DATA.batting), 'Batter'], ['bowling', getFiltered(CRICKET_DATA.bowling), 'Bowler'],
                 ['fielding', getFiltered(getSqFieldingRows()), 'Fielder'], ['appearances', getFiltered(CRICKET_DATA.appearances || []), 'Player']];
  const agg = {};
  parts.forEach(([cat, rows, nameField]) => {
    sqApplyFilters(rows, cat, true).forEach(r => {
      const name = r[nameField];
      if (!name || NOT_PLAYERS.has(name) || !r.Date || !r.Team) return;
      const key = groupBy === 'opponent' ? name + ' \u2014 vs ' + r.Opponent : groupBy === 'season' ? name + ' \u2014 ' + r.Date.slice(0, 4) : name;
      const a = agg[key] || (agg[key] = { games: new Set(), seasons: new Set() });
      a.games.add(r.Date + '|' + r.Team); a.seasons.add(r.Date.slice(0, 4));
    });
  });
  const all = Object.entries(agg).map(([name, a]) => ({ name, value: a.games.size, count: a.seasons.size }))
    .sort((x, y) => y.value - x.value || x.name.localeCompare(y.name));
  window._SQ_LB_ALL = all;
  const results = all.slice(0, 25);
  window._SQ_LB = results;
  const groupLabel = groupBy === 'opponent' ? 'Player \u2014 Opponent' : groupBy === 'season' ? 'Player \u2014 Season' : 'Player';
  document.getElementById('sq-thead').innerHTML = `<th>Rank</th><th>${groupLabel}</th><th>${measure.label}</th><th>Seasons</th>`;
  document.querySelector('#tblStatQuery tbody').innerHTML = results.map((r, i) => `
    <tr>
      <td>${i+1}</td>
      <td style="cursor:pointer;color:var(--red-text)" onclick="goToPlayer(${_jsArg(r.name.split(' \u2014')[0])})">${r.name}</td>
      <td><strong>${r.value}</strong></td>
      <td>${r.count}</td>
    </tr>
  `).join('') || '<tr><td colspan="4" style="text-align:center;color:var(--muted);padding:24px;">No results for this combination</td></tr>';
}

function runStatQueryLeaderboard(cat) {
  const measureKey = document.getElementById('sq-measure').value;
  const groupBy = document.getElementById('sq-groupby').value || 'player';
  const minInnings = parseInt(document.getElementById('sq-min').value, 10) || 1, minUnit = sqMinUnit();
  if (!RQ_MEASURES[cat]) return;
  const measure = RQ_MEASURES[cat].find(m => m.key === measureKey) || RQ_MEASURES[cat][0];
  if (!measure) return;

  // WAR is a season-level aggregate, not a per-innings stat — it can't be
  // built from the same row-by-row loop as everything else here, since its
  // replacement-level baselines depend on the whole team+season, not
  // individual records. Only Team and Year filters apply to it; opponent,
  // home/away, innings and position are meaningless for a value computed
  // once per season.
  if (measure.agg === 'war') {
    renderStatQueryWar(cat, measure);
    return;
  }
  if (measure.agg === 'games') {
    renderStatQueryGames(measure, groupBy);
    return;
  }
  // partnerships come with the scorecard detail, which loads after the page: ask for it, and the page redraws when it lands
  window._SQ_LOADING = cat === 'partnerships' && !DETAIL_READY;
  if (window._SQ_LOADING) {
    window._SQ_LB = []; window._SQ_LB_ALL = [];
    document.getElementById('sq-thead').innerHTML = '<th>Rank</th><th>Pair</th><th>' + measure.label + '</th><th>Stands</th>';
    document.querySelector('#tblStatQuery tbody').innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--muted);padding:24px;">Loading scorecards\u2026</td></tr>';
    if (typeof _loadDetailData === 'function') _loadDetailData();
    return;
  }

  const dataMap = {
    batting: getFiltered(CRICKET_DATA.batting),
    bowling: getFiltered(CRICKET_DATA.bowling),
    fielding: getFiltered(getSqFieldingRows()),
    partnerships: cat === 'partnerships' ? getFiltered(sqPartnershipRows()) : []
  };
  const nameField = {batting:'Batter', bowling:'Bowler', fielding:'Fielder', partnerships:'Pair'}[cat];

  let rows = sqApplyFilters(dataMap[cat], cat);

  const groupKeyFn = groupBy === 'opponent'
    ? (r) => r[nameField] + ' \u2014 vs ' + r.Opponent
    : groupBy === 'season'
    ? (r) => r[nameField] + ' \u2014 ' + r.Date.slice(0, 4)
    : (r) => r[nameField];

  if (measure.realBalls) rows = rows.filter(realBalls);
  if (measure.keeper) rows = rows.filter(r => r.AsKeeper);
  const agg = {};
  rows.forEach(r => {
    if (measure.agg === 'strikerate' && !realBalls(r)) return;   // the minimum and the count are innings with balls recorded
    const key = groupKeyFn(r);
    if (!agg[key]) agg[key] = {value:0, best:null, count:0, runsSum:0, ballsSum:0, outsSum:0, wktsSum:0, ballsBowledSum:0, maxUn:false, size:0};
    const a = agg[key];
    a.count++;
    a.size += minUnit === 'overs' ? oversToBalls(r.Overs) / 6 : minUnit === 'wickets' ? (r.Wickets || 0) : minUnit === 'runs' ? (r.Runs || 0) : 1;
    if (measure.agg === 'sum') {
      // "Overs Bowled" needs base-6 ball arithmetic, not a raw decimal sum —
      // see oversToBalls/ballsToOvers for why (4.3 + 3.4 must be 8.1, not 7.7).
      if (measure.field === 'Overs') a.ballsBowledSum += oversToBalls(r.Overs);
      else a.value += (r[measure.field] || 0);
    } else if (measure.agg === 'count') {
      a.value++;
    } else if (measure.agg === 'threshold') {
      if ((r[measure.field]||0) >= measure.min) a.value++;
    } else if (measure.agg === 'duck') {
      if (r.Runs === 0 && !['not out','retired not out'].includes((r.Dismissal||'').toLowerCase())) a.value++;
    } else if (measure.agg === 'goldenduck') {
      if (sqGoldenDuck(r)) a.value++;
    } else if (measure.agg === 'dismissal') {
      if (r.Dismissal === measure.match || (measure.key === 'notout' && wasNotOut(r))) a.value++;
    } else if (measure.agg === 'max') {
      if ((r[measure.field]||0) > a.value || (cat === 'partnerships' && (r[measure.field]||0) === a.value && r.Unbroken)) { a.value = r[measure.field]; a.maxUn = !!r.Unbroken; }
    } else if (measure.agg === 'bestbowl') {
      const w = r.Wickets||0, ru = r.Runs||0;
      if (!a.best || w > a.best.w || (w === a.best.w && ru < a.best.r)) {
        a.best = {w, r: ru};
        a.value = w + '/' + ru;
      }
    } else if (measure.agg === 'strikerate') {
      // Only innings with balls recorded — otherwise runs get counted without their balls and SR inflates
      if (realBalls(r)) { a.runsSum += (r.Runs || 0); a.ballsSum += r.Balls; }
    } else if (measure.agg === 'battingavg') {
      a.runsSum += (r.Runs || 0);
      if (!['not out','retired not out'].includes((r.Dismissal||'').toLowerCase())) a.outsSum++;
    } else if (measure.agg === 'economy') {
      a.runsSum += (r.Runs || 0);
      a.ballsBowledSum += oversToBalls(r.Overs);
    } else if (measure.agg === 'bowlingavg') {
      a.runsSum += (r.Runs || 0);
      a.wktsSum += (r.Wickets || 0);
    } else if (measure.agg === 'standavg') {
      // average stand: runs over the stands that ended (an unbroken one adds its runs but isn't a completed stand)
      a.runsSum += (r.Runs || 0);
      if (!r.Unbroken) a.outsSum++;
    }
  });

  // Finalise rate-based and ball-summed measures, applying the minimum floor
  Object.keys(agg).forEach(key => {
    const a = agg[key];
    if (measure.field === 'Overs' && measure.agg === 'sum') { a.value = ballsToOvers(a.ballsBowledSum); return; }
    if (measure.agg === 'max' && a.maxUn) { a.value = a.value + '*'; return; }
    if (!['strikerate','battingavg','economy','bowlingavg','standavg'].includes(measure.agg)) return;
    if (a.size < minInnings - 1e-9) { a.value = null; return; }
    if (measure.agg === 'strikerate') a.value = a.ballsSum > 0 ? parseFloat((a.runsSum / a.ballsSum * 100).toFixed(1)) : null;
    else if (measure.agg === 'battingavg') a.value = a.outsSum > 0 ? parseFloat((a.runsSum / a.outsSum).toFixed(1)) : null;
    else if (measure.agg === 'economy') { const trueOvers = a.ballsBowledSum/6; a.value = trueOvers > 0 ? parseFloat((a.runsSum / trueOvers).toFixed(2)) : null; }
    else if (measure.agg === 'bowlingavg') a.value = a.wktsSum > 0 ? parseFloat((a.runsSum / a.wktsSum).toFixed(1)) : null;
    else if (measure.agg === 'standavg') a.value = a.outsSum > 0 ? parseFloat((a.runsSum / a.outsSum).toFixed(1)) : null;
  });

  // fielding: per game, counting every game played (as the player pages do), not only the games a catch was taken in
  const gamesPlayedMap = cat === 'fielding' ? sqGamesPlayed(groupBy) : null;

  let results = Object.entries(agg)
    .map(([name, a]) => ({
      name,
      value: a.value,
      count: (gamesPlayedMap && gamesPlayedMap[name] !== undefined) ? gamesPlayedMap[name] : a.count
    }))
    .filter(r => r.value !== null && r.value !== undefined)
    // golden ducks: nobody with none (in a season filter most players have none); a chosen player keeps his zero seasons
    .filter(r => measure.agg !== 'goldenduck' || r.value > 0 || !!(document.getElementById('sq-player') || {}).value);

  if (measure.agg === 'bestbowl') {
    results.sort((x,y) => {
      const [xw,xr] = String(x.value).split('/').map(Number);
      const [yw,yr] = String(y.value).split('/').map(Number);
      return yw - xw || xr - yr;
    });
  } else if (measure.agg === 'economy' || measure.agg === 'bowlingavg') {
    results.sort((x,y) => (parseFloat(x.value)||9999) - (parseFloat(y.value)||9999));
  } else {
    results.sort((x,y) => (parseFloat(y.value)||0) - (parseFloat(x.value)||0));
  }
  window._SQ_LB_ALL = results;
  results = results.slice(0, 25);
  window._SQ_LB = results;

  let countLabel;
  if (cat === 'partnerships') countLabel = 'Stands';
  else if (measure.needsMin) countLabel = (cat === 'bowling') ? 'Spells' : 'Innings';
  else if (cat === 'fielding') countLabel = 'Games';
  else if (cat === 'bowling') countLabel = 'Spells';
  else countLabel = 'Innings';
  const who = cat === 'partnerships' ? 'Pair' : 'Player';
  const groupLabel = groupBy === 'opponent' ? who + ' \u2014 Opponent' : groupBy === 'season' ? who + ' \u2014 Season' : who;
  document.getElementById('sq-thead').innerHTML =
    `<th>Rank</th><th>${groupLabel}</th><th>${measure.label}</th><th>${countLabel}</th>`;

  document.querySelector('#tblStatQuery tbody').innerHTML = results.map((r, i) => `
    <tr>
      <td>${i+1}</td>
      <td style="cursor:pointer;color:var(--red-text)" onclick="goToPlayer(${_jsArg(r.name.split(' \u2014')[0])})">${r.name}</td>
      <td><strong>${r.value}</strong></td>
      <td>${r.count}</td>
    </tr>
  `).join('') || '<tr><td colspan="4" style="text-align:center;color:var(--muted);padding:24px;">No results for this combination</td></tr>';
}

function runStatQueryList(cat) {
  const measureKey = document.getElementById('sq-measure').value;
  const minVal = parseFloat(document.getElementById('sq-min').value);
  if (!RQ_MEASURES[cat]) return;
  const measure = RQ_MEASURES[cat].find(m => m.key === measureKey) || RQ_MEASURES[cat][0];
  if (!measure) return;

  // WAR has no individual match-level record to list — it's one number per
  // player per season, not an event that happened in a specific innings.
  if (measure.agg === 'war') {
    document.getElementById('sq-list-thead').innerHTML = '<th>WAR is a season total, not a per-match event</th>';
    document.querySelector('#tblStatQueryList tbody').innerHTML =
      '<tr><td style="text-align:center;color:var(--muted);padding:24px;">Switch to Leaderboard view to see WAR \u2014 there\'s no individual match record to list for a season-level stat.</td></tr>';
    return;
  }

  window._SQ_LOADING = cat === 'partnerships' && !DETAIL_READY;
  if (window._SQ_LOADING) { window._SQ_LIST = { cat: cat, rows: [] }; if (typeof _loadDetailData === 'function') _loadDetailData(); return; }
  const dataMap = {
    batting: getFiltered(CRICKET_DATA.batting),
    bowling: getFiltered(CRICKET_DATA.bowling),
    fielding: getFiltered(getSqFieldingRows()),
    partnerships: cat === 'partnerships' ? getFiltered(sqPartnershipRows()) : []
  };
  let rows = sqApplyFilters(dataMap[cat], cat);

  // Apply the measure's own criterion to select which individual rows qualify
  if (measure.realBalls) rows = rows.filter(realBalls);
  if (measure.keeper) rows = rows.filter(r => r.AsKeeper);
  if (measure.agg === 'goldenduck') {
    rows = rows.filter(sqGoldenDuck);
  } else if (measure.agg === 'threshold') {
    rows = rows.filter(r => (r[measure.field]||0) >= measure.min);
  } else if (measure.agg === 'duck') {
    rows = rows.filter(r => r.Runs === 0 && !['not out','retired not out'].includes((r.Dismissal||'').toLowerCase()));
  } else if (measure.agg === 'dismissal') {
    rows = rows.filter(r => r.Dismissal === measure.match || (measure.key === 'notout' && wasNotOut(r)));
  } else if ((measure.agg === 'sum' || measure.agg === 'max') && !isNaN(minVal) && minVal > 0) {
    rows = rows.filter(r => (r[measure.field]||0) >= minVal);
  }

  // Sort
  if (measure.agg === 'bestbowl') {
    rows = [...rows].sort((a,b) => (b.Wickets||0)-(a.Wickets||0) || (a.Runs||0)-(b.Runs||0));
  } else if (measure.field) {
    rows = [...rows].sort((a,b) => (b[measure.field]||0)-(a[measure.field]||0));
  } else {
    rows = [...rows].sort((a,b) => a.Date < b.Date ? 1 : -1);
  }
  rows = rows.slice(0, 100);
  window._SQ_LIST = { cat: cat, rows: rows };

  var thead, tbody = document.querySelector('#tblStatQueryList tbody');
  if (cat === 'batting') {
    document.getElementById('sq-list-thead').innerHTML =
      '<th>Date</th><th>Team</th><th>Player</th><th>Opponent</th><th>Pos</th><th>Runs</th><th>Balls</th><th>SR</th><th>Dismissal</th><th>Result</th>';
    tbody.innerHTML = rows.map(r => `<tr>
      <td>${r.Date}</td><td><span class="badge badge-${xiClass(r.Team)}">${r.Team}</span></td>
      <td style="cursor:pointer;color:var(--red-text)" onclick="goToPlayer(${_jsArg(r.Batter)})">${r.Batter}</td>
      <td>${r.Opponent}</td><td>${r.Pos||'-'}</td>
      <td class="highlight">${r.Runs}${wasNotOut(r)?'*':''}</td>
      <td>${r.Balls||'-'}</td><td>${typeof r.SR==='number'?r.SR.toFixed(1):'-'}</td>
      <td>${r.Dismissal}</td><td><span class="badge badge-${r['W/L']==='W'?'w':'l'}">${r['W/L']}</span></td>
    </tr>`).join('') || '<tr><td colspan="10" style="text-align:center;color:var(--muted);padding:24px;">No results for this combination</td></tr>';
  } else if (cat === 'bowling') {
    document.getElementById('sq-list-thead').innerHTML =
      '<th>Date</th><th>Team</th><th>Player</th><th>Opponent</th><th>Overs</th><th>Runs</th><th>Wickets</th><th>Econ</th><th>Result</th>';
    tbody.innerHTML = rows.map(r => `<tr>
      <td>${r.Date}</td><td><span class="badge badge-${xiClass(r.Team)}">${r.Team}</span></td>
      <td style="cursor:pointer;color:var(--red-text)" onclick="goToPlayer(${_jsArg(r.Bowler)})">${r.Bowler}</td>
      <td>${r.Opponent}</td><td>${r.Overs}</td><td>${r.Runs||0}</td>
      <td class="highlight">${r.Wickets||0}</td><td>${typeof r.Economy==='number'?r.Economy.toFixed(2):'-'}</td>
      <td><span class="badge badge-${r['W/L']==='W'?'w':'l'}">${r['W/L']}</span></td>
    </tr>`).join('') || '<tr><td colspan="9" style="text-align:center;color:var(--muted);padding:24px;">No results for this combination</td></tr>';
  } else {
    document.getElementById('sq-list-thead').innerHTML =
      '<th>Date</th><th>Team</th><th>Player</th><th>Opponent</th><th>Dismissal</th><th>Bowler</th><th>Result</th>';
    tbody.innerHTML = rows.map(r => {
      const m = CRICKET_DATA.matches.find(mm => mm.Date === r.Date && mm.Team === r.Team && mm.Opponent === r.Opponent);
      const res = m ? m.Result : null;
      const resBadge = res ? '<span class="badge badge-' + (res==='W'?'w':'l') + '">' + res + '</span>' : '-';
      return '<tr>' +
        '<td>' + r.Date + '</td><td><span class="badge badge-' + xiClass(r.Team) + '">' + r.Team + '</span></td>' +
        '<td style="cursor:pointer;color:var(--red-text)" onclick="goToPlayer(' + _jsArg(r.Fielder) + ')">' + _esc(r.Fielder) + '</td>' +
        '<td>' + r.Opponent + '</td><td>' + r.Dismissal + '</td><td>' + (r.Bowler||'-') + '</td>' +
        '<td>' + resBadge + '</td>' +
      '</tr>';
    }).join('') || '<tr><td colspan="7" style="text-align:center;color:var(--muted);padding:24px;">No results for this combination</td></tr>';
  }
}






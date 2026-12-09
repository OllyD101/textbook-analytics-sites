// ============================================================
// BEST XI
// ============================================================
function computeImpact(player, batRows, bowlRows, fldRows, kpRows, motmList, matchCount) {
  // Batting impact
  const batInns = batRows.filter(r=>typeof r.Runs==='number'&&r.Dismissal!=='DNB');
  const batRuns = batInns.reduce((s,r)=>s+r.Runs,0);
  const batDism = batInns.filter(r=>!['not out','retired not out'].includes((r.Dismissal||'').toLowerCase())).length;
  const batAvg = batDism>0 ? batRuns/batDism : batRuns>0 ? batRuns : 0;
  const batInnings = batInns.length;
  // Milestone bonus
  const fifties = batInns.filter(r=>r.Runs>=50&&r.Runs<100).length;
  const hundreds = batInns.filter(r=>r.Runs>=100).length;
  const batScore = (batAvg * Math.min(batInnings,20)/20) + (fifties*2) + (hundreds*5) + (batRuns/50);

  // Bowling impact
  const wkts = bowlRows.reduce((s,r)=>s+(r.Wickets||0),0);
  const bowlRuns = bowlRows.reduce((s,r)=>s+(r.Runs||0),0);
  const bowlOvers = bowlRows.reduce((s,r)=>s+(r.Overs||0),0);
  const bowlAvg = wkts>0 ? bowlRuns/wkts : 999;
  const econ = bowlOvers>0 ? bowlRuns/bowlOvers : 10;
  const fiveWkts = bowlRows.filter(r=>(r.Wickets||0)>=5).length;
  const bowlScore = (wkts * (bowlOvers>0?Math.max(0,(6-econ)):0)) + (wkts*2) + (fiveWkts*5) + Math.max(0,(30-bowlAvg));

  // Fielding impact
  const catches = fldRows.filter(r=>(r.Dismissal||'').toLowerCase()==='caught').length
    + kpRows.filter(r=>(r.Dismissal||'').toLowerCase()==='caught').length;
  const stumpings = kpRows.filter(r=>(r.Dismissal||'').toLowerCase()==='stumping').length;
  const runouts = fldRows.filter(r=>(r.Dismissal||'').toLowerCase()==='run out').length;
  const fieldScore = catches*1.5 + stumpings*2 + runouts*2;

  // MoTM bonus
  const motmScore = motmList.filter(r=>r.MOTM===player).length * 3;

  const total = batScore + bowlScore + fieldScore + motmScore;
  return {
    player, total: Math.round(total*10)/10,
    batAvg: batDism>0?(batRuns/batDism).toFixed(1):'—', runs:batRuns, innings:batInnings,
    wickets:wkts, bowlAvg:wkts>0?(bowlRuns/wkts).toFixed(1):'—',
    econ:bowlOvers>0?(bowlRuns/bowlOvers).toFixed(2):'—',
    field:catches+stumpings+runouts, motm:motmList.filter(r=>r.MOTM===player).length,
    matchCount, batScore:Math.round(batScore*10)/10, bowlScore:Math.round(bowlScore*10)/10,
    fieldScore:Math.round(fieldScore*10)/10, role: wkts>batInnings?'Bowler':batInnings>wkts?'Batter':'All-Rounder'
  };
}

// ============================================================
// TEAM PICKER — tick who's available, get a balanced XI to send round
// ============================================================
// Ratings come from the last two seasons on record (the most recent counts double), with stats from a lower XI
// counting for a little less when picking a higher one. A side is a keeper, the five best bowling options and the
// five best batters left; the batting order follows where each player usually bats.
var TP = { xi: '1st', avail: new Set(), availByXI: {}, dropped: new Set(), squad: [], byName: {}, team: [], reserves: [], years: [] };
var TP_LEVEL = { '1st': 1, '2nd': 0.82, '3rd': 0.68 };

function tpBuildSquad() {
  var years = [...new Set(CRICKET_DATA.matches.map(function(m) { return m.Date.slice(0, 4); }))].sort();
  var ly = years[years.length - 1], py = years[years.length - 2];
  TP.years = [py, ly].filter(Boolean);
  var weight = function(r) { return r.Date.slice(0, 4) === ly ? 1 : r.Date.slice(0, 4) === py ? 0.5 : 0; };
  var lvl = function(r) { return Math.min(1.15, (TP_LEVEL[r.Team] || 0.6) / (TP_LEVEL[TP.xi] || 1)); };
  var P = {};
  var get = function(n) { return P[n] || (P[n] = { name: n, dates: {}, xiGames: {}, inns: 0, runs: 0, outs: 0, balls: 0, wkts: 0, conc: 0, ct: 0, kpDates: {}, pos: [], ly: { runs: 0, inns: 0, outs: 0, wkts: 0, conc: 0, balls: 0 } }); };
  var notPlayer = function(n) { return !n || NOT_PLAYERS.has(n); };
  CRICKET_DATA.batting.forEach(function(r) {
    var w = weight(r); if (!w || notPlayer(r.Batter)) return;
    var v = get(r.Batter), k = lvl(r);
    v.dates[r.Date] = w; v.xiGames[r.Team] = (v.xiGames[r.Team] || 0) + (r.Date.slice(0, 4) === ly ? 1 : 0);
    if (r.Dismissal === 'DNB' || typeof r.Runs !== 'number') return;
    var out = !/not out/i.test(r.Dismissal || '');
    v.inns += w; v.runs += w * k * r.Runs; v.outs += w * (out ? 1 : 0);
    if (typeof r.Pos === 'number') v.pos.push({ pos: r.Pos, w: w });
    if (r.Date.slice(0, 4) === ly) { v.ly.runs += r.Runs; v.ly.inns++; v.ly.outs += out ? 1 : 0; }
  });
  CRICKET_DATA.bowling.forEach(function(r) {
    var w = weight(r); if (!w || notPlayer(r.Bowler)) return;
    var v = get(r.Bowler), k = lvl(r), b = oversToBalls(r.Overs || 0);
    v.dates[r.Date] = w; v.balls += w * b; v.wkts += w * k * (r.Wickets || 0); v.conc += w * (r.Runs || 0) / k;
    if (r.Date.slice(0, 4) === ly) { v.ly.wkts += r.Wickets || 0; v.ly.conc += r.Runs || 0; v.ly.balls += b; }
  });
  CRICKET_DATA.fielding.forEach(function(r) { var w = weight(r); if (w && !notPlayer(r.Fielder)) { var v = get(r.Fielder); v.dates[r.Date] = w; v.ct += w; } });
  CRICKET_DATA.keeping.forEach(function(r) { var w = weight(r); if (w && !notPlayer(r.Keeper)) { var v = get(r.Keeper); v.dates[r.Date] = w; v.kpDates[r.Date] = 1; v.ct += w; } });
  TP.squad = Object.values(P).map(function(v) {
    var g = Object.values(v.dates).reduce(function(a, b) { return a + b; }, 0);
    var shrink = g / (g + 3);                                  // one good game doesn't make a regular
    var perInn = v.inns ? v.runs / v.inns : 0;
    var oversPG = g ? v.balls / 6 / g : 0, econ = v.balls ? v.conc / (v.balls / 6) : 9;
    v.bowls = oversPG >= 2.5 && v.balls >= 60;                 // a genuine bowling option, not an occasional over
    v.keeper = Object.keys(v.kpDates).length >= 2;
    v.bat = perInn * shrink;
    v.bowl = v.bowls ? ((v.wkts / g) * 16 + Math.max(0, 6.5 - econ) * 3) * shrink : 0;
    v.field = (v.ct / Math.max(g, 1)) * 5 * shrink;
    v.score = v.bat + v.bowl + v.field;
    var pw = v.pos.reduce(function(a, x) { return a + x.w; }, 0);
    v.usualPos = pw ? v.pos.reduce(function(a, x) { return a + x.pos * x.w; }, 0) / pw : 99;
    v.play = v.bowls ? (v.bat >= 14 ? 'ar' : 'bowl') : 'bat';   // what they do apart from keeping
    v.role = v.keeper ? 'wk' : v.play;
    v.lyGames = Object.keys(v.dates).filter(function(d) { return d.slice(0, 4) === ly; }).length;
    v.home = Object.keys(v.xiGames).sort(function(a, b) { return v.xiGames[b] - v.xiGames[a]; })[0] || '';
    v.forXI = v.xiGames[TP.xi] || 0;
    return v;
  }).sort(function(a, b) { return b.forXI - a.forXI || b.lyGames - a.lyGames || a.name.localeCompare(b.name); });
  TP.byName = {}; TP.squad.forEach(function(v) { TP.byName[v.name] = v; });
}

function tpLine(v) {   // a short summary of the most recent season
  var y = TP.years[TP.years.length - 1], bits = [];
  if (v.ly.inns) bits.push(v.ly.runs + ' runs' + (v.ly.outs ? ' @ ' + (v.ly.runs / v.ly.outs).toFixed(1) : ''));
  if (v.ly.balls >= 36) bits.push(v.ly.wkts + (v.ly.wkts === 1 ? ' wkt' : ' wkts') + (v.ly.wkts ? ' @ ' + (v.ly.conc / v.ly.wkts).toFixed(1) : ''));
  return bits.length ? y + ': ' + bits.join(', ') : (v.lyGames ? y + ': ' + v.lyGames + ' games' : 'Played in ' + TP.years[0]);
}
var TP_ROLE = { wk: 'WK', bowl: 'BOWL', ar: 'AR', bat: 'BAT' };

function tpPick() {
  var pool = TP.squad.filter(function(v) { return TP.avail.has(v.name) && !TP.dropped.has(v.name); });
  var team = [], take = function(v) { if (v && team.indexOf(v) < 0 && team.length < 11) team.push(v); };
  var keeper = pool.filter(function(v) { return v.keeper; }).sort(function(a, b) { return (b.bat + b.field) - (a.bat + a.field); })[0];
  take(keeper); TP.keeper = keeper ? keeper.name : '';
  pool.filter(function(v) { return v.bowls; }).sort(function(a, b) { return b.bowl - a.bowl; }).slice(0, 5).forEach(take);   // five bowling options
  pool.slice().sort(function(a, b) { return b.bat - a.bat; }).forEach(take);                                                  // then the best batters
  pool.slice().sort(function(a, b) { return b.score - a.score; }).forEach(take);                                              // short on batters: anyone
  team.sort(function(a, b) { return a.usualPos - b.usualPos || b.bat - a.bat; });
  TP.team = team;
  TP.reserves = pool.filter(function(v) { return team.indexOf(v) < 0; }).sort(function(a, b) { return b.score - a.score; }).slice(0, 3);
  team.forEach(function(v) { v.shown = v.name === TP.keeper ? 'wk' : v.play; });
}

function tpSave() {
  try {
    TP.availByXI[TP.xi] = [...TP.avail];
    localStorage.setItem('hessle-team-picker', JSON.stringify({ xi: TP.xi, availByXI: TP.availByXI, opp: document.getElementById('tpOpp').value,
      date: document.getElementById('tpDate').value, capt: document.getElementById('tpCapt').value }));
  } catch (e) {}
}
function tpLoad() {
  try { return JSON.parse(localStorage.getItem('hessle-team-picker') || 'null'); } catch (e) { return null; }
}

function renderTeamPicker() {
  if (!TP.ready) {
    var sel = document.getElementById('tpXI');
    sel.innerHTML = TEAMS.map(function(t) { return '<option value="' + t + '">' + t + ' XI</option>'; }).join('');
    var saved = tpLoad();
    if (saved && TEAMS.indexOf(saved.xi) >= 0) TP.xi = saved.xi;
    sel.value = TP.xi;
    tpBuildSquad();
    TP.availByXI = (saved && saved.availByXI) || {};
    tpUseXI();
    if (saved) { document.getElementById('tpOpp').value = saved.opp || ''; document.getElementById('tpDate').value = saved.date || ''; TP.capt = saved.capt || ''; }
    TP.ready = true;
  }
  tpRenderSquad(); tpRenderTeam();
}
function tpUseXI() {   // each XI keeps its own availability; first time, its regulars are ticked
  TP.avail = new Set((TP.availByXI[TP.xi] || []).filter(function(n) { return TP.byName[n]; }));
  if (!TP.availByXI[TP.xi]) tpTickRegulars(true);
}
function tpChangeXI() {
  TP.availByXI[TP.xi] = [...TP.avail];
  TP.xi = document.getElementById('tpXI').value; TP.dropped.clear();
  tpBuildSquad(); tpUseXI(); tpSave(); tpRenderSquad(); tpRenderTeam();
}
function tpTickRegulars(quiet) {   // anyone who played at least 3 games for this XI in the most recent season
  TP.squad.forEach(function(v) { if (v.forXI >= 3) TP.avail.add(v.name); });
  TP.dropped.clear();
  if (!quiet) { tpSave(); tpRenderSquad(); tpRenderTeam(); }
}
function tpClear() { TP.avail.clear(); TP.dropped.clear(); tpSave(); tpRenderSquad(); tpRenderTeam(); }
function tpToggle(name, on) { if (on) TP.avail.add(name); else TP.avail.delete(name); TP.dropped.delete(name); tpSave(); tpRenderTeam(); tpCount(); }
function tpDrop(name) { TP.dropped.add(name); tpRenderTeam(); }
function tpCount() {
  var n = TP.squad.filter(function(v) { return TP.avail.has(v.name); }).length;
  document.getElementById('tpCount').textContent = n + ' of ' + TP.squad.length + ' ticked as available';
}

function tpRenderSquad() {
  var q = (document.getElementById('tpSearch').value || '').toLowerCase();
  var rows = TP.squad.filter(function(v) { return !q || v.name.toLowerCase().indexOf(q) >= 0; });
  document.getElementById('tpSquad').innerHTML = rows.map(function(v) {
    var id = 'tpp_' + v.name.replace(/[^A-Za-z0-9]/g, '_');
    return '<label class="tp-row" for="' + id + '"><input type="checkbox" id="' + id + '" data-name="' + _esc(v.name) + '"' + (TP.avail.has(v.name) ? ' checked' : '') + '>' +
      '<span><span class="tp-name">' + _esc(v.name) + '</span><br><span class="tp-meta">' + (v.forXI ? v.forXI + ' games for the ' + TP.xi + ' XI last season' : v.home ? 'Mostly ' + v.home + ' XI' : '') + ' · ' + _esc(tpLine(v)) + '</span></span>' +
      '<span class="tp-role ' + v.role + '">' + TP_ROLE[v.role] + '</span></label>';
  }).join('') || '<div class="tp-empty">No players match that name.</div>';
  document.querySelectorAll('#tpSquad input').forEach(function(cb) { cb.addEventListener('change', function() { tpToggle(cb.dataset.name, cb.checked); }); });
  tpCount();
}

function tpRenderTeam() {
  tpPick();
  var t = TP.team, bowlOpts = t.filter(function(v) { return v.bowls; }).length, keeper = !!TP.keeper;
  var warn = [];
  if (t.length && t.length < 11) warn.push('Only ' + t.length + ' available, so you need ' + (11 - t.length) + ' more to make a full side.');
  if (t.length && !keeper) warn.push('No regular wicketkeeper is available.');
  if (t.length && bowlOpts < 5) warn.push('Only ' + bowlOpts + ' regular bowling option' + (bowlOpts === 1 ? '' : 's') + ': you may be short of overs.');
  document.getElementById('tpWarnings').innerHTML = warn.map(function(w) { return '<div class="tp-warn">' + w + '</div>'; }).join('');
  document.getElementById('tpBasis').textContent = 'Based on ' + TP.years.join(' and ') + ' · ' + bowlOpts + ' bowling options';
  var capt = document.getElementById('tpCapt'), cv = TP.capt !== undefined ? TP.capt : capt.value; TP.capt = undefined;
  capt.innerHTML = '<option value="">None</option>' + t.map(function(v) { return '<option>' + _esc(v.name) + '</option>'; }).join('');
  capt.value = t.some(function(v) { return v.name === cv; }) ? cv : '';
  document.getElementById('tpTeam').innerHTML = t.length ? t.map(function(v) {
    return '<li><span><span class="tp-name">' + _esc(v.name) + (capt.value === v.name ? ' (c)' : '') + (v.name === TP.keeper ? ' (wk)' : '') + '</span><br><span class="tp-meta">' + _esc(tpLine(v)) + '</span></span>' +
      '<span class="tp-role ' + v.shown + '">' + TP_ROLE[v.shown] + '</span>' +
      '<button type="button" class="tp-drop" title="Leave out" aria-label="Leave out ' + _esc(v.name) + '" data-name="' + _esc(v.name) + '">✕</button></li>';
  }).join('') : '<li class="tp-empty" style="display:block">Tick the players who are available and the side appears here.</li>';
  document.querySelectorAll('#tpTeam .tp-drop').forEach(function(b) { b.addEventListener('click', function() { tpDrop(b.dataset.name); }); });
  var dropped = [...TP.dropped].filter(function(n) { return TP.avail.has(n); });
  document.getElementById('tpReserves').innerHTML = (TP.reserves.length ? 'Reserves: ' + TP.reserves.map(function(v) { return _esc(v.name); }).join(', ') : '') +
    (dropped.length ? (TP.reserves.length ? ' · ' : '') + 'Left out: ' + dropped.map(_esc).join(', ') + ' <button type="button" class="tp-btn tp-btn-quiet" onclick="TP.dropped.clear();tpRenderTeam()">Restore</button>' : '');
}

function tpCopy() {
  var t = TP.team; if (!t.length) return;
  var opp = document.getElementById('tpOpp').value.trim(), dt = document.getElementById('tpDate').value.trim(), capt = document.getElementById('tpCapt').value;
  var lines = ['*Hessle CC ' + TP.xi + ' XI*' + (opp ? ' v ' + opp : '') + (dt ? ', ' + dt : ''), ''];
  t.forEach(function(v, i) { lines.push((i + 1) + '. ' + v.name + (v.name === capt ? ' (c)' : '') + (v.name === TP.keeper ? ' (wk)' : '')); });
  if (TP.reserves.length) lines.push('', 'Reserves: ' + TP.reserves.map(function(v) { return v.name; }).join(', '));
  var text = lines.join('\n'), done = function() { var c = document.getElementById('tpCopied'); c.textContent = 'Copied'; setTimeout(function() { c.textContent = ''; }, 2500); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function() { window.prompt('Copy the team sheet:', text); });
  else window.prompt('Copy the team sheet:', text);
}

function renderSeason() {
  const yr=document.getElementById('seasonYear').value, tm=document.getElementById('seasonTeam').value;
  document.getElementById('season-label').textContent=yr+' Season';
  let rows=CRICKET_DATA.matches.filter(r=>r.Date.slice(0,4)===yr);
  if(tm) rows=rows.filter(r=>r.Team===tm);
  rows=rows.sort((a,b)=>a.Date>b.Date?1:-1);
  const wins=rows.filter(r=>r.Result==='W').length, losses=rows.filter(r=>r.Result==='L').length;
  const avgRS=rows.length?Math.round(rows.reduce((s,r)=>s+(r['Runs Scored']||0),0)/rows.length):0;
  const totalWkts=rows.reduce((s,r)=>s+(r['Wickets Taken']||0),0);
  var seasonWinPct = rows.length?Math.round(wins/rows.length*100):0;
  // Trend arrows always shown on Season page since a specific year is always selected
  var prevSeasonYr = (parseInt(yr)-1).toString();
  var prevSeason = getSeasonStats(prevSeasonYr, tm);
  document.getElementById('season-kpis').innerHTML=`
    <div class="kpi"><div class="kpi-val">${rows.length}</div><div class="kpi-label">Matches</div>${prevSeason?kpiTrend(rows.length,prevSeason.played):''}</div>
    <div class="kpi green"><div class="kpi-val">${wins}</div><div class="kpi-label">Wins</div>${prevSeason?kpiTrend(wins,prevSeason.wins):''}</div>
    <div class="kpi red"><div class="kpi-val" style="color:var(--red)">${losses}</div><div class="kpi-label">Losses</div>${prevSeason?kpiTrend(losses,prevSeason.played-prevSeason.wins,true):''}</div>
    <div class="kpi amber"><div class="kpi-val">${rows.length-wins-losses}</div><div class="kpi-label">Draws/NR</div></div>
    <div class="kpi blue"><div class="kpi-val">${seasonWinPct}%</div><div class="kpi-label">Win Rate</div>${prevSeason?kpiTrend(seasonWinPct,prevSeason.winPct):''}</div>
    <div class="kpi"><div class="kpi-val">${avgRS}</div><div class="kpi-label">Avg Scored</div>${prevSeason?kpiTrend(avgRS,prevSeason.avgScored):''}</div>
    <div class="kpi"><div class="kpi-val">${totalWkts}</div><div class="kpi-label">Wkts Taken</div></div>
  `;
  makeChart('chartSeasonRuns',{type:'bar',data:{labels:rows.map(r=>r.Opponent.slice(0,10)),datasets:[{label:'Scored',data:rows.map(r=>r['Runs Scored']),backgroundColor:'#c5202fbb'},{label:'Conceded',data:rows.map(r=>r['Runs Conceded']),backgroundColor:'#58a6ff66'}]},options:{...chartOpts(),scales:{x:{ticks:{color:'#8b949e',maxRotation:45},grid:{color:'#21262d'}},y:{ticks:{color:'#8b949e'},grid:{color:'#21262d'}}}}});
  let cumWins=0;
  makeChart('chartSeasonWins',{type:'line',data:{labels:rows.map(r=>r.Opponent.slice(0,8)),datasets:[{label:'Cumulative Wins',data:rows.map(r=>{if(r.Result==='W')cumWins++;return cumWins;}),borderColor:'#3fb950',backgroundColor:'rgba(63,185,80,0.1)',fill:true,tension:0.3,pointBackgroundColor:'#3fb950'}]},options:chartOpts()});
  document.querySelector('#tblSeason tbody').innerHTML=rows.map(r=>{
    const motm=getMOTM(r.Date,r.Opponent,r.Team);
    return `<tr><td>${r.Date}</td><td><span class="badge badge-${xiClass(r.Team)}">${r.Team} XI</span></td><td>${r.Opponent}</td><td>${r['Home/Away']}</td><td><span class="badge badge-${r.Result==='W'?'w':'l'}">${r.Result}</span></td><td>${r['Runs Scored']}/${r['Wickets Lost']}</td><td>${r['Runs Conceded']}/${r['Wickets Taken']}</td><td>${motm?`<span class="badge badge-motm">⭐ ${motm}</span>`:''}</td></tr>`;
  }).join('');
}


// ============================================================
// FIELDING
// ============================================================
function renderFielding() {
  // team totals count every dismissal (including ones the scorecard doesn't credit to a named player)
  const fRows=getFiltered((CRICKET_DATA._all || CRICKET_DATA).fielding), kRows=getFiltered((CRICKET_DATA._all || CRICKET_DATA).keeping);
  const fp={};
  fRows.forEach(r=>{const name=r.Fielder;if(!name||NOT_PLAYERS.has(name))return;if(!fp[name])fp[name]={name,catches:0,runouts:0};if((r.Dismissal||'').toLowerCase()==='caught')fp[name].catches++;else fp[name].runouts++;});
  const fStats=Object.values(fp).map(v=>({...v,total:v.catches+v.runouts})).sort((a,b)=>b.total-a.total);
  document.getElementById('fielding-kpis').innerHTML=`
    <div class="kpi"><div class="kpi-val">${fRows.length}</div><div class="kpi-label">Field Dismissals</div></div>
    <div class="kpi green"><div class="kpi-val">${fRows.filter(r=>(r.Dismissal||'').toLowerCase()==='caught').length}</div><div class="kpi-label">Catches</div></div>
    <div class="kpi amber"><div class="kpi-val">${fRows.filter(r=>(r.Dismissal||'').toLowerCase()==='run out').length}</div><div class="kpi-label">Run Outs</div></div>
    <div class="kpi blue"><div class="kpi-val">${kRows.length}</div><div class="kpi-label">WK Dismissals</div></div>
    <div class="kpi"><div class="kpi-val">${kRows.filter(r=>(r.Dismissal||'').toLowerCase()==='stumping').length}</div><div class="kpi-label">Stumpings</div></div>
  `;
  document.querySelector('#tblFielding tbody').innerHTML=fStats.map(s=>`<tr><td><strong>${s.name}</strong></td><td>${s.catches}</td><td>${s.runouts}</td><td class="highlight">${s.total}</td></tr>`).join('');
  if (typeof initTableLimit === 'function') initTableLimit('tblFielding');
  const kp={};
  kRows.forEach(r=>{const name=r.Keeper;if(NOT_PLAYERS.has(name))return;if(!name)return;if(!kp[name])kp[name]={name,catches:0,stumpings:0};if((r.Dismissal||'').toLowerCase()==='caught')kp[name].catches++;else kp[name].stumpings++;});
  const kStats=Object.values(kp).map(v=>({...v,total:v.catches+v.stumpings})).sort((a,b)=>b.total-a.total);
  document.querySelector('#tblKeeping tbody').innerHTML=kStats.map(s=>`<tr><td><strong>${s.name}</strong></td><td>${s.catches}</td><td>${s.stumpings}</td><td class="highlight">${s.total}</td></tr>`).join('');
  makeChart('chartFielders',{type:'bar',data:{labels:chartNames(fStats.slice(0,10).map(p=>p.name)),datasets:[{label:'Catches',data:fStats.slice(0,10).map(p=>p.catches),backgroundColor:'#3fb950'},{label:'Run Outs',data:fStats.slice(0,10).map(p=>p.runouts),backgroundColor:'#f0a500'}]},options:{...hBarOpts(),plugins:{legend:{labels:{color:'#8b949e'}}},scales:{x:{stacked:true,ticks:{color:'#8b949e'},grid:{color:'#21262d'}},y:{stacked:true,ticks:{color:'#e6edf3',font:{size:11}},grid:{color:'#21262d'}}}}});
  makeChart('chartKeepers',{type:'bar',data:{labels:chartNames(kStats.map(p=>p.name)),datasets:[{label:'Catches',data:kStats.map(p=>p.catches),backgroundColor:'#58a6ff'},{label:'Stumpings',data:kStats.map(p=>p.stumpings),backgroundColor:'#c5202f'}]},options:{...hBarOpts(),plugins:{legend:{labels:{color:'#8b949e'}}},scales:{x:{stacked:true,ticks:{color:'#8b949e'},grid:{color:'#21262d'}},y:{stacked:true,ticks:{color:'#e6edf3',font:{size:11}},grid:{color:'#21262d'}}}}});
  renderBowlerFielderPartnerships();
}

// ============================================================
// COMPARE — unified player head-to-head
// ============================================================
function renderCompare() {
  const p1 = document.getElementById('cmpPlayer1').value;
  const p2 = document.getElementById('cmpPlayer2').value;
  const el = document.getElementById('compare-content');
  ['cmpHead1', 'cmpHead2'].forEach(function(id, i) { var h = document.getElementById(id); if (h && !(i ? p2 : p1)) h.innerHTML = ''; });
  if(!p1 || !p2) { el.innerHTML='<div style="text-align:center;color:var(--muted);padding:40px;font-size:0.9rem;">Select two players above to compare</div>'; return; }

  const bs1 = computeBatStats(CRICKET_DATA.batting.filter(r=>r.Batter===p1))[0] || {name:p1,inn:0,runs:0,hs:0,avg:'-',sr:'-',fifties:0,hundreds:0,fours:0,sixes:0,notOuts:0,dnbs:0};
  const bs2 = computeBatStats(CRICKET_DATA.batting.filter(r=>r.Batter===p2))[0] || {name:p2,inn:0,runs:0,hs:0,avg:'-',sr:'-',fifties:0,hundreds:0,fours:0,sixes:0,notOuts:0,dnbs:0};
  const bw1 = computeBowlStats(CRICKET_DATA.bowling.filter(r=>r.Bowler===p1))[0] || {wickets:0,overs:0,avg:'-',econ:'-',sr:'-',best:'-',fiveWickets:0,maidens:0};
  const bw2 = computeBowlStats(CRICKET_DATA.bowling.filter(r=>r.Bowler===p2))[0] || {wickets:0,overs:0,avg:'-',econ:'-',sr:'-',best:'-',fiveWickets:0,maidens:0};

  // Fielding
  const f1 = {catches: CRICKET_DATA.fielding.filter(r=>r.Fielder===p1&&(r.Dismissal||'').toLowerCase()==='caught').length + CRICKET_DATA.keeping.filter(r=>r.Keeper===p1&&(r.Dismissal||'').toLowerCase()==='caught').length, stumpings: CRICKET_DATA.keeping.filter(r=>r.Keeper===p1&&(r.Dismissal||'').toLowerCase()==='stumping').length, runouts: CRICKET_DATA.fielding.filter(r=>r.Fielder===p1&&(r.Dismissal||'').toLowerCase()==='run out').length, motm: CRICKET_DATA.motm.filter(r=>r.MOTM===p1).length};
  const f2 = {catches: CRICKET_DATA.fielding.filter(r=>r.Fielder===p2&&(r.Dismissal||'').toLowerCase()==='caught').length + CRICKET_DATA.keeping.filter(r=>r.Keeper===p2&&(r.Dismissal||'').toLowerCase()==='caught').length, stumpings: CRICKET_DATA.keeping.filter(r=>r.Keeper===p2&&(r.Dismissal||'').toLowerCase()==='stumping').length, runouts: CRICKET_DATA.fielding.filter(r=>r.Fielder===p2&&(r.Dismissal||'').toLowerCase()==='run out').length, motm: CRICKET_DATA.motm.filter(r=>r.MOTM===p2).length};

  // Matches played each
  const m1 = new Set(CRICKET_DATA.batting.filter(r=>r.Batter===p1).map(r=>r.Date+r.Opponent).concat(CRICKET_DATA.bowling.filter(r=>r.Bowler===p1).map(r=>r.Date+r.Opponent))).size;
  const m2 = new Set(CRICKET_DATA.batting.filter(r=>r.Batter===p2).map(r=>r.Date+r.Opponent).concat(CRICKET_DATA.bowling.filter(r=>r.Bowler===p2).map(r=>r.Date+r.Opponent))).size;

  // Win % when playing
  const wins1 = CRICKET_DATA.batting.filter(r=>r.Batter===p1&&r['W/L']==='W').length;
  const played1 = CRICKET_DATA.batting.filter(r=>r.Batter===p1&&(r['W/L']==='W'||r['W/L']==='L')).length;
  const wins2 = CRICKET_DATA.batting.filter(r=>r.Batter===p2&&r['W/L']==='W').length;
  const played2 = CRICKET_DATA.batting.filter(r=>r.Batter===p2&&(r['W/L']==='W'||r['W/L']==='L')).length;

  // Who's ahead on each stat (flip = lower is better). Best figures: more wickets, then fewer runs.
  function _num(v) { var n = parseFloat(String(v).replace('%', '')); return isNaN(n) ? null : n; }
  function _lead(v1, v2, flip, kind) {
    if (kind === 'best') {
      var a = String(v1).split('/'), b = String(v2).split('/');
      if (a.length < 2 || b.length < 2) return 0;
      var w1 = +a[0], w2 = +b[0], r1 = +a[1], r2 = +b[1];
      return w1 !== w2 ? (w1 > w2 ? 1 : 2) : (r1 !== r2 ? (r1 < r2 ? 1 : 2) : 0);
    }
    var n1 = _num(v1), n2 = _num(v2);
    if (n1 === null || n2 === null || n1 === n2) return 0;
    return (flip ? n1 < n2 : n1 > n2) ? 1 : 2;
  }
  function statRow(label, v1, v2, flip, kind) {
    var lead = _lead(v1, v2, flip, kind), n1 = _num(v1), n2 = _num(v2), share = 50;
    if (kind !== 'best' && n1 !== null && n2 !== null && (n1 > 0 || n2 > 0)) {
      if (flip) { var i1 = n1 > 0 ? 1 / n1 : 0, i2 = n2 > 0 ? 1 / n2 : 0; share = (i1 + i2) ? i1 / (i1 + i2) * 100 : 50; }
      else share = n1 / (n1 + n2) * 100;
    } else if (lead) share = lead === 1 ? 65 : 35;
    return '<div class="cmp-row">' +
      '<div class="cmp-v cmp-v1' + (lead === 1 ? ' lead' : (lead === 2 ? ' trail' : '')) + '">' + (lead === 1 ? '<span class="cmp-up">▲</span>' : '') + v1 + '</div>' +
      '<div class="cmp-l">' + label + '</div>' +
      '<div class="cmp-v cmp-v2' + (lead === 2 ? ' lead' : (lead === 1 ? ' trail' : '')) + '">' + v2 + (lead === 2 ? '<span class="cmp-up">▲</span>' : '') + '</div>' +
      '<div class="cmp-bar"><span style="width:' + share.toFixed(1) + '%"></span></div></div>';
  }
  function teamsOf(p) {
    var t = new Set(CRICKET_DATA.batting.filter(function(r) { return r.Batter === p; }).map(function(r) { return r.Team; })
      .concat(CRICKET_DATA.bowling.filter(function(r) { return r.Bowler === p; }).map(function(r) { return r.Team; })));
    return TEAMS.filter(function(x) { return t.has(x); }).join(' & ') || '—';
  }
  function tile(role, label, value, sub, lead) {
    return '<div class="pf-tile' + (lead ? ' cmp-tile-lead' : '') + '" data-chart-role="' + role + '"><div class="pf-tile-label">' + label + (lead ? ' <span class="cmp-up">▲</span>' : '') + '</div>' +
      '<div class="pf-tile-val">' + value + '</div>' + (sub ? '<div class="pf-tile-sub">' + sub + '</div>' : '') + '</div>';
  }
  function head(i, p, bs, bw, f, m) {
    var o = i === 1 ? [bs2, bw2, f2] : [bs1, bw1, f1];
    var L = function(v, ov, flip) { return _lead(v, ov, flip) === 1; };  // v = this player, ov = the other
    var dis = f.catches + f.stumpings + f.runouts, odis = o[2].catches + o[2].stumpings + o[2].runouts;
    return '<div class="cmp-meta">' + teamsOf(p) + ' XI · ' + m + ' matches</div><div class="cmp-tiles">' +
      tile('batting', 'Runs', bs.runs, 'Avg ' + bs.avg, L(bs.runs, o[0].runs)) +
      tile('batting', 'Strike rate', bs.sr, 'HS ' + bs.hs, L(bs.sr, o[0].sr)) +
      tile('bowling', 'Wickets', bw.wickets, 'Best ' + bw.best, L(bw.wickets, o[1].wickets)) +
      tile('bowling', 'Economy', bw.econ, 'Avg ' + bw.avg, L(bw.econ, o[1].econ, true)) +
      tile('fielding', 'Dismissals', dis, f.catches + ' ct · ' + f.stumpings + ' st · ' + f.runouts + ' ro', L(dis, odis)) +
      tile('club', 'Man of the Match', f.motm, '', L(f.motm, o[2].motm)) + '</div>';
  }

  // Batting runs by year for chart
  const years = [...new Set(CRICKET_DATA.batting.map(r=>r.Date.slice(0,4)))].sort();
  const runsByYear1 = years.map(y=>CRICKET_DATA.batting.filter(r=>r.Batter===p1&&r.Date.slice(0,4)===y&&typeof r.Runs==='number').reduce((s,r)=>s+r.Runs,0));
  const runsByYear2 = years.map(y=>CRICKET_DATA.batting.filter(r=>r.Batter===p2&&r.Date.slice(0,4)===y&&typeof r.Runs==='number').reduce((s,r)=>s+r.Runs,0));
  const wktsByYear1 = years.map(y=>CRICKET_DATA.bowling.filter(r=>r.Bowler===p1&&r.Date.slice(0,4)===y).reduce((s,r)=>s+(r.Wickets||0),0));
  const wktsByYear2 = years.map(y=>CRICKET_DATA.bowling.filter(r=>r.Bowler===p2&&r.Date.slice(0,4)===y).reduce((s,r)=>s+(r.Wickets||0),0));
  // batting average and economy per season (null where the player didn't bat / bowl that year)
  const avgByYear = p => years.map(y => { const s = computeBatStats(CRICKET_DATA.batting.filter(r=>r.Batter===p&&r.Date.slice(0,4)===y))[0]; const v = s ? parseFloat(s.avg) : NaN; return isNaN(v) ? null : v; });
  const econByYear = p => years.map(y => { const s = computeBowlStats(CRICKET_DATA.bowling.filter(r=>r.Bowler===p&&r.Date.slice(0,4)===y))[0]; const v = s ? parseFloat(s.econ) : NaN; return isNaN(v) ? null : v; });
  const avgByYear1 = avgByYear(p1), avgByYear2 = avgByYear(p2), econByYear1 = econByYear(p1), econByYear2 = econByYear(p2);

  document.getElementById('cmpHead1').innerHTML = head(1, p1, bs1, bw1, f1, m1);
  document.getElementById('cmpHead2').innerHTML = head(2, p2, bs2, bw2, f2, m2);
  const winPct = (w, p) => p ? Math.round(w / p * 100) + '%' : '—';
  el.innerHTML = `
    <div class="cmp-key"><span>${p1}</span><span class="cmp-key-mid">▲ marks who's ahead · the bar shows the split</span><span>${p2}</span></div>
    <div class="pf-stats cmp-stats">
      <div class="profile-card pf-stat-card" data-chart-role="batting">
        <div class="profile-section-title" style="margin-top:0">Batting</div>
        ${statRow('Innings', bs1.inn, bs2.inn)}${statRow('Runs', bs1.runs, bs2.runs)}${statRow('Highest Score', bs1.hs, bs2.hs)}
        ${statRow('Average', bs1.avg, bs2.avg)}${statRow('Strike Rate', bs1.sr, bs2.sr)}${statRow('50s', bs1.fifties, bs2.fifties)}
        ${statRow('100s', bs1.hundreds, bs2.hundreds)}${statRow('Not Outs', bs1.notOuts, bs2.notOuts)}${statRow('4s', bs1.fours, bs2.fours)}
        ${statRow('6s', bs1.sixes, bs2.sixes)}${statRow('Win % (batting)', winPct(wins1, played1), winPct(wins2, played2))}
      </div>
      <div class="cmp-stack">
      <div class="profile-card pf-stat-card" data-chart-role="bowling">
        <div class="profile-section-title" style="margin-top:0">Bowling</div>
        ${statRow('Wickets', bw1.wickets, bw2.wickets)}${statRow('Overs', bw1.overs, bw2.overs)}${statRow('Average', bw1.avg, bw2.avg, true)}
        ${statRow('Economy', bw1.econ, bw2.econ, true)}${statRow('Strike Rate', bw1.sr, bw2.sr, true)}${statRow('Best Figures', bw1.best, bw2.best, false, 'best')}
        ${statRow('5-Wkt Hauls', bw1.fiveWickets, bw2.fiveWickets)}${statRow('Maidens', bw1.maidens, bw2.maidens)}
      </div>
      <div class="profile-card pf-stat-card" data-chart-role="fielding">
        <div class="profile-section-title" style="margin-top:0">Fielding &amp; awards</div>
        ${statRow('Catches', f1.catches, f2.catches)}${statRow('Stumpings', f1.stumpings, f2.stumpings)}
        ${statRow('Run Outs', f1.runouts, f2.runouts)}${statRow('MoTM Awards', f1.motm, f2.motm)}
      </div>
      </div>
    </div>
    <div class="pf-charts cmp-charts">
      <div class="chart-card"><div class="chart-title">Runs per Season</div><div class="chart-wrap"><canvas id="cmpChartRuns"></canvas></div></div>
      <div class="chart-card"><div class="chart-title">Batting Average by Season</div><div class="chart-wrap"><canvas id="cmpChartAvg"></canvas></div></div>
      <div class="chart-card"><div class="chart-title">Wickets per Season</div><div class="chart-wrap"><canvas id="cmpChartWkts"></canvas></div></div>
      <div class="chart-card"><div class="chart-title">Economy by Season</div><div class="chart-wrap"><canvas id="cmpChartEcon"></canvas></div></div>
    </div>
  `;

  setTimeout(()=>{
    makeChart('cmpChartRuns',{type:'bar',data:{labels:years,datasets:[
      {label:p1,data:runsByYear1,backgroundColor:'rgba(63,185,80,0.7)'},
      {label:p2,data:runsByYear2,backgroundColor:'rgba(88,166,255,0.7)'}
    ]},options:chartOpts()});
    makeChart('cmpChartWkts',{type:'bar',data:{labels:years,datasets:[
      {label:p1,data:wktsByYear1,backgroundColor:'rgba(63,185,80,0.7)'},
      {label:p2,data:wktsByYear2,backgroundColor:'rgba(88,166,255,0.7)'}
    ]},options:chartOpts()});
    makeChart('cmpChartAvg',{type:'line',data:{labels:years,datasets:[
      {label:p1,data:avgByYear1,borderColor:'#c5202f',backgroundColor:'rgba(197,32,47,0.1)',tension:0.3,spanGaps:true},
      {label:p2,data:avgByYear2,borderColor:'#c5202f',backgroundColor:'rgba(197,32,47,0.1)',tension:0.3,spanGaps:true}
    ]},options:chartOpts()});
    makeChart('cmpChartEcon',{type:'line',data:{labels:years,datasets:[
      {label:p1,data:econByYear1,borderColor:'#c5202f',backgroundColor:'rgba(197,32,47,0.1)',tension:0.3,spanGaps:true},
      {label:p2,data:econByYear2,borderColor:'#c5202f',backgroundColor:'rgba(197,32,47,0.1)',tension:0.3,spanGaps:true}
    ]},options:chartOpts()});

  },150);
}


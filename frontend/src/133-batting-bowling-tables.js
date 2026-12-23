// ============================================================
// BATTING
// ============================================================
function renderBatStats() {
  const minInn = parseInt(document.getElementById('batMinInnings')?.value, 10) || 0;
  const stats=computeBatStats(getFiltered(CRICKET_DATA.batting)).filter(s=>s.inn>=minInn).sort((a,b)=>b.runs-a.runs);
  document.querySelector('#tblBatStats tbody').innerHTML=stats.map(s=>`<tr data-n="${s.inn}" data-sr="${s.srInn}">
    <td><strong>${sdLink(s.name)}</strong></td><td>${s.inn}</td>
    <td class="highlight">${s.runs}</td><td>${s.hs}</td><td>${s.avg}</td><td>${s.sr}</td>
    <td>${s.fifties}</td><td>${s.hundreds}</td><td class="text-muted">${s.notOuts}</td>
    <td class="text-muted">${s.dnbs}</td><td>${s.fours}</td><td>${s.sixes}</td>
  </tr>`).join('') || '<tr><td colspan="12" style="text-align:center;color:var(--muted);padding:24px;">No players meet this Min Innings threshold</td></tr>';
  if (typeof initTableLimit === 'function') initTableLimit('tblBatStats');
}

function renderBatInnings() {
  const rows=getFiltered(CRICKET_DATA.batting);
  setTableRows('tblBatInnings', [...rows].sort((a,b)=>a.Date<b.Date?1:-1).map(r=>`<tr>
    <td>${r.Date}</td>
    <td><span class="badge badge-${xiClass(r.Team)}">${r.Team} XI</span></td>
    <td>${r.Opponent}</td><td>${sdLink(r.Batter)}</td>
    <td class="${(r.Runs||0)>=50?'highlight':''}">${typeof r.Runs==='number'?r.Runs:'-'}</td>
    <td>${r.Balls>0||(r.Balls===0&&!r.Runs&&r.Dismissal!=='DNB')?r.Balls:'-'}</td>
    <td>${r.Balls>0&&typeof r.SR==='number'?r.SR.toFixed(1):'-'}</td>
    <td>${typeof r['4s']==='number'?r['4s']:'–'}</td><td>${typeof r['6s']==='number'?r['6s']:'–'}</td><td>${r.Dismissal}</td>
    <td><span class="badge badge-${r['W/L']==='W'?'w':'l'}">${r['W/L']}</span></td>
  </tr>`));
}

function renderBatCharts() {
  const rows=getFiltered(CRICKET_DATA.batting), stats=computeBatStats(rows);
  const top10runs=[...stats].sort((a,b)=>b.runs-a.runs).slice(0,10);
  makeChart('chartBatRuns',{type:'bar',data:{labels:chartNames(top10runs.map(p=>p.name)),datasets:[{label:'Runs',data:top10runs.map(p=>p.runs),backgroundColor:LEADER_COLORS}]},options:hBarOpts()});
  const qual=stats.filter(s=>s.inn>=10&&s.avg!=='-'&&s.avg!=='NO');
  const clubRuns=stats.reduce((a,v)=>a+v.runs,0), clubOuts=stats.reduce((a,v)=>a+(v.inn-v.notOuts),0);
  const clubSrRuns=stats.reduce((a,v)=>a+v.srRuns,0), clubBalls=stats.reduce((a,v)=>a+v.balls,0);
  const clubAvg=clubOuts?clubRuns/clubOuts:null, clubSR=clubBalls?clubSrRuns/clubBalls*100:null;
  makeChart('chartBatAvg',{type:'bar',data:{labels:chartNames(qual.sort((a,b)=>b.avg-a.avg).slice(0,10).map(p=>p.name)),datasets:[{label:'Average',data:qual.slice(0,10).map(p=>parseFloat(p.avg)),backgroundColor:'#58a6ff'}]},options:withRefLine(hBarOpts(),clubAvg,clubAvg?'Club '+clubAvg.toFixed(1):'')});
  const dism={};
  rows.forEach(r=>{const d=(r.Dismissal||'').trim();dism[d]=(dism[d]||0)+1;});
  delete dism[''];
  makeChart('chartDismissals',{type:'doughnut',data:{labels:Object.keys(dism),datasets:[{data:Object.values(dism),backgroundColor:COLORS,borderColor:'#161b22',borderWidth:2}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{labels:{color:'#8b949e',font:{size:11}}}}}});
  const topSR=qual.sort((a,b)=>b.sr-a.sr).slice(0,10);
  makeChart('chartBatSR',{type:'bar',data:{labels:chartNames(topSR.map(p=>p.name)),datasets:[{label:'SR',data:topSR.map(p=>parseFloat(p.sr)),backgroundColor:'#f0a500'}]},options:withRefLine(hBarOpts(),clubSR,clubSR?'Club '+clubSR.toFixed(1):'')});
}

// ============================================================
// BOWLING
// ============================================================
function renderBowlStats() {
  const minWkts = parseInt(document.getElementById('bowlMinWickets')?.value, 10) || 0;
  const stats=computeBowlStats(getFiltered(CRICKET_DATA.bowling)).filter(s=>s.wickets>=minWkts).sort((a,b)=>b.wickets-a.wickets);
  document.querySelector('#tblBowlStats tbody').innerHTML=stats.map(s=>`<tr data-n="${s.matchCount}">
    <td><strong>${sdLink(s.name)}</strong></td><td>${s.matchCount}</td><td>${s.overs}</td>
    <td class="highlight">${s.wickets}</td><td>${s.runs}</td><td>${s.avg}</td>
    <td>${s.econ}</td><td>${s.sr}</td><td>${s.maidens}</td><td>${s.best}</td><td>${s.fiveWickets}</td>
  </tr>`).join('') || '<tr><td colspan="10" style="text-align:center;color:var(--muted);padding:24px;">No bowlers meet this Min Wickets threshold</td></tr>';
  if (typeof initTableLimit === 'function') initTableLimit('tblBowlStats');
}

function renderBowlSpells() {
  const rows=getFiltered(CRICKET_DATA.bowling);
  setTableRows('tblBowlSpells', [...rows].sort((a,b)=>a.Date<b.Date?1:-1).map(r=>`<tr>
    <td>${r.Date}</td>
    <td><span class="badge badge-${xiClass(r.Team)}">${r.Team} XI</span></td>
    <td>${r.Opponent}</td><td>${sdLink(r.Bowler)}</td><td>${r.Overs}</td>
    <td class="${(r.Wickets||0)>=4?'highlight':''}">${r.Wickets}</td>
    <td>${r.Runs}</td><td>${r.Maidens}</td>
    <td>${typeof r.Economy==='number'?r.Economy.toFixed(2):r.Economy}</td>
    <td><span class="badge badge-${r['W/L']==='W'?'w':'l'}">${r['W/L']}</span></td>
  </tr>`));
}

function renderBowlCharts() {
  const rows=getFiltered(CRICKET_DATA.bowling), stats=computeBowlStats(rows);
  const top10w=[...stats].sort((a,b)=>b.wickets-a.wickets).slice(0,10);
  makeChart('chartBowlWkts',{type:'bar',data:{labels:chartNames(top10w.map(p=>p.name)),datasets:[{label:'Wickets',data:top10w.map(p=>p.wickets),backgroundColor:LEADER_COLORS}]},options:hBarOpts()});
  const qualAvg=stats.filter(s=>s.wickets>=10&&s.avg!=='-').sort((a,b)=>a.avg-b.avg).slice(0,10);
  const cRuns=stats.reduce((a,v)=>a+v.runs,0), cW=stats.reduce((a,v)=>a+v.wickets,0), cB=stats.reduce((a,v)=>a+v.ballsBowled,0);
  const clubBowlAvg=cW?cRuns/cW:null, clubEcon=cB?cRuns/(cB/6):null;
  makeChart('chartBowlAvg',{type:'bar',data:{labels:chartNames(qualAvg.map(p=>p.name)),datasets:[{label:'Average',data:qualAvg.map(p=>parseFloat(p.avg)),backgroundColor:'#58a6ff'}]},options:withRefLine(hBarOpts(),clubBowlAvg,clubBowlAvg?'Club '+clubBowlAvg.toFixed(1):'')});
  const qualEcon=stats.filter(s=>s.overs>=20&&s.econ!=='-').sort((a,b)=>a.econ-b.econ).slice(0,10);
  makeChart('chartBowlEcon',{type:'bar',data:{labels:chartNames(qualEcon.map(p=>p.name)),datasets:[{label:'Economy',data:qualEcon.map(p=>parseFloat(p.econ)),backgroundColor:'#3fb950'}]},options:withRefLine(hBarOpts(),clubEcon,clubEcon?'Club '+clubEcon.toFixed(2):'')});
  // how our wickets came: every opposition batter out (from the full scorecards), the same style as Batting's chart
  const outs={};
  getFiltered(CRICKET_DATA.opp_batting||[]).forEach(r=>{const d=(r.Dismissal||'').trim();if(!d||/not out|retired|^dnb$|absent/i.test(d))return;outs[d]=(outs[d]||0)+1;});
  const dk=Object.keys(outs).sort((a,b)=>outs[b]-outs[a]);
  makeChart('chartBowlDismissals',{type:'doughnut',data:{labels:dk,datasets:[{data:dk.map(k=>outs[k]),backgroundColor:COLORS,borderColor:'#161b22',borderWidth:2}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{labels:{color:'#8b949e',font:{size:11}}}}}});
}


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



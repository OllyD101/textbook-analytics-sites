// ============================================================
// BATTING — VS OPPONENTS
// ============================================================


// ============================================================
// BATTING — ROLLING FORM
// ============================================================


// ============================================================
// BOWLING — MATCH-WINNING SPELLS
// ============================================================
function renderWinSpells() {
  const rows=getFiltered(CRICKET_DATA.bowling);
  const wins=rows.filter(r=>r['W/L']==='W'), losses=rows.filter(r=>r['W/L']==='L');

  // Economy in wins vs losses per bowler (min 10 overs in each)
  const bowlers=[...new Set(rows.map(r=>r.Bowler))].filter(Boolean);
  const econData=[];
  bowlers.forEach(b=>{
    const bw=wins.filter(r=>r.Bowler===b), bl=losses.filter(r=>r.Bowler===b);
    const wo=bw.reduce((s,r)=>s+oversToBalls(r.Overs)/6,0), lo=bl.reduce((s,r)=>s+oversToBalls(r.Overs)/6,0);
    if(wo>=5&&lo>=5) econData.push({b,winEcon:(bw.reduce((s,r)=>s+(r.Runs||0),0)/wo).toFixed(2),lossEcon:(bl.reduce((s,r)=>s+(r.Runs||0),0)/lo).toFixed(2)});
  });
  econData.sort((a,b)=>parseFloat(a.winEcon)-parseFloat(b.winEcon));
  const top10=econData.slice(0,10);

  makeChart('chartBowlWinEcon',{type:'bar',data:{labels:chartNames(top10.map(d=>d.b)),datasets:[
    {label:'Economy (Wins)',data:top10.map(d=>parseFloat(d.winEcon)),backgroundColor:'#3fb950'},
    {label:'Economy (Losses)',data:top10.map(d=>parseFloat(d.lossEcon)),backgroundColor:'#f85149aa'}
  ]},options:chartOpts()});

  // Wickets in wins vs losses
  const wktsData=bowlers.map(b=>{
    const bw=wins.filter(r=>r.Bowler===b), bl=losses.filter(r=>r.Bowler===b);
    const wm=bw.length?bw.reduce((s,r)=>s+(r.Wickets||0),0)/bw.length:0;
    const lm=bl.length?bl.reduce((s,r)=>s+(r.Wickets||0),0)/bl.length:0;
    return {b,wm,lm,tot:bw.length+bl.length};
  }).filter(d=>d.tot>=5).sort((a,b)=>b.wm-a.wm).slice(0,10);

  makeChart('chartBowlWinWkts',{type:'bar',data:{labels:chartNames(wktsData.map(d=>d.b)),datasets:[
    {label:'Avg Wkts/Match (Wins)',data:wktsData.map(d=>d.wm.toFixed(2)),backgroundColor:'#3fb950'},
    {label:'Avg Wkts/Match (Losses)',data:wktsData.map(d=>d.lm.toFixed(2)),backgroundColor:'#f85149aa'}
  ]},options:chartOpts()});

  // Best spells in wins
  const winSpells=wins.filter(r=>(r.Wickets||0)>=2).sort((a,b)=>(b.Wickets||0)-(a.Wickets||0)||(a.Runs||0)-(b.Runs||0)).slice(0,20);
  document.querySelector('#tblWinSpells tbody').innerHTML=winSpells.map(r=>`<tr>
    <td>${r.Date}</td><td><strong>${r.Bowler}</strong></td><td>${r.Opponent}</td>
    <td>${r.Overs}</td><td class="highlight">${r.Wickets}</td><td>${r.Runs}</td>
    <td>${typeof r.Economy==='number'?r.Economy.toFixed(2):'-'}</td>
    <td><span class="badge badge-${xiClass(r.Team)}">${r.Team} XI</span></td>
  </tr>`).join('');
}

// ============================================================
// BOWLING — PARTNERSHIPS
// ============================================================
function renderBowlPartnerships() {
  const rows=getFiltered(CRICKET_DATA.bowling);
  // Group by match
  const byMatch={};
  rows.forEach(r=>{
    const key=r.Date+'|'+r.Team+'|'+r.Opponent;
    if(!byMatch[key]) byMatch[key]={bowlers:[],wl:r['W/L']};
    byMatch[key].bowlers.push({name:r.Bowler,wkts:r.Wickets||0});
  });

  const pairs={};
  Object.values(byMatch).forEach(match=>{
    const bs=match.bowlers; const wl=match.wl;
    for(let i=0;i<bs.length;i++) for(let j=i+1;j<bs.length;j++){
      const key=[bs[i].name,bs[j].name].sort().join(' & ');
      if(!pairs[key]) pairs[key]={pair:key,matches:0,wins:0,wkts:0};
      pairs[key].matches++; pairs[key].wkts+=bs[i].wkts+bs[j].wkts;
      if(wl==='W') pairs[key].wins++;
    }
  });

  const pairList=Object.values(pairs).filter(p=>p.matches>=3).map(p=>({...p,winPct:Math.round(p.wins/p.matches*100),avgWkts:(p.wkts/p.matches).toFixed(1)})).sort((a,b)=>b.wkts-a.wkts);
  const top10=pairList.slice(0,10), top10win=[...pairList].sort((a,b)=>b.winPct-a.winPct).slice(0,10);

  makeChart('chartBowlPairs',{type:'bar',data:{labels:top10.map(p=>p.pair.split(' & ').map(n=>chartName(n)).join(' & ')),datasets:[{label:'Combined Wickets',data:top10.map(p=>p.wkts),backgroundColor:LEADER_COLORS}]},options:{...hBarOpts()}});
  makeChart('chartBowlPairsWin',{type:'bar',data:{labels:top10win.map(p=>p.pair.split(' & ').map(n=>chartName(n)).join(' & ')),datasets:[{label:'Win %',data:top10win.map(p=>p.winPct),backgroundColor:top10win.map(p=>p.winPct>=50?'#3fb950':'#f85149aa')}]},options:{...hBarOpts({scales:{x:{max:100,ticks:{color:'#8b949e',callback:v=>v+'%'},grid:{color:'#21262d'}},y:{ticks:{color:'#e6edf3',font:{size:11}},grid:{color:'#21262d'}}}})}});

  document.querySelector('#tblBowlPairs tbody').innerHTML=pairList.slice(0,30).map(p=>`<tr>
    <td><strong>${p.pair}</strong></td><td>${p.matches}</td>
    <td class="highlight">${p.wkts}</td><td class="text-green">${p.wins}</td>
    <td class="${p.winPct>=50?'text-green':'text-red'}" style="font-weight:600">${p.winPct}%</td>
    <td>${p.avgWkts}</td>
  </tr>`).join('');
}


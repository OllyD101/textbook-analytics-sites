// ============================================================
// BOWLING — EXTRAS
// ============================================================
function renderBowlExtras() {
  const rows=getFiltered(CRICKET_DATA.bowling);
  const bowlers=[...new Set(rows.map(r=>r.Bowler))].filter(Boolean);
  const data=bowlers.map(b=>{
    // only games where extras were recorded; overs added up as balls (4.3 + 3.4 overs = 8.1, not 7.7)
    const br=rows.filter(r=>r.Bowler===b&&extrasRecorded(r));
    const balls=br.reduce((s,r)=>s+oversToBalls(r.Overs||0),0), overs=balls/6;
    const wides=br.reduce((s,r)=>s+(r.Wides||0),0);
    const nb=br.reduce((s,r)=>s+(r['No Balls']||0),0);
    return {b,overs:ballsToOvers(balls),trueOvers:overs,wides,nb,total:wides+nb,widePO:overs>0?(wides/overs).toFixed(3):'-',nbPO:overs>0?(nb/overs).toFixed(3):'-',totalPO:overs>0?((wides+nb)/overs).toFixed(3):'-'};
  }).filter(d=>d.trueOvers>=20).sort((a,b)=>parseFloat(a.widePO)-parseFloat(b.widePO));

  const top10w=data.slice(0,10), top10nb=[...data].sort((a,b)=>parseFloat(a.nbPO)-parseFloat(b.nbPO)).slice(0,10);
  makeChart('chartWides',{type:'bar',data:{labels:chartNames(top10w.map(d=>d.b)),datasets:[{label:'Wides/Over',data:top10w.map(d=>parseFloat(d.widePO)),backgroundColor:themeColor('--accent2')}]},options:{...hBarOpts()}});
  makeChart('chartNoBalls',{type:'bar',data:{labels:chartNames(top10nb.map(d=>d.b)),datasets:[{label:'No Balls/Over',data:top10nb.map(d=>parseFloat(d.nbPO)),backgroundColor:themeColor('--red')}]},options:{...hBarOpts()}});

  const sorted=[...data].sort((a,b)=>parseFloat(b.totalPO)-parseFloat(a.totalPO));
  document.querySelector('#tblExtras tbody').innerHTML=sorted.map(d=>`<tr>
    <td><strong>${d.b}</strong></td><td>${d.overs}</td>
    <td>${d.wides}</td><td>${d.widePO}</td>
    <td>${d.nb}</td><td>${d.nbPO}</td>
    <td class="${d.total>0?'text-red':''}">${d.total}</td>
    <td class="${parseFloat(d.totalPO)>0.3?'text-red':parseFloat(d.totalPO)<0.1?'text-green':''}" style="font-weight:600">${d.totalPO}</td>
  </tr>`).join('');
}

// ============================================================
// FIELDING — BOWLER-FIELDER PARTNERSHIPS
// ============================================================
function renderBowlerFielderPartnerships() {
  const fRows=getFiltered(CRICKET_DATA.fielding).filter(r=>(r.Dismissal||'').toLowerCase()==='caught'&&r.Bowler&&r.Fielder);
  const pairs={};
  fRows.forEach(r=>{
    const key=r.Bowler+'|||'+r.Fielder;
    pairs[key]=(pairs[key]||0)+1;
  });
  const pairList=Object.entries(pairs).map(([k,v])=>{const[bowler,fielder]=k.split('|||');return{bowler,fielder,catches:v};}).sort((a,b)=>b.catches-a.catches);
  document.querySelector('#tblBowlField tbody').innerHTML=pairList.slice(0,20).map(p=>`<tr>
    <td><strong>${p.bowler}</strong></td><td><strong>${p.fielder}</strong></td>
    <td class="highlight">${p.catches}</td>
  </tr>`).join('');
}

// ============================================================
// HOOK ALL NEW RENDERS INTO renderAll + initialisation
// ============================================================


// ============================================================
// CHASING ANALYSIS
// ============================================================
function renderChasing() {
  // Only matches where Hessle fielded first (chased a target)
  const allM = getFiltered(CRICKET_DATA.matches);
  const chasing = allM.filter(r=>r['Bat/Field First']==='Field' && (r.Result==='W'||r.Result==='L'));

  const won   = chasing.filter(r=>r.Result==='W');
  const lost  = chasing.filter(r=>r.Result==='L');
  const winPct = chasing.length ? Math.round(won.length/chasing.length*100) : 0;
  const avgTarget  = chasing.length ? Math.round(chasing.reduce((s,r)=>s+(r['Runs Conceded']||0),0)/chasing.length) : 0;
  const avgChased  = chasing.length ? Math.round(chasing.reduce((s,r)=>s+(r['Runs Scored']||0),0)/chasing.length)   : 0;
  const highestChase = won.length ? Math.max(...won.map(r=>r['Runs Conceded']||0)) : 0;

  document.getElementById('chase-kpis').innerHTML = `
    <div class="kpi"><div class="kpi-val">${chasing.length}</div><div class="kpi-label">Chasing Games</div></div>
    <div class="kpi green"><div class="kpi-val">${won.length}</div><div class="kpi-label">Successful Chases</div></div>
    <div class="kpi red"><div class="kpi-val" style="color:var(--red)">${lost.length}</div><div class="kpi-label">Failed Chases</div></div>
    <div class="kpi amber"><div class="kpi-val">${winPct}%</div><div class="kpi-label">Chase Win Rate</div></div>
    <div class="kpi blue"><div class="kpi-val">${avgTarget}</div><div class="kpi-label">Avg Target Faced</div></div>
    <div class="kpi purple"><div class="kpi-val">${highestChase}</div><div class="kpi-label">Highest Successful Chase</div></div>
  `;

  // Target bands
  const bands = [
    {label:'< 100',  min:0,   max:99},
    {label:'100–119',min:100, max:119},
    {label:'120–139',min:120, max:139},
    {label:'140–159',min:140, max:159},
    {label:'160–179',min:160, max:179},
    {label:'180–199',min:180, max:199},
    {label:'200+',   min:200, max:9999},
  ];

  const bandData = bands.map(b=>{
    const games = chasing.filter(r=>{const t=r['Runs Conceded']||0; return t>=b.min&&t<=b.max;}).sort((a,c)=>a.Date<c.Date?1:-1);
    const w = games.filter(r=>r.Result==='W');
    const l = games.filter(r=>r.Result==='L');
    const wp = games.length ? Math.round(w.length/games.length*100) : 0;
    const avgT  = games.length ? Math.round(games.reduce((s,r)=>s+(r['Runs Conceded']||0),0)/games.length) : 0;
    const avgC  = games.length ? Math.round(games.reduce((s,r)=>s+(r['Runs Scored']||0),0)/games.length)   : 0;
    const avgDef= games.length ? Math.round((games.reduce((s,r)=>s+(r['Runs Conceded']||0),0) - games.reduce((s,r)=>s+(r['Runs Scored']||0),0))/games.length) : 0;
    return {...b, played:games.length, won:w.length, lost:l.length, wp, avgT, avgC, avgDef, games};
  }).filter(b=>b.played>0);

  // Win rate chart
  makeChart('chartChaseWR',{type:'bar',data:{
    labels:bandData.map(b=>b.label),
    datasets:[{
      label:'Win %',
      data:bandData.map(b=>b.wp),
      backgroundColor:bandData.map(b=>b.wp>=60?'#3fb950':b.wp>=40?'#f0a500':'#f85149'),
    }]
  },options:{...chartOpts({plugins:{legend:{display:false}}}),
    scales:{x:{ticks:{color:'#8b949e'},grid:{color:'#21262d'}},
            y:{max:100,ticks:{color:'#8b949e',callback:v=>v+'%'},grid:{color:'#21262d'}}}}});

  // Matches played chart — stacked wins/losses
  makeChart('chartChasePlayed',{type:'bar',data:{
    labels:bandData.map(b=>b.label),
    datasets:[
      {label:'Won', data:bandData.map(b=>b.won),  backgroundColor:'#3fb950'},
      {label:'Lost',data:bandData.map(b=>b.lost), backgroundColor:'#f85149'},
    ]
  },options:{...chartOpts(),
    scales:{x:{stacked:true,ticks:{color:'#8b949e'},grid:{color:'#21262d'}},
            y:{stacked:true,ticks:{color:'#8b949e'},grid:{color:'#21262d'}}}}});

  // Band table
  _chaseBandData = bandData;
  document.querySelector('#tblChaseBands tbody').innerHTML = bandData.map((b,i)=>`<tr class='clickable-row' onclick='openChaseBand(${i})' title='Click to see games'><td><strong>${b.label}</strong></td>
    <td>${b.played}</td>
    <td class="text-green">${b.won}</td>
    <td class="text-red">${b.lost}</td>
    <td class="${b.wp>=50?'text-green':'text-red'}" style="font-weight:700">${b.wp}%</td>
    <td>${b.avgT}</td>
    <td>${b.avgC}</td>
    <td class="${b.avgDef>0?'text-red':'text-green'}">${b.avgDef>0?'+'+b.avgDef:b.avgDef}</td>
  </tr>`).join('');

  // Helper: top scorer for a match
  function topScorer(r) {
    const innings = CRICKET_DATA.batting.filter(b=>
      b.Date===r.Date && b.Team===r.Team && b.Opponent===r.Opponent &&
      b.Dismissal!=='DNB' && typeof b.Runs==='number'
    ).sort((a,b2)=>b2.Runs-a.Runs);
    if(!innings.length) return '—';
    const top = innings[0];
    return `${top.Batter.split(' ').pop()} ${top.Runs}${['not out','retired not out'].includes((top.Dismissal||'').toLowerCase())?'*':''}`;
  }

  // Best chases (won, sorted by target desc)
  const bestChases = [...won].sort((a,b)=>(b['Runs Conceded']||0)-(a['Runs Conceded']||0));
  document.querySelector('#tblBestChases tbody').innerHTML = bestChases.map(r=>{
    const wktsLeft = 10 - (r['Wickets Lost']||0);
    const motm = getMOTM(r.Date, r.Opponent, r.Team);
    return `<tr>
      <td>${r.Date}</td>
      <td><span class="badge badge-${xiClass(r.Team)}">${r.Team} XI</span></td>
      <td><strong>${r.Opponent}</strong></td>
      <td class="highlight">${r['Runs Conceded']}</td>
      <td>${r['Runs Scored']}/${r['Wickets Lost']}</td>
      <td class="text-green">Won by ${wktsLeft} wkt${wktsLeft!==1?'s':''}</td>
      <td>${topScorer(r)}</td>
      <td>${motm?'<span class="badge badge-motm">⭐ '+motm+'</span>':''}</td>
    </tr>`;
  }).join('');

  // Near misses (lost, sorted by deficit asc)
  const nearMisses = [...lost].map(r=>({...r, shortBy:(r['Runs Conceded']||0)-(r['Runs Scored']||0)}))
    .sort((a,b)=>a.shortBy-b.shortBy);
  document.querySelector('#tblFailedChases tbody').innerHTML = nearMisses.map(r=>{
    const motm = getMOTM(r.Date, r.Opponent, r.Team);
    return `<tr>
      <td>${r.Date}</td>
      <td><span class="badge badge-${xiClass(r.Team)}">${r.Team} XI</span></td>
      <td><strong>${r.Opponent}</strong></td>
      <td>${r['Runs Conceded']}</td>
      <td>${r['Runs Scored']}/${r['Wickets Lost']}</td>
      <td class="text-red" style="font-weight:700">${r.shortBy} run${r.shortBy!==1?'s':''}</td>
      <td>${topScorer(r)}</td>
      <td>${motm?'<span class="badge badge-motm">⭐ '+motm+'</span>':''}</td>
    </tr>`;
  }).join('');
}



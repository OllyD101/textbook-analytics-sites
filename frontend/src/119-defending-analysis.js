// ============================================================
// DEFENDING ANALYSIS (added to renderChasing)
// ============================================================
function renderDefending() {
  const allM = getFiltered(CRICKET_DATA.matches);
  const defending = allM.filter(r=>r['Bat/Field First']==='Bat' && (r.Result==='W'||r.Result==='L'));

  const won  = defending.filter(r=>r.Result==='W');
  const lost = defending.filter(r=>r.Result==='L');
  const winPct    = defending.length ? Math.round(won.length/defending.length*100) : 0;
  const avgScore  = defending.length ? Math.round(defending.reduce((s,r)=>s+(r['Runs Scored']||0),0)/defending.length)   : 0;
  const avgConc   = defending.length ? Math.round(defending.reduce((s,r)=>s+(r['Runs Conceded']||0),0)/defending.length) : 0;
  const highScore = defending.length ? Math.max(...defending.map(r=>r['Runs Scored']||0)) : 0;
  const lowestDef = won.length       ? Math.min(...won.map(r=>r['Runs Scored']||0))       : 0;

  document.getElementById('defend-kpis').innerHTML = `
    <div class="kpi"><div class="kpi-val">${defending.length}</div><div class="kpi-label">Defending Games</div></div>
    <div class="kpi green"><div class="kpi-val">${won.length}</div><div class="kpi-label">Successful Defences</div></div>
    <div class="kpi red"><div class="kpi-val" style="color:var(--red)">${lost.length}</div><div class="kpi-label">Failed Defences</div></div>
    <div class="kpi amber"><div class="kpi-val">${winPct}%</div><div class="kpi-label">Defence Win Rate</div></div>
    <div class="kpi blue"><div class="kpi-val">${avgScore}</div><div class="kpi-label">Avg Score Posted</div></div>
    <div class="kpi purple"><div class="kpi-val">${lowestDef}</div><div class="kpi-label">Lowest Score Defended</div></div>
  `;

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
    const games = defending.filter(r=>{const s=r['Runs Scored']||0; return s>=b.min&&s<=b.max;});
    const w=games.filter(r=>r.Result==='W'), l=games.filter(r=>r.Result==='L');
    const wp = games.length ? Math.round(w.length/games.length*100) : 0;
    const avgS = games.length ? Math.round(games.reduce((s,r)=>s+(r['Runs Scored']||0),0)/games.length)   : 0;
    const avgC = games.length ? Math.round(games.reduce((s,r)=>s+(r['Runs Conceded']||0),0)/games.length) : 0;
    // positive margin = defended (scored > conceded), negative = lost
    const avgMgn = games.length ? Math.round((games.reduce((s,r)=>s+(r['Runs Scored']||0),0) - games.reduce((s,r)=>s+(r['Runs Conceded']||0),0))/games.length) : 0;
    return {...b, played:games.length, won:w.length, lost:l.length, wp, avgS, avgC, avgMgn, games};
  }).filter(b=>b.played>0);
  _defBandData = bandData;

  makeChart('chartDefWR',{type:'bar',data:{
    labels:bandData.map(b=>b.label),
    datasets:[{label:'Win %',data:bandData.map(b=>b.wp),
      backgroundColor:bandData.map(b=>b.wp>=60?'#3fb950':b.wp>=40?'#f0a500':'#f85149')}]
  },options:{...chartOpts({plugins:{legend:{display:false}}}),
    scales:{x:{ticks:{color:'#8b949e'},grid:{color:'#21262d'}},
            y:{max:100,ticks:{color:'#8b949e',callback:v=>v+'%'},grid:{color:'#21262d'}}}}});

  makeChart('chartDefPlayed',{type:'bar',data:{
    labels:bandData.map(b=>b.label),
    datasets:[
      {label:'Won', data:bandData.map(b=>b.won),  backgroundColor:'#3fb950'},
      {label:'Lost',data:bandData.map(b=>b.lost), backgroundColor:'#f85149'},
    ]
  },options:{...chartOpts(),
    scales:{x:{stacked:true,ticks:{color:'#8b949e'},grid:{color:'#21262d'}},
            y:{stacked:true,ticks:{color:'#8b949e'},grid:{color:'#21262d'}}}}});

  document.querySelector('#tblDefBands tbody').innerHTML = bandData.map((b,i)=>`<tr class="clickable-row" onclick="openDefBand(${i})" title="Click to see games">
    <td><strong>${b.label}</strong></td>
    <td>${b.played}</td><td class="text-green">${b.won}</td><td class="text-red">${b.lost}</td>
    <td class="${b.wp>=50?'text-green':'text-red'}" style="font-weight:700">${b.wp}%</td>
    <td>${b.avgS}</td><td>${b.avgC}</td>
    <td class="${b.avgMgn>0?'text-green':'text-red'}">${b.avgMgn>0?'+'+b.avgMgn:b.avgMgn} runs</td>
  </tr>`).join('');

  // Best bowl spell in a match
  function bestBowl(r) {
    const spells = CRICKET_DATA.bowling.filter(b=>
      b.Date===r.Date && b.Team===r.Team && b.Opponent===r.Opponent && (b.Wickets||0)>0
    ).sort((a,b2)=>(b2.Wickets||0)-(a.Wickets||0)||(a.Runs||0)-(b2.Runs||0));
    if(!spells.length) return '—';
    const s=spells[0];
    return `${s.Bowler.split(' ').pop()} ${s.Wickets}/${s.Runs}`;
  }
  function topBat(r) {
    const innings = CRICKET_DATA.batting.filter(b=>
      b.Date===r.Date && b.Team===r.Team && b.Opponent===r.Opponent &&
      b.Dismissal!=='DNB' && typeof b.Runs==='number'
    ).sort((a,b2)=>b2.Runs-a.Runs);
    if(!innings.length) return '—';
    const t=innings[0];
    const no=['not out','retired not out'].includes((t.Dismissal||'').toLowerCase());
    return `${t.Batter.split(' ').pop()} ${t.Runs}${no?'*':''}`;
  }

  // Best defences — won, lowest total defended first (defending a small score is the achievement)
  const bestDef = [...won].sort((a,b)=>(a['Runs Scored']||0)-(b['Runs Scored']||0));
  document.querySelector('#tblBestDef tbody').innerHTML = bestDef.map(r=>{
    const margin = (r['Runs Scored']||0)-(r['Runs Conceded']||0);
    const wktsLeft = 10-(r['Wickets Taken']||0);
    const motm = getMOTM(r.Date,r.Opponent,r.Team);
    const marginLabel = wktsLeft>0 ? `Won by ${wktsLeft} wkt${wktsLeft!==1?'s':''}` : `Won by ${margin} run${margin!==1?'s':''}`;
    return `<tr>
      <td>${r.Date}</td>
      <td><span class="badge badge-${xiClass(r.Team)}">${r.Team} XI</span></td>
      <td><strong>${r.Opponent}</strong></td>
      <td class="highlight">${r['Runs Scored']}/${r['Wickets Lost']}</td>
      <td>${r['Runs Conceded']}/${r['Wickets Taken']}</td>
      <td class="text-green">${marginLabel}</td>
      <td>${topBat(r)}</td>
      <td>${bestBowl(r)}</td>
      <td>${motm?'<span class="badge badge-motm">⭐ '+motm+'</span>':''}</td>
    </tr>`;
  }).join('');

  // Scores that weren't enough — lost, sorted by score desc
  const defLost = [...lost].sort((a,b)=>(b['Runs Scored']||0)-(a['Runs Scored']||0));
  document.querySelector('#tblDefLost tbody').innerHTML = defLost.map(r=>{
    const wktsLeft = 10-(r['Wickets Taken']||0);
    const lostBy = wktsLeft>0 ? `Lost by ${wktsLeft} wkt${wktsLeft!==1?'s':''}` : `Lost by ${(r['Runs Conceded']||0)-(r['Runs Scored']||0)} runs`;
    const motm = getMOTM(r.Date,r.Opponent,r.Team);
    return `<tr>
      <td>${r.Date}</td>
      <td><span class="badge badge-${xiClass(r.Team)}">${r.Team} XI</span></td>
      <td><strong>${r.Opponent}</strong></td>
      <td>${r['Runs Scored']}/${r['Wickets Lost']}</td>
      <td>${r['Runs Conceded']}/${r['Wickets Taken']}</td>
      <td class="text-red">${lostBy}</td>
      <td>${motm?'<span class="badge badge-motm">⭐ '+motm+'</span>':''}</td>
    </tr>`;
  }).join('');
}


// ============================================================
// CHASING ANALYSIS
// ============================================================
function renderChasing() {
  // Only matches where Hessle fielded first (chased a target)
  const allM = getFiltered(CRICKET_DATA.matches);
  // the target is one more than they made
  const chasing = allM.filter(r=>r['Bat/Field First']==='Field' && (r.Result==='W'||r.Result==='L')).map(r=>Object.assign({}, r, {Target: (r['Runs Conceded']||0)+1}));

  const won   = chasing.filter(r=>r.Result==='W');
  const lost  = chasing.filter(r=>r.Result==='L');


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
    const games = chasing.filter(r=>{const t=r.Target; return t>=b.min&&t<=b.max;}).sort((a,c)=>a.Date<c.Date?1:-1);
    const w = games.filter(r=>r.Result==='W');
    const l = games.filter(r=>r.Result==='L');
    const wp = games.length ? Math.round(w.length/games.length*100) : 0;
    const avgT  = games.length ? Math.round(games.reduce((s,r)=>s+r.Target,0)/games.length) : 0;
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
  trRunsFront('chase', bandData, won, lost);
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
      <td class="highlight">${r.Target}</td>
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
      <td>${r.Target}</td>
      <td>${r['Runs Scored']}/${r['Wickets Lost']}</td>
      <td class="text-red" style="font-weight:700">${r.shortBy} run${r.shortBy!==1?'s':''}</td>
      <td>${topScorer(r)}</td>
      <td>${motm?'<span class="badge badge-motm">⭐ '+motm+'</span>':''}</td>
    </tr>`;
  }).join('');
}



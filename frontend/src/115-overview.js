// ============================================================
// OVERVIEW — NRR
// ============================================================
function renderNRR() {
  const m = getFiltered(CRICKET_DATA.matches);
  function parseOvers(o) {
    if(!o||o==='') return 0;
    const s=String(o); const parts=s.split('.');
    return parseInt(parts[0]||0)+(parseInt(parts[1]||0)/10)*10/6;
  }

  const totalRS=m.reduce((s,r)=>s+(r['Runs Scored']||0),0);
  const totalRC=m.reduce((s,r)=>s+(r['Runs Conceded']||0),0);
  const totalOB=m.reduce((s,r)=>s+parseOvers(r['Overs Batted']),0);
  const totalOBw=m.reduce((s,r)=>s+parseOvers(r['Overs Bowled']),0);
  const rrFor=totalOB>0?(totalRS/totalOB).toFixed(3):'-';
  const rrAgainst=totalOBw>0?(totalRC/totalOBw).toFixed(3):'-';
  const nrr=totalOB>0&&totalOBw>0?(totalRS/totalOB-totalRC/totalOBw).toFixed(3):'-';

  document.getElementById('nrr-kpis').innerHTML=`
    <div class="kpi ${parseFloat(nrr)>=0?'green':''}"><div class="kpi-val">${nrr}</div><div class="kpi-label">Overall NRR</div></div>
    <div class="kpi blue"><div class="kpi-val">${rrFor}</div><div class="kpi-label">Run Rate For</div></div>
    <div class="kpi"><div class="kpi-val">${rrAgainst}</div><div class="kpi-label">Run Rate Against</div></div>
    <div class="kpi amber"><div class="kpi-val">${Math.round(totalRS)}</div><div class="kpi-label">Total Runs Scored</div></div>
    <div class="kpi"><div class="kpi-val">${Math.round(totalRC)}</div><div class="kpi-label">Total Runs Conceded</div></div>
  `;

  const years=[...new Set(m.map(r=>r.Date.slice(0,4)))].sort();
  const nrrData=years.map(y=>{
    const ym=m.filter(r=>r.Date.slice(0,4)===y);
    const rs=ym.reduce((s,r)=>s+(r['Runs Scored']||0),0);
    const rc=ym.reduce((s,r)=>s+(r['Runs Conceded']||0),0);
    const ob=ym.reduce((s,r)=>s+parseOvers(r['Overs Batted']),0);
    const obw=ym.reduce((s,r)=>s+parseOvers(r['Overs Bowled']),0);
    const rrf=ob>0?rs/ob:0; const rra=obw>0?rc/obw:0;
    return {y,rs,rc,ob:ob.toFixed(1),obw:obw.toFixed(1),rrf:rrf.toFixed(3),rra:rra.toFixed(3),nrr:(rrf-rra).toFixed(3),matches:ym.length};
  });

  makeChart('chartNRR1',{type:'bar',data:{labels:years,datasets:[{label:'NRR',data:nrrData.map(d=>parseFloat(d.nrr)),backgroundColor:nrrData.map(d=>parseFloat(d.nrr)>=0?'#3fb950':'#f85149')}]},options:{...chartOpts({plugins:{legend:{display:false}}}),scales:{x:{ticks:{color:'#8b949e'},grid:{color:'#21262d'}},y:{ticks:{color:'#8b949e'},grid:{color:'#21262d',drawBorder:false},grace:'5%'}}}});

  makeChart('chartNRR2',{type:'bar',data:{labels:years,datasets:[
    {label:'Run Rate For',data:nrrData.map(d=>parseFloat(d.rrf)),backgroundColor:'#3fb950'},
    {label:'Run Rate Against',data:nrrData.map(d=>parseFloat(d.rra)),backgroundColor:'#f85149'}
  ]},options:chartOpts()});

  document.querySelector('#tblNRR tbody').innerHTML=nrrData.map(d=>`<tr>
    <td><strong>${d.y}</strong></td><td>${d.matches}</td>
    <td>${d.rs}</td><td>${d.ob}</td><td>${d.rrf}</td>
    <td>${d.rc}</td><td>${d.obw}</td><td>${d.rra}</td>
    <td class="${parseFloat(d.nrr)>=0?'text-green':'text-red'}" style="font-weight:700">${d.nrr}</td>
  </tr>`).join('');
}

// ============================================================
// OVERVIEW — CLOSE GAMES
// ============================================================
// a colour from the site's theme, for charts
function themeColor(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#8b949e'; }

function renderCloseGames() {
  const m = getFiltered(CRICKET_DATA.matches);
  // Close = decided by ≤20 runs (batting first result) or opponent lost last 2 wickets
  // We detect close run-chase: |scored-conceded|<=20 when batting second
  // Or last wicket standing: wickets lost=10 with margin ≤20, or wickets taken=10 with conceded close
  const close=[], comfortable=[];
  m.forEach(r=>{
    if(r.Result!=='W'&&r.Result!=='L') return;
    const hesslesBatFirst = r['Bat/Field First']==='Bat';
    const scored   = r['Runs Scored']||0;
    const conceded = r['Runs Conceded']||0;
    const wktsTaken = r['Wickets Taken']||0; // wickets Hessle bowlers took
    const wktsLost  = r['Wickets Lost']||0;  // wickets Hessle batters lost

    // Bat/Field First = what HESSLE did first
    // Hessle BATS first  → set a total → WIN by runs, LOSS by wickets (opponent chased)
    // Hessle FIELDS first → opponent set total → WIN by wickets (Hessle chased), LOSS by runs

    let margin, marginLabel, isClose;

    if(hesslesBatFirst) {
      if(r.Result==='W') {
        // Hessle set total, defended it — won by runs
        margin = scored - conceded;
        marginLabel = margin + ' run' + (margin!==1?'s':'');
        isClose = margin <= 20;
      } else {
        // Opponent chased Hessle's total — lost by wickets opponent had remaining
        margin = 10 - wktsTaken;
        marginLabel = margin + ' wicket' + (margin!==1?'s':'');
        isClose = margin <= 2;
      }
    } else {
      // Hessle fielded first — opponent set total, Hessle chased
      if(r.Result==='W') {
        // Hessle chased successfully — won by wickets Hessle had remaining
        margin = 10 - wktsLost;
        marginLabel = margin + ' wicket' + (margin!==1?'s':'');
        isClose = margin <= 2;
      } else {
        // Hessle couldn't reach the target — lost by runs
        margin = conceded - scored;
        marginLabel = margin + ' run' + (margin!==1?'s':'');
        isClose = margin <= 20;
      }
    }

    if(isClose) close.push({...r, margin, marginLabel, hesslesBatFirst});
    else comfortable.push(r);
  });

  const cw=close.filter(r=>r.Result==='W').length, comw=comfortable.filter(r=>r.Result==='W').length;
  const cpct=close.length?Math.round(cw/close.length*100):0;
  const compct=comfortable.length?Math.round(comw/comfortable.length*100):0;

  document.getElementById('close-kpis').innerHTML=`
    <div class="kpi"><div class="kpi-val">${close.length}</div><div class="kpi-label">Close Games</div></div>
    <div class="kpi ${cpct>=50?'green':''}"><div class="kpi-val">${cpct}%</div><div class="kpi-label">Win % in Close Games</div></div>
    <div class="kpi amber"><div class="kpi-val">${comfortable.length}</div><div class="kpi-label">Comfortable Games</div></div>
    <div class="kpi ${compct>=50?'green':''}"><div class="kpi-val">${compct}%</div><div class="kpi-label">Win % Comfortable</div></div>
    <div class="kpi"><div class="kpi-val">${cw}</div><div class="kpi-label">Close Game Wins</div></div>
    <div class="kpi red"><div class="kpi-val">${close.length-cw}</div><div class="kpi-label">Close Game Losses</div></div>
  `;

  makeChart('chartClose1',{type:'bar',data:{labels:['Close (≤20 runs/2 wkts)','Comfortable'],datasets:[
    {label:'Win %',data:[cpct,compct],backgroundColor:[cpct,compct].map(v => v >= 50 ? themeColor('--green') : themeColor('--red')),borderRadius:4}
  ]},options:{...chartOpts({plugins:{legend:{display:false}}}),scales:{x:{ticks:{color:'#8b949e'},grid:{color:'#21262d'}},y:{max:100,ticks:{color:'#8b949e',callback:v=>v+'%'},grid:{color:'#21262d'}}}}});

  // Margin distribution buckets

  // Close game record by season
  const closeYears=[...new Set(m.map(r=>r.Date.slice(0,4)))].sort();
  const closeWinsBySeason=closeYears.map(y=>close.filter(r=>r.Date.slice(0,4)===y&&r.Result==='W').length);
  const closeLossesBySeason=closeYears.map(y=>close.filter(r=>r.Date.slice(0,4)===y&&r.Result==='L').length);
  const closePlayedBySeason=closeYears.map(y=>close.filter(r=>r.Date.slice(0,4)===y).length);
  const closeWinPctBySeason=closeYears.map((y,i)=>closePlayedBySeason[i]>0?Math.round(closeWinsBySeason[i]/closePlayedBySeason[i]*100):null);
  makeChart('chartClose2',{
    type:'bar',
    data:{
      labels:closeYears,
      datasets:[
        {label:'Close Wins',data:closeWinsBySeason,backgroundColor:themeColor('--green'),stack:'a'},
        {label:'Close Losses',data:closeLossesBySeason,backgroundColor:themeColor('--red'),stack:'a'},
        {type:'line',label:'Win %',data:closeWinPctBySeason,borderColor:themeColor('--accent2'),backgroundColor:'transparent',
         pointBackgroundColor:themeColor('--accent2'),pointRadius:5,tension:0.3,yAxisID:'y2',borderWidth:2}
      ]
    },
    options:{
      responsive:true,maintainAspectRatio:false,
      plugins:{legend:{labels:{color:'#8b949e',font:{size:11}}}},
      scales:{
        x:{stacked:true,ticks:{color:'#8b949e'},grid:{color:'#21262d'}},
        y:{stacked:true,ticks:{color:'#8b949e'},grid:{color:'#21262d'},title:{display:true,text:'Matches',color:'#8b949e',font:{size:11}}},
        y2:{position:'right',min:0,max:100,ticks:{color:themeColor('--accent2'),callback:v=>v+'%'},grid:{display:false},title:{display:true,text:'Win %',color:themeColor('--accent2'),font:{size:11}}}
      }
    }
  });

  const sorted=[...close].sort((a,b)=>a.margin-b.margin);
  document.querySelector('#tblClose tbody').innerHTML=sorted.map(r=>{
    const motm=getMOTM(r.Date,r.Opponent,r.Team);
    return `<tr>
      <td>${r.Date}</td>
      <td><span class="badge badge-${xiClass(r.Team)}">${r.Team} XI</span></td>
      <td>${r.Opponent}</td>
      <td><span class="badge badge-${r.Result==='W'?'w':'l'}">${r.Result}</span></td>
      <td>${r['Runs Scored']}/${r['Wickets Lost']}</td>
      <td>${r['Runs Conceded']}/${r['Wickets Taken']}</td>
      <td class="${r.Result==='W'?'text-green':'text-red'}" style="font-weight:600">${r.Result==='W'?'Won by':'Lost by'} ${r.marginLabel}</td>
      <td>${motm?`<span class="badge badge-motm">⭐ ${motm}</span>`:''}</td>
    </tr>`;
  }).join('');
}


// ============================================================
// OVERVIEW — HOME vs AWAY
// ============================================================
function renderHomeAway() {
  const m = getFiltered(CRICKET_DATA.matches);
  const home = m.filter(r=>r['Home/Away']==='Home');
  const away = m.filter(r=>r['Home/Away']==='Away');
  const hw=home.filter(r=>r.Result==='W').length, aw=away.filter(r=>r.Result==='W').length;
  const hpct=home.length?Math.round(hw/home.length*100):0;
  const apct=away.length?Math.round(aw/away.length*100):0;
  const havg=home.length?Math.round(home.reduce((s,r)=>s+(r['Runs Scored']||0),0)/home.length):0;
  const aavg=away.length?Math.round(away.reduce((s,r)=>s+(r['Runs Scored']||0),0)/away.length):0;
  const hcon=home.length?Math.round(home.reduce((s,r)=>s+(r['Runs Conceded']||0),0)/home.length):0;
  const acon=away.length?Math.round(away.reduce((s,r)=>s+(r['Runs Conceded']||0),0)/away.length):0;

  document.getElementById('ha-kpis').innerHTML = `
    <div class="kpi green"><div class="kpi-val">${hpct}%</div><div class="kpi-label">Home Win %</div></div>
    <div class="kpi blue"><div class="kpi-val">${apct}%</div><div class="kpi-label">Away Win %</div></div>
    <div class="kpi"><div class="kpi-val">${havg}</div><div class="kpi-label">Avg Home Score</div></div>
    <div class="kpi amber"><div class="kpi-val">${aavg}</div><div class="kpi-label">Avg Away Score</div></div>
    <div class="kpi"><div class="kpi-val">${hcon}</div><div class="kpi-label">Avg Conceded Home</div></div>
    <div class="kpi"><div class="kpi-val">${acon}</div><div class="kpi-label">Avg Conceded Away</div></div>
    <div class="kpi"><div class="kpi-val">${home.length}</div><div class="kpi-label">Home Matches</div></div>
    <div class="kpi"><div class="kpi-val">${away.length}</div><div class="kpi-label">Away Matches</div></div>
  `;

  const years = [...new Set(m.map(r=>r.Date.slice(0,4)))].sort();

  // Win rate by season
  makeChart('chartHA1',{type:'bar',data:{labels:years,datasets:[
    {label:'Home Win%',data:years.map(y=>{const h=home.filter(r=>r.Date.slice(0,4)===y);return h.length?Math.round(h.filter(r=>r.Result==='W').length/h.length*100):0;}),backgroundColor:'#3fb950'},
    {label:'Away Win%',data:years.map(y=>{const a=away.filter(r=>r.Date.slice(0,4)===y);return a.length?Math.round(a.filter(r=>r.Result==='W').length/a.length*100):0;}),backgroundColor:'#58a6ff'}
  ]},options:{...chartOpts(),scales:{x:{ticks:{color:'#8b949e'},grid:{color:'#21262d'}},y:{max:100,ticks:{color:'#8b949e',callback:v=>v+'%'},grid:{color:'#21262d'}}}}});

  // Avg scored by season
  makeChart('chartHA2',{type:'bar',data:{labels:years,datasets:[
    {label:'Home Avg Scored',data:years.map(y=>{const h=home.filter(r=>r.Date.slice(0,4)===y);return h.length?Math.round(h.reduce((s,r)=>s+(r['Runs Scored']||0),0)/h.length):0;}),backgroundColor:'#3fb950'},
    {label:'Away Avg Scored',data:years.map(y=>{const a=away.filter(r=>r.Date.slice(0,4)===y);return a.length?Math.round(a.reduce((s,r)=>s+(r['Runs Scored']||0),0)/a.length):0;}),backgroundColor:'#58a6ff'}
  ]},options:chartOpts()});

  // Batting position avg — home vs away
  const homeDates = new Set(home.map(r=>r.Date+'|'+r.Team+'|'+r.Opponent));
  const awayDates = new Set(away.map(r=>r.Date+'|'+r.Team+'|'+r.Opponent));
  const allBat = getFiltered(CRICKET_DATA.batting).filter(r=>r.Dismissal!=='DNB'&&r.Pos>=1&&r.Pos<=11&&typeof r.Runs==='number');

  function posAvgHA(dateSet) {
    const byPos={};
    allBat.filter(r=>dateSet.has(r.Date+'|'+r.Team+'|'+r.Opponent)).forEach(r=>{
      const p=Math.round(r.Pos);
      if(!byPos[p]) byPos[p]={runs:0,inn:0};
      byPos[p].runs+=r.Runs; byPos[p].inn++;
    });
    return Array.from({length:11},(_,i)=>i+1).map(p=>byPos[p]&&byPos[p].inn>0?+(byPos[p].runs/byPos[p].inn).toFixed(1):0);
  }

  const posLabels = Array.from({length:11},(_,i)=>'#'+(i+1));
  const posOptsHA = {...chartOpts({plugins:{legend:{display:false}}}),
    scales:{x:{ticks:{color:'#8b949e'},grid:{color:'#21262d'}},y:{ticks:{color:'#8b949e'},grid:{color:'#21262d'},title:{display:true,text:'Avg Runs',color:'#8b949e',font:{size:10}}}}};

  makeChart('chartHAPos1',{type:'bar',data:{labels:posLabels,datasets:[
    {label:'Home',data:posAvgHA(homeDates),backgroundColor:'#3fb950'},
    {label:'Away',data:posAvgHA(awayDates),backgroundColor:'#58a6ff'}
  ]},options:{...posOptsHA,plugins:{legend:{labels:{color:'#8b949e',font:{size:11}}}}}});

  // Season table
  const tbody = document.querySelector('#tblHA tbody');
  tbody.innerHTML = years.map(y=>{
    const yh=home.filter(r=>r.Date.slice(0,4)===y), ya=away.filter(r=>r.Date.slice(0,4)===y);
    const yhw=yh.filter(r=>r.Result==='W').length, yaw=ya.filter(r=>r.Result==='W').length;
    return `<tr><td><strong>${y}</strong></td>
      <td>${yh.length}</td><td class="text-green">${yhw}</td>
      <td class="${yh.length&&Math.round(yhw/yh.length*100)>=50?'text-green':'text-red'}">${yh.length?Math.round(yhw/yh.length*100):0}%</td>
      <td>${yh.length?Math.round(yh.reduce((s,r)=>s+(r['Runs Scored']||0),0)/yh.length):'-'}</td>
      <td>${ya.length}</td><td class="text-green">${yaw}</td>
      <td class="${ya.length&&Math.round(yaw/ya.length*100)>=50?'text-green':'text-red'}">${ya.length?Math.round(yaw/ya.length*100):0}%</td>
      <td>${ya.length?Math.round(ya.reduce((s,r)=>s+(r['Runs Scored']||0),0)/ya.length):'-'}</td>
    </tr>`;
  }).join('');
}


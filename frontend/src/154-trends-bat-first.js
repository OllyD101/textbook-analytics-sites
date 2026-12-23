// ============================================================
// OVERVIEW — BAT FIRST / SECOND
// ============================================================
function renderBatFirst() {
  const m = getFiltered(CRICKET_DATA.matches);
  const batFirst  = m.filter(r=>r['Bat/Field First']==='Bat');
  const fieldFirst = m.filter(r=>r['Bat/Field First']==='Field');


  trTossFront(m);

  const years = [...new Set(m.map(r=>r.Date.slice(0,4)))].sort();

  // Win rate by season
  makeChart('chartBF1',{type:'bar',data:{labels:years,datasets:[
    {label:'Bat First Win%', data:years.map(y=>{const g=batFirst.filter(r=>r.Date.slice(0,4)===y);return g.length?Math.round(g.filter(r=>r.Result==='W').length/g.length*100):0;}), backgroundColor:'#3fb950'},
    {label:'Field First Win%',data:years.map(y=>{const g=fieldFirst.filter(r=>r.Date.slice(0,4)===y);return g.length?Math.round(g.filter(r=>r.Result==='W').length/g.length*100):0;}), backgroundColor:'#58a6ff'}
  ]},options:{...chartOpts(),scales:{x:{ticks:{color:'#8b949e'},grid:{color:'#21262d'}},y:{max:100,ticks:{color:'#8b949e',callback:v=>v+'%'},grid:{color:'#21262d'}}}}});

  // Avg scored by season
  makeChart('chartBF2',{type:'bar',data:{labels:years,datasets:[
    {label:'Bat First Avg',  data:years.map(y=>{const g=batFirst.filter(r=>r.Date.slice(0,4)===y);  return g.length?Math.round(g.reduce((s,r)=>s+(r['Runs Scored']||0),0)/g.length):0;}), backgroundColor:'#3fb950'},
    {label:'Field First Avg',data:years.map(y=>{const g=fieldFirst.filter(r=>r.Date.slice(0,4)===y);return g.length?Math.round(g.reduce((s,r)=>s+(r['Runs Scored']||0),0)/g.length):0;}), backgroundColor:'#58a6ff'}
  ]},options:chartOpts()});

  // Batting position avg runs — bat first vs field first
  // Get match dates for each scenario to filter batting rows
  const batFirstDates  = new Set(batFirst.map(r=>r.Date+'|'+r.Team+'|'+r.Opponent));
  const fieldFirstDates= new Set(fieldFirst.map(r=>r.Date+'|'+r.Team+'|'+r.Opponent));
  const allBat = getFiltered(CRICKET_DATA.batting).filter(r=>r.Dismissal!=='DNB'&&r.Pos>=1&&r.Pos<=11&&typeof r.Runs==='number');

  function posAvgData(dateSet) {
    const byPos={};
    allBat.filter(r=>dateSet.has(r.Date+'|'+r.Team+'|'+r.Opponent)).forEach(r=>{
      const p=Math.round(r.Pos);
      if(!byPos[p]) byPos[p]={runs:0,inn:0};
      byPos[p].runs+=r.Runs; byPos[p].inn++;
    });
    return Array.from({length:11},(_,i)=>i+1).map(p=>byPos[p]&&byPos[p].inn>0?+(byPos[p].runs/byPos[p].inn).toFixed(1):0);
  }

  const posLabels = Array.from({length:11},(_,i)=>'#'+(i+1));
  const posOptsBF = {...chartOpts({plugins:{legend:{display:false}}}),
    scales:{x:{ticks:{color:'#8b949e'},grid:{color:'#21262d'}},y:{ticks:{color:'#8b949e'},grid:{color:'#21262d'},title:{display:true,text:'Avg Runs',color:'#8b949e',font:{size:10}}}}};

  makeChart('chartBFPos1',{type:'bar',data:{labels:posLabels,datasets:[
    {label:'Bat First',  data:posAvgData(batFirstDates),  backgroundColor:'#3fb950'},
    {label:'Field First',data:posAvgData(fieldFirstDates),backgroundColor:'#58a6ff'}
  ]},options:{...posOptsBF,plugins:{legend:{labels:{color:'#8b949e',font:{size:11}}}}}});

  // Season table
  const tbody = document.querySelector('#tblBF tbody');
  tbody.innerHTML = years.map(y=>{
    const ybf=batFirst.filter(r=>r.Date.slice(0,4)===y), yff=fieldFirst.filter(r=>r.Date.slice(0,4)===y);
    const bfw=ybf.filter(r=>r.Result==='W').length, ffw=yff.filter(r=>r.Result==='W').length;
    return `<tr><td><strong>${y}</strong></td>
      <td>${ybf.length}</td><td class="text-green">${bfw}</td>
      <td class="${ybf.length&&Math.round(bfw/ybf.length*100)>=50?'text-green':'text-red'}">${ybf.length?Math.round(bfw/ybf.length*100):0}%</td>
      <td>${ybf.length?Math.round(ybf.reduce((s,r)=>s+(r['Runs Scored']||0),0)/ybf.length):'-'}</td>
      <td>${yff.length}</td><td class="text-green">${ffw}</td>
      <td class="${yff.length&&Math.round(ffw/yff.length*100)>=50?'text-green':'text-red'}">${yff.length?Math.round(ffw/yff.length*100):0}%</td>
      <td>${yff.length?Math.round(yff.reduce((s,r)=>s+(r['Runs Scored']||0),0)/yff.length):'-'}</td>
    </tr>`;
  }).join('');
}


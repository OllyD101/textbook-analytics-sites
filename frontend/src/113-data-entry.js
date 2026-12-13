// ============================================================
// DATA ENTRY
// ============================================================
// ============================================================
// TABLE SORT & SEARCH
// ============================================================
let sortState={};
function sortTable(tableId,colIdx) {
  if (typeof tableFull === 'function') tableFull(tableId);     // every row, not just those drawn so far
  const table=document.getElementById(tableId);
  const tbody=table.querySelector('tbody');
  const rows=Array.from(tbody.querySelectorAll('tr:not(.show-more-row)'));
  const key=tableId+colIdx, asc=sortState[key]!==true;
  sortState[key]=asc;
  table.querySelectorAll('thead th').forEach((th,i)=>{th.classList.remove('sort-asc','sort-desc');if(i===colIdx)th.classList.add(asc?'sort-asc':'sort-desc');});
  rows.sort((a,b)=>{
    const av=_cellSortText(a.cells[colIdx]), bv=_cellSortText(b.cells[colIdx]);
    const an=parseFloat(av.replace(/[^0-9.-]/g,'')), bn=parseFloat(bv.replace(/[^0-9.-]/g,''));
    if(!isNaN(an)&&!isNaN(bn)) return asc?an-bn:bn-an;
    return asc?av.localeCompare(bv):bv.localeCompare(av);
  });
  rows.forEach(r=>tbody.appendChild(r));
  // Re-apply the row-limit/show-more logic against the NEW sort order — otherwise
  // whichever rows happened to be hidden under the old order stay hidden, so a
  // re-sort can show a stale, incorrect "top 25" instead of the true top 25.
  if (tableShownRows[tableId] !== undefined) applyTableLimit(tableId);
}
function filterTableSearch(tableId,query) {
  const q=query.toLowerCase();
  if (q && typeof tableFull === 'function') tableFull(tableId);  // search every row, not just those drawn so far
  const tbody = document.querySelector('#'+tableId+' tbody');
  if(!tbody) return;
  if (q === '' && tableShownRows[tableId] !== undefined) {
    // No active search — restore the normal row-limit view instead of showing everything.
    tbody.querySelectorAll('tr:not(.show-more-row)').forEach(row=>{row.style.display='';});
    applyTableLimit(tableId);
    return;
  }
  tbody.querySelectorAll('tr:not(.show-more-row)').forEach(row=>{row.style.display=row.textContent.toLowerCase().includes(q)?'':'none';});
  // While actively searching, hide the "show more" control and don't let the
  // page-size limit re-hide genuine search matches beyond the default page size.
  const showMoreRow = tbody.querySelector('.show-more-row');
  if (showMoreRow) showMoreRow.style.display = 'none';
}

// ============================================================
// OVERVIEW — BAT FIRST / SECOND
// ============================================================
function renderBatFirst() {
  const m = getFiltered(CRICKET_DATA.matches);
  const batFirst  = m.filter(r=>r['Bat/Field First']==='Bat');
  const fieldFirst = m.filter(r=>r['Bat/Field First']==='Field');

  const bf_w   = batFirst.filter(r=>r.Result==='W').length;
  const ff_w   = fieldFirst.filter(r=>r.Result==='W').length;
  const bf_avg = batFirst.length  ? Math.round(batFirst.reduce((s,r)=>s+(r['Runs Scored']||0),0)/batFirst.length)  : 0;
  const ff_avg = fieldFirst.length? Math.round(fieldFirst.reduce((s,r)=>s+(r['Runs Scored']||0),0)/fieldFirst.length): 0;
  const bf_pct = batFirst.length  ? Math.round(bf_w/batFirst.length*100)  : 0;
  const ff_pct = fieldFirst.length? Math.round(ff_w/fieldFirst.length*100): 0;
  const bf_con = batFirst.length  ? Math.round(batFirst.reduce((s,r)=>s+(r['Runs Conceded']||0),0)/batFirst.length)  : 0;
  const ff_con = fieldFirst.length? Math.round(fieldFirst.reduce((s,r)=>s+(r['Runs Conceded']||0),0)/fieldFirst.length): 0;

  document.getElementById('bf-kpis').innerHTML = `
    <div class="kpi green"><div class="kpi-val">${bf_pct}%</div><div class="kpi-label">Win % Batting First</div></div>
    <div class="kpi blue"><div class="kpi-val">${ff_pct}%</div><div class="kpi-label">Win % Fielding First</div></div>
    <div class="kpi"><div class="kpi-val">${bf_avg}</div><div class="kpi-label">Avg Score Bat First</div></div>
    <div class="kpi amber"><div class="kpi-val">${ff_avg}</div><div class="kpi-label">Avg Score Field First</div></div>
    <div class="kpi"><div class="kpi-val">${bf_con}</div><div class="kpi-label">Avg Conceded Bat First</div></div>
    <div class="kpi"><div class="kpi-val">${ff_con}</div><div class="kpi-label">Avg Conceded Field First</div></div>
    <div class="kpi"><div class="kpi-val">${batFirst.length}</div><div class="kpi-label">Times Batted First</div></div>
    <div class="kpi"><div class="kpi-val">${fieldFirst.length}</div><div class="kpi-label">Times Fielded First</div></div>
  `;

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


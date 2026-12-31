// ============================================================
// OVERVIEW — NRR
// ============================================================
// overs as a decimal: 24.3 is 24 and a half
function _ovDec(o) {
  if(!o||o==='') return 0;
  const s=String(o); const parts=s.split('.');
  return parseInt(parts[0]||0)+(parseInt(parts[1]||0)/10)*10/6;
}
// Run rates need both innings' overs: 85 older games have runs but no overs, and counting those runs gave 11 an over for 2007
function _nrrGames(L) { return L.filter(function(r) { return _ovDec(r['Overs Batted']) > 0 && _ovDec(r['Overs Bowled']) > 0; }); }
function renderNRR() {
  const all = getFiltered(CRICKET_DATA.matches), m = _nrrGames(all);

  trNrrFront(m, all.length);

  const years=[...new Set(m.map(r=>r.Date.slice(0,4)))].sort();
  const nrrData=years.map(y=>{
    const ym=m.filter(r=>r.Date.slice(0,4)===y);
    const rs=ym.reduce((s,r)=>s+(r['Runs Scored']||0),0);
    const rc=ym.reduce((s,r)=>s+(r['Runs Conceded']||0),0);
    const ob=ym.reduce((s,r)=>s+_ovDec(r['Overs Batted']),0);
    const obw=ym.reduce((s,r)=>s+_ovDec(r['Overs Bowled']),0);
    const rrf=ob>0?rs/ob:0; const rra=obw>0?rc/obw:0;
    return {y,rs,rc,ob:ob.toFixed(1),obw:obw.toFixed(1),rrf:rrf.toFixed(3),rra:rra.toFixed(3),nrr:(rrf-rra).toFixed(3),matches:ym.length};
  });

  makeChart('chartNRR1',{data:{labels:years,datasets:[{label:'NRR',data:nrrData.map(d=>parseFloat(d.nrr)),backgroundColor:nrrData.map(d=>parseFloat(d.nrr)>=0?'#3fb950':'#f85149')}]}});

  makeChart('chartNRR2',{data:{labels:years,datasets:[
    {label:'Run Rate For',data:nrrData.map(d=>parseFloat(d.rrf)),backgroundColor:'#3fb950'},
    {label:'Run Rate Against',data:nrrData.map(d=>parseFloat(d.rra)),backgroundColor:'#f85149'}
  ]}});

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
  const {close, other: comfortable} = _trClose(m);   // 20 runs or fewer, or 2 wickets or fewer
  const cw=close.filter(r=>r.Result==='W').length, comw=comfortable.filter(r=>r.Result==='W').length;
  const cpct=close.length?Math.round(cw/close.length*100):0;
  const compct=comfortable.length?Math.round(comw/comfortable.length*100):0;

  trCloseFront(close, comfortable);

  makeChart('chartClose1',{data:{labels:['Close (≤20 runs/2 wkts)','Comfortable'],datasets:[
    {label:'Win %',data:[cpct,compct],backgroundColor:[cpct,compct].map(v => v >= 50 ? themeColor('--green') : themeColor('--red')),borderRadius:4}
  ]}});

  // Margin distribution buckets

  // Close game record by season
  const closeYears=[...new Set(m.map(r=>r.Date.slice(0,4)))].sort();
  const closeWinsBySeason=closeYears.map(y=>close.filter(r=>r.Date.slice(0,4)===y&&r.Result==='W').length);
  const closeLossesBySeason=closeYears.map(y=>close.filter(r=>r.Date.slice(0,4)===y&&r.Result==='L').length);
  const closePlayedBySeason=closeYears.map(y=>close.filter(r=>r.Date.slice(0,4)===y).length);
  const closeWinPctBySeason=closeYears.map((y,i)=>closePlayedBySeason[i]>0?Math.round(closeWinsBySeason[i]/closePlayedBySeason[i]*100):null);
  makeChart('chartClose2',{
    data:{
      labels:closeYears,
      datasets:[
        {label:'Close Wins',data:closeWinsBySeason,backgroundColor:themeColor('--green'),stack:'a'},
        {label:'Close Losses',data:closeLossesBySeason,backgroundColor:themeColor('--red'),stack:'a'},
        {type:'line',label:'Win %',data:closeWinPctBySeason,borderColor:themeColor('--accent2'),backgroundColor:'transparent',
         pointBackgroundColor:themeColor('--accent2'),pointRadius:5,tension:0.3,yAxisID:'y2',borderWidth:2}
      ]
    },options:{stacked:true}});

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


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
  const {pairs,cb}=_fldPairs();
  document.querySelector('#tblBowlField tbody').innerHTML=pairs.concat(cb).sort((a,b)=>b.v-a.v).slice(0,20).map(p=>`<tr>
    <td><strong>${p.bowler}</strong></td><td>${p.name===p.bowler?'Caught and bowled':'<strong>'+p.name+'</strong>'}</td>
    <td class="highlight">${p.v}</td>
  </tr>`).join('');
}

// ============================================================
// HOOK ALL NEW RENDERS INTO renderAll + initialisation
// ============================================================



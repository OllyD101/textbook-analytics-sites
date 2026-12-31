// ============================================================
// BATTING — BY POSITION
// ============================================================
var _posBatFilter = null; // active position filter (number) or null
var _posBatTableRows = [];

function renderBatByPosition() {
  const rows=getFiltered(CRICKET_DATA.batting).filter(r=>r.Dismissal!=='DNB'&&r.Pos>=1&&r.Pos<=11&&typeof r.Runs==='number');
  // Best at each position
  const posPlayer={};
  rows.forEach(r=>{
    const p=Math.round(r.Pos), pl=r.Batter;
    if(!posPlayer[p]) posPlayer[p]={};
    if(!posPlayer[p][pl]) posPlayer[p][pl]={runs:0,inn:0,ducks:0,hs:0,fifties:0};
    const v=posPlayer[p][pl];
    v.runs+=r.Runs; v.inn++; v.hs=Math.max(v.hs,r.Runs);
    if(r.Runs===0&&!['not out','retired not out'].includes((r.Dismissal||'').toLowerCase())) v.ducks++;
    if(r.Runs>=50&&r.Runs<100) v.fifties++;
  });

  const tableRows=[];
  for(let pos=1;pos<=11;pos++){
    if(!posPlayer[pos]) continue;
    Object.entries(posPlayer[pos]).filter(([,v])=>v.inn>=5).forEach(([pl,v])=>{
      const avg=(v.runs/v.inn).toFixed(1);
      const duckPct=Math.round(v.ducks/v.inn*100);
      const twentyPlus=rows.filter(r=>Math.round(r.Pos)===pos&&r.Batter===pl&&r.Runs>=20).length;
      const twentyPct=Math.round(twentyPlus/v.inn*100);
      tableRows.push({pos,pl,inn:v.inn,runs:v.runs,avg,hs:v.hs,fifties:v.fifties,ducks:v.ducks,duckPct,twentyPct});
    });
  }
  _posBatTableRows = tableRows; // keep full set around for filtering

  // Charts
  const posLabels=Array.from({length:11},(_,i)=>i+1);
  const allByPos={};
  rows.forEach(r=>{const p=Math.round(r.Pos);if(!allByPos[p])allByPos[p]={runs:0,inn:0,ducks:0,notout:0};allByPos[p].runs+=r.Runs;allByPos[p].inn++;if(r.Runs===0&&!['not out','retired not out'].includes((r.Dismissal||'').toLowerCase()))allByPos[p].ducks++;});
  makeChart('chartPosAvg',{type:'bar',data:{labels:posLabels.map(p=>'#'+p),datasets:[{label:'Avg Runs',data:posLabels.map(p=>allByPos[p]&&allByPos[p].inn>0?(allByPos[p].runs/allByPos[p].inn).toFixed(1):0),backgroundColor:'#c5202f'}]},options:{...chartOpts({plugins:{legend:{display:false}},onClick:function(evt,elements){
    if(!elements||!elements.length) return;
    var pos = posLabels[elements[0].index];
    applyPosBatFilter(pos);
  }}),scales:{x:{ticks:{color:'#8b949e'},grid:{color:'#21262d'}},y:{ticks:{color:'#8b949e'},grid:{color:'#21262d'}}}}});
  makeChart('chartPosDuck',{type:'bar',data:{labels:posLabels.map(p=>'#'+p),datasets:[{label:'Duck %',data:posLabels.map(p=>allByPos[p]&&allByPos[p].inn>0?Math.round(allByPos[p].ducks/allByPos[p].inn*100):0),backgroundColor:'#f85149aa'}]},options:{...chartOpts({plugins:{legend:{display:false}}}),scales:{x:{ticks:{color:'#8b949e'},grid:{color:'#21262d'}},y:{max:100,ticks:{color:'#8b949e',callback:v=>v+'%'},grid:{color:'#21262d'}}}}});

  renderPosBatTable();
  updatePosBarHighlight();
}

// All bars full colour; once a position is clicked, it stays bright and the rest fade (both position charts)
function updatePosBarHighlight() {
  ['chartPosAvg', 'chartPosDuck'].forEach(function(id) {
    var ch = chartInstances[id]; if (!ch) return;
    var ds = ch.data.datasets[0];
    if (!ds._solid) { var c = Array.isArray(ds.backgroundColor) ? ds.backgroundColor[0] : ds.backgroundColor; ds._solid = /^#[0-9a-f]{6}/i.test(c) ? c.slice(0, 7) : c; }
    ds.backgroundColor = ch.data.labels.map(function(l, i) {
      return (_posBatFilter === null || _posBatFilter === i + 1) ? ds._solid : _rgba(ds._solid, 0.25);
    });
    ch.update('none');
  });
}

function renderPosBatTable() {
  var tableRows = (_posBatTableRows||[]).slice();
  if (_posBatFilter !== null) tableRows = tableRows.filter(function(r){ return r.pos === _posBatFilter; });
  tableRows.sort((a,b)=>a.pos-b.pos||(parseFloat(b.avg)-parseFloat(a.avg)));
  document.querySelector('#tblPosBat tbody').innerHTML=tableRows.map(r=>`<tr>
    <td><strong>#${r.pos}</strong></td><td>${r.pl}</td><td>${r.inn}</td>
    <td class="highlight">${r.runs}</td><td>${r.avg}</td><td>${r.hs}</td><td>${r.fifties}</td>
    <td>${r.ducks}</td><td class="${r.duckPct>20?'text-red':''}">${r.duckPct}%</td>
    <td class="${r.twentyPct>=40?'text-green':''}">${r.twentyPct}%</td>
  </tr>`).join('');
  var bar = document.getElementById('posBatFilterBar');
  var label = document.getElementById('posBatFilterLabel');
  if (_posBatFilter !== null) {
    bar.style.display = 'flex';
    label.textContent = '#' + _posBatFilter;
  } else {
    bar.style.display = 'none';
  }
  if (typeof initTableLimit === 'function') initTableLimit('tblPosBat');
}

function applyPosBatFilter(pos) {
  _posBatFilter = (_posBatFilter === pos) ? null : pos; // clicking the same bar again toggles it off
  renderPosBatTable();
  updatePosBarHighlight();
  document.getElementById('tblPosBat').scrollIntoView({behavior:'smooth', block:'nearest'});
}

function clearPosBatFilter() {
  _posBatFilter = null;
  renderPosBatTable();
  updatePosBarHighlight();
}




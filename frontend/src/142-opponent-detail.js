// ============================================================
// OPPONENTS
// ============================================================



function filterOppSearch(q) {
  q=q.toLowerCase();
  document.querySelectorAll('#opp-cards-grid .opp-card').forEach(card=>{
    card.style.display=card.querySelector('.opp-name').textContent.toLowerCase().includes(q)?'':'none';
  });
  document.querySelectorAll('#tblOpponents tbody tr').forEach(row=>{
    row.style.display=row.textContent.toLowerCase().includes(q)?'':'none';
  });
}

function openOppDetail(opponent) {
  const m = getFiltered(CRICKET_DATA.matches).filter(r=>r.Opponent===opponent);
  if(!m.length) return;
  updateURL({page:'opponents', opponent:opponent});
  const wins=m.filter(r=>r.Result==='W').length, losses=m.filter(r=>r.Result==='L').length;
  const wp=Math.round(wins/m.length*100);
  const avgS=Math.round(m.reduce((s,r)=>s+(r['Runs Scored']||0),0)/m.length);
  const avgC=Math.round(m.reduce((s,r)=>s+(r['Runs Conceded']||0),0)/m.length);

  document.getElementById('opp-detail-title').textContent='vs '+opponent;
  document.getElementById('opp-detail-kpis').innerHTML=`
    <div class="kpi"><div class="kpi-val">${m.length}</div><div class="kpi-label">Played</div></div>
    <div class="kpi green"><div class="kpi-val">${wins}</div><div class="kpi-label">Won</div></div>
    <div class="kpi red"><div class="kpi-val" style="color:var(--red-text)">${losses}</div><div class="kpi-label">Lost</div></div>
    <div class="kpi ${wp>=50?'amber':''}"><div class="kpi-val">${wp}%</div><div class="kpi-label">Win Rate</div></div>
    <div class="kpi blue"><div class="kpi-val">${avgS}</div><div class="kpi-label">Avg Scored</div></div>
    <div class="kpi"><div class="kpi-val">${avgC}</div><div class="kpi-label">Avg Conceded</div></div>
  `;

  makeChart('chartOppDetail',{type:'doughnut',data:{labels:['Won','Lost','Draw/NR'],datasets:[{data:[wins,losses,m.length-wins-losses],backgroundColor:['#3fb950','#f85149','#8b949e'],borderColor:'#161b22',borderWidth:2}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{labels:{color:'#8b949e',font:{size:11}}}}}});

  const batVsOpp=CRICKET_DATA.batting.filter(r=>r.Opponent===opponent&&typeof r.Runs==='number'&&r.Dismissal!=='DNB');
  const scorers={};
  batVsOpp.forEach(r=>{scorers[r.Batter]=(scorers[r.Batter]||0)+r.Runs;});
  const top5=Object.entries(scorers).sort((a,b)=>b[1]-a[1]).slice(0,5);
  makeChart('chartOppBat',{type:'bar',data:{labels:top5.map(([n])=>chartName(n)),datasets:[{label:'Runs',data:top5.map(([,v])=>v),backgroundColor:LEADER_COLORS}]},options:{...chartOpts({plugins:{legend:{display:false}}}),scales:{x:{ticks:{color:'#8b949e'},grid:{color:'#21262d'}},y:{ticks:{color:'#8b949e'},grid:{color:'#21262d'}}}}});

  const sorted=[...m].sort((a,b)=>a.Date<b.Date?1:-1);
  const gamesBody = document.querySelector('#tblOppGames tbody');
  gamesBody.innerHTML=sorted.map((r,i)=>{
    const motm=getMOTM(r.Date,r.Opponent,r.Team);
    return `<tr class="clickable-row" data-matchidx="${i}">
      <td>${r.Date}</td>
      <td><span class="badge badge-${xiClass(r.Team)}">${r.Team} XI</span></td>
      <td>${r['Home/Away']}</td>
      <td><span class="badge badge-${r.Result==='W'?'w':'l'}">${r.Result}</span></td>
      <td>${r['Runs Scored']}/${r['Wickets Lost']}</td>
      <td>${r['Runs Conceded']}/${r['Wickets Taken']}</td>
      <td>${motm?'<span class="badge badge-motm">⭐ '+motm+'</span>':''}</td>
    </tr>`;
  }).join('');

  // Store sorted array for click lookup
  gamesBody._matches = sorted;
  gamesBody.onclick = function(e) {
    const row = e.target.closest('[data-matchidx]');
    if(!row) return;
    const match = gamesBody._matches[parseInt(row.dataset.matchidx)];
    openMatchDetail(match.Date, match.Opponent, match.Team);
  };

  document.getElementById('opp-detail-panel').style.display='block';
  document.getElementById('opp-detail-panel').scrollIntoView({behavior:'smooth',block:'start'});
}

function closeOppDetail() {
  document.getElementById('opp-detail-panel').style.display='none';
}


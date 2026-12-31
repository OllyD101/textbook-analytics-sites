// ============================================================
// AWARDS PAGE
// ============================================================
function renderAwards() {
  var motm = getFiltered(CRICKET_DATA.motm);
  // Player of the Month is one award for the whole club, so only the year applies to it
  var potm = (CRICKET_DATA.potm || []).map(function(r) { var m = r.months.filter(function(x) { return yearInFilter(x.slice(-4)); }); return { player: r.player, months: m, wins: m.length }; })
    .filter(function(r) { return r.wins; }).sort(function(a, b) { return b.wins - a.wins; });

  var motmWinners = {};
  motm.forEach(function(r){ motmWinners[r.MOTM]=(motmWinners[r.MOTM]||0)+1; });
  var topMotm = Object.entries(motmWinners).sort(function(a,b){return b[1]-a[1];})[0];
  var totalPotmAwards = potm.reduce(function(s,r){return s+r.wins;},0);
  var topPotm = potm.length ? potm[0] : null;
  var potmMap = {};
  potm.forEach(function(r){ potmMap[r.player]=r.wins; });

  var seasonWinMap = {}, _allWins = getPlayerOfSeasonWins();
  Object.keys(_allWins).forEach(function(p) { var w = _allWins[p].filter(function(x) { return yearInFilter(x.year) && teamInFilter(x.team); }); if (w.length) seasonWinMap[p] = w; });
  var span = yxLabel() || 'All time', spanY = yearFilterLabel() || 'All time';
  [['aw-l-motm', span], ['aw-l-potm', spanY + ' · whole club'], ['aw-l-pos', span + ', by WAR']].forEach(function(x) { var e = document.getElementById(x[0]); if (e) e.textContent = x[1]; });
  var totalSeasonAwards = Object.keys(seasonWinMap).reduce(function(s,p){return s+seasonWinMap[p].length;}, 0);
  var topSeasonEntry = Object.keys(seasonWinMap).map(function(p){return [p, seasonWinMap[p].length];}).sort(function(a,b){return b[1]-a[1];})[0];

  document.getElementById('awards-kpis').innerHTML =
    '<div class="kpi"><div class="kpi-val">' + motm.length + '</div><div class="kpi-label">Total MoTM Awards</div></div>' +
    '<div class="kpi purple"><div class="kpi-val">' + Object.keys(motmWinners).length + '</div><div class="kpi-label">Different MoTM Winners</div></div>' +
    '<div class="kpi amber"><div class="kpi-val">' + totalPotmAwards + '</div><div class="kpi-label">Total PotM Awards</div></div>' +
    '<div class="kpi"><div class="kpi-val">' + potm.length + '</div><div class="kpi-label">Different PotM Winners</div></div>' +
    '<div class="kpi" style="border-color:rgba(200,32,47,0.4)"><div class="kpi-val" style="color:var(--gold)">' + totalSeasonAwards + '</div><div class="kpi-label">Total Player of Season</div></div>' +
    (topMotm ? '<div class="kpi green"><div class="kpi-val" style="font-size:1rem;padding-top:8px">' + chartName(topMotm[0]) + '</div><div class="kpi-label">Most MoTM (' + topMotm[1] + ')</div></div>' : '') +
    (topPotm ? '<div class="kpi blue"><div class="kpi-val" style="font-size:1rem;padding-top:8px">' + chartName(topPotm.player) + '</div><div class="kpi-label">Most PotM (' + topPotm.wins + ')</div></div>' : '') +
    (topSeasonEntry ? '<div class="kpi" style="border-color:rgba(200,32,47,0.4)"><div class="kpi-val" style="font-size:1rem;padding-top:8px;color:var(--gold)">' + chartName(topSeasonEntry[0]) + '</div><div class="kpi-label">Most Player of Season (' + topSeasonEntry[1] + ')</div></div>' : '');

  // Matches played per player for rate calc
  var _gp = gamesByPlayer(function(d, t) { return yearInFilter(d.slice(0, 4)) && teamInFilter(t); }), rateMin = selYears.size ? 5 : 15;
  function mp(player) { return Object.keys(_gp[player] || {}).length; }

  var allAwardPlayers = new Set([...Object.keys(motmWinners),...potm.map(function(r){return r.player;})]);
  var leaderboard = Array.from(allAwardPlayers).map(function(p){
    var m=motmWinners[p]||0, pot=potmMap[p]||0, mpl=mp(p)||1;
    return {player:p, motm:m, potm:pot, total:m+pot, rate:+(m/mpl*100).toFixed(1), mp:mpl};
  }).sort(function(a,b){return b.total-a.total;});

  // ── LEADERBOARD tables — MoTM and PotM side by side ──
  var topMotmSorted = Object.entries(motmWinners).sort(function(a,b){return b[1]-a[1];});

  // MoTM leaderboard
  var motmLbBody = document.querySelector('#tblMotmLeaderboard tbody');
  motmLbBody.innerHTML = topMotmSorted.map(function(r,i){
    var medal = i===0?'🥇':i===1?'🥈':i===2?'🥉':'';
    var lbEntry = leaderboard.find(function(l){return l.player===r[0];});
    var rate = lbEntry ? lbEntry.rate : '—';
    return '<tr>' +
      '<td><strong>' + medal + (i+1) + '</strong></td>' +
      '<td><strong><a class="player-link" data-player="' + _esc(r[0]) + '" href="#" style="color:inherit;text-decoration:none">' + _esc(r[0]) + '</a></strong></td>' +
      '<td class="highlight" style="color:var(--red-text)">' + r[1] + '</td>' +
      '<td style="color:var(--muted)">' + rate + '%</td>' +
    '</tr>';
  }).join('');
  motmLbBody.onclick = function(e) {
    var link = e.target.closest('.player-link');
    if(link) { e.preventDefault(); goToPlayer(link.dataset.player); }
  };

  // PotM leaderboard
  var potmLbBody = document.querySelector('#tblPotmLeaderboard tbody');
  potmLbBody.innerHTML = potm.map(function(r,i){
    var medal = i===0?'🥇':i===1?'🥈':i===2?'🥉':'';
    var monthsHTML = r.months.map(function(m){
      return '<button class="potm-lb-month" data-month="' + m + '" style="font-size:.75rem;background:var(--surface2);border:1px solid var(--border);border-radius:4px;padding:2px 6px;color:var(--muted);cursor:pointer;font-family:DM Sans,sans-serif;margin:1px">' + m + '</button>';
    }).join(' ');
    return '<tr>' +
      '<td><strong>' + medal + (i+1) + '</strong></td>' +
      '<td><strong><a class="player-link" data-player="' + _esc(r.player) + '" href="#" style="color:inherit;text-decoration:none">' + _esc(r.player) + '</a></strong></td>' +
      '<td class="highlight" style="color:var(--purple)">' + r.wins + '</td>' +
      '<td style="font-size:0.75rem;color:var(--muted);max-width:220px;white-space:normal;line-height:1.6">' + monthsHTML + '</td>' +
    '</tr>';
  }).join('');
  potmLbBody.onclick = function(e) {
    var link = e.target.closest('.player-link');
    if(link) { e.preventDefault(); goToPlayer(link.dataset.player); return; }
    var monthBtn = e.target.closest('.potm-lb-month');
    if(monthBtn) { openPotmDetail(monthBtn.dataset.month); }
  };

  // ── MoTM tab ──
  document.getElementById('motm-kpis').innerHTML =
    '<div class="kpi"><div class="kpi-val">'+motm.length+'</div><div class="kpi-label">Total MoTM</div></div>' +
    (selTeams.size === 1 ? [] : TEAMS.filter(teamInFilter)).map(function(t, i) { return '<div class="kpi ' + (['green', 'blue', 'amber', 'purple'][i] || 'purple') + '"><div class="kpi-val">' + motm.filter(function(r){ return r.Team === t; }).length + '</div><div class="kpi-label">' + t + ' XI MoTM</div></div>'; }).join('') +
    '<div class="kpi purple"><div class="kpi-val">'+Object.keys(motmWinners).length+'</div><div class="kpi-label">Different Winners</div></div>';

  makeChart('chartMotmTop',{type:'bar',data:{
    labels:chartNames(topMotmSorted.map(function(r){return r[0];})),
    datasets:[{label:'MoTM',data:topMotmSorted.map(function(r){return r[1];}),backgroundColor:LEADER_COLORS}]
  },options:{...chartOpts({plugins:{legend:{display:false}}}),indexAxis:'y',
    scales:{x:{ticks:{color:'#8b949e'},grid:{color:'#21262d'}},y:{ticks:{color:'#e6edf3',font:{size:11}},grid:{color:'#21262d'}}}}});

  var rateChartData = leaderboard.filter(function(r){return r.mp>=rateMin&&r.motm>0;})
    .sort(function(a,b){return b.rate-a.rate;}).slice(0,10);
  document.getElementById('motm-rate-t').textContent = 'Man of the Match rate (awards ÷ games played, at least ' + rateMin + ' games)';
  makeChart('chartMotmRate',{type:'bar',data:{
    labels:chartNames(rateChartData.map(function(r){return r.player;})),
    datasets:[{label:'Rate %',data:rateChartData.map(function(r){return r.rate;}),backgroundColor:'#f0a500'}]
  },options:{...chartOpts({plugins:{legend:{display:false}}}),indexAxis:'y',
    scales:{x:{ticks:{color:'#8b949e',callback:function(v){return v+'%'}},grid:{color:'#21262d'}},
            y:{ticks:{color:'#e6edf3',font:{size:11}},grid:{color:'#21262d'}}}}});

  var motmLogBody = document.querySelector('#tblMotmLog tbody');
  var sortedMotmData = [...motm].sort(function(a,b){return a.Date<b.Date?1:-1;});
  motmLogBody.innerHTML = sortedMotmData.map(function(r, i){
    return '<tr class=\"clickable-row\" data-idx=\"'+i+'\">' +
      '<td>'+r.Date+' <span style=\"font-size:.75rem;color:var(--red-text)\">→</span></td>' +
      '<td><span class=\"badge badge-'+xiClass(r.Team)+'\">'+r.Team+' XI</span></td>' +
      '<td>'+r.Opponent+'</td>' +
      '<td><strong>'+r.MOTM+'</strong></td>' +
    '</tr>';
  }).join('');
  motmLogBody._matchData = sortedMotmData;
  motmLogBody.onclick = function(e) {
    var row = e.target.closest('[data-idx]');
    if(!row) return;
    var m = motmLogBody._matchData[parseInt(row.dataset.idx)];
    if(m) openMotmScorecard(m.Date, m.Opponent, m.Team);
  };

  // ── PotM tab — cards with clickable month buttons (using data attributes) ──
  var cardsContainer = document.getElementById('potm-cards');
  cardsContainer.innerHTML = '';
  cardsContainer.classList.remove('open');
  potm.forEach(function(r) {
    var card = document.createElement('div');
    card.className = 'table-card';
    card.style.cssText = 'padding:18px';

    var header = document.createElement('div');
    header.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:10px';
    var nameEl = document.createElement('div');
    nameEl.style.cssText = "font-family:'Barlow Condensed',sans-serif;font-size:1.4rem;color:var(--text)";
    nameEl.textContent = r.player;
    var countEl = document.createElement('span');
    countEl.style.cssText = "font-family:'Barlow Condensed',sans-serif;font-size:1.8rem;color:var(--purple)";
    countEl.textContent = r.wins;
    header.appendChild(nameEl);
    header.appendChild(countEl);
    card.appendChild(header);

    var hint = document.createElement('div');
    hint.style.cssText = 'font-size:.75rem;color:var(--muted);text-transform:uppercase;letter-spacing:0.8px;margin-bottom:8px';
    hint.textContent = 'Click a month to see stats';
    card.appendChild(hint);

    var monthsWrap = document.createElement('div');
    monthsWrap.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px';

    r.months.forEach(function(m) {
      var btn = document.createElement('button');
      btn.style.cssText = 'font-size:.75rem;background:var(--surface2);border:1px solid var(--border);border-radius:4px;padding:3px 8px;color:var(--muted);cursor:pointer;font-family:DM Sans,sans-serif;transition:all 0.15s';
      btn.textContent = m;
      btn.dataset.month = m;
      btn.addEventListener('mouseover', function(){ this.style.borderColor='var(--accent)'; this.style.color='var(--text)'; });
      btn.addEventListener('mouseout',  function(){ this.style.borderColor='var(--border)'; this.style.color='var(--muted)'; });
      btn.addEventListener('click',     function(){ openPotmDetail(this.dataset.month); });
      monthsWrap.appendChild(btn);
    });

    card.appendChild(monthsWrap);
    cardsContainer.appendChild(card);
  });
  // the first six; the rest behind a button (43 cards was 11 screens on a phone, and the calendar above has them all)
  if (potm.length > 6) {
    var more = document.createElement('button');
    more.type = 'button'; more.className = 'show-more-btn potm-more'; more.textContent = 'Show all ' + potm.length + ' players';
    more.addEventListener('click', function() { cardsContainer.classList.add('open'); });
    cardsContainer.appendChild(more);
  }

  // Player of the Season leaderboard — career tally of WAR-based season wins,
  // consistent with how MoTM/PotM count career totals above.
  var seasonLbSorted = Object.keys(seasonWinMap).map(function(p) { return [p, seasonWinMap[p]]; })
    .sort(function(a,b) { return b[1].length - a[1].length; });
  var seasonLbBody = document.querySelector('#tblSeasonLeaderboard tbody');
  if (seasonLbBody) {
    seasonLbBody.innerHTML = seasonLbSorted.map(function(r,i) {
      var medal = i===0?'🥇':i===1?'🥈':i===2?'🥉':'';
      var seasonsHTML = r[1].map(function(w) {
        return '<span class="badge badge-'+xiClass(w.team)+'" style="font-size:.75rem;margin:1px">'+w.year+' ('+w.team+')</span>';
      }).join(' ');
      return '<tr>' +
        '<td><strong>' + medal + (i+1) + '</strong></td>' +
        '<td><strong><a class="player-link" data-player="' + _esc(r[0]) + '" href="#" style="color:inherit;text-decoration:none">' + _esc(r[0]) + '</a></strong></td>' +
        '<td class="highlight" style="color:var(--gold)">' + r[1].length + '</td>' +
        '<td style="font-size:0.75rem;color:var(--muted);max-width:220px;white-space:normal;line-height:1.6">' + seasonsHTML + '</td>' +
      '</tr>';
    }).join('');
    seasonLbBody.onclick = function(e) {
      var link = e.target.closest('.player-link');
      if(link) { e.preventDefault(); goToPlayer(link.dataset.player); }
    };
  }

  initTableLimit('tblMotmLeaderboard'); initTableLimit('tblPotmLeaderboard'); initTableLimit('tblSeasonLeaderboard');
  initTableLimit('tblMotmLog');
}

function openPotmDetail(monthStr) {
  var parts = monthStr.split(' ');
  var monthName = parts[0], year = parts[1];
  var monthMap = {Jan:'01',Feb:'02',Mar:'03',Apr:'04',May:'05',Jun:'06',
                  Jul:'07',Aug:'08',Sep:'09',Oct:'10',Nov:'11',Dec:'12'};
  var prefix = year + '-' + (monthMap[monthName]||'00');

  var batRows = CRICKET_DATA.batting.filter(function(r){
    return r.Date&&r.Date.startsWith(prefix)&&r.Dismissal!=='DNB'&&typeof r.Runs==='number';
  });
  var bowlRows = CRICKET_DATA.bowling.filter(function(r){
    return r.Date&&r.Date.startsWith(prefix);
  });

  var winner = '';
  (CRICKET_DATA.potm||[]).forEach(function(r){
    if(r.months.indexOf(monthStr)>=0) winner=r.player;
  });

  document.getElementById('potm-detail-title').textContent = monthStr + (winner?' — PotM: '+winner:'');

  var matchCount = new Set(batRows.map(function(r){return r.Date+'|'+r.Team+'|'+r.Opponent;})).size;
  var totalRuns  = batRows.reduce(function(s,r){return s+(r.Runs||0);},0);
  var totalWkts  = bowlRows.reduce(function(s,r){return s+(r.Wickets||0);},0);

  document.getElementById('potm-detail-kpis').innerHTML =
    '<div class="kpi"><div class="kpi-val">'+matchCount+'</div><div class="kpi-label">Matches</div></div>' +
    '<div class="kpi green"><div class="kpi-val">'+totalRuns+'</div><div class="kpi-label">Runs Scored</div></div>' +
    '<div class="kpi blue"><div class="kpi-val">'+totalWkts+'</div><div class="kpi-label">Wickets Taken</div></div>' +
    (winner?'<div class="kpi purple"><div class="kpi-val" style="font-size:0.9rem;padding-top:10px">'+winner+'</div><div class="kpi-label">PotM Winner</div></div>':'');

  var batByPlayer = {};
  batRows.forEach(function(r){
    if(!r.Batter) return;
    if(!batByPlayer[r.Batter]) batByPlayer[r.Batter]={runs:0,inn:0,notOut:0,hs:0};
    var v=batByPlayer[r.Batter];
    v.runs+=r.Runs; v.inn++; v.hs=Math.max(v.hs,r.Runs);
    if(['not out','retired not out'].includes((r.Dismissal||'').toLowerCase())) v.notOut++;
  });
  var batStats = Object.entries(batByPlayer).map(function(e){
    var p=e[0],v=e[1], dism=v.inn-v.notOut;
    return {player:p,inn:v.inn,runs:v.runs,avg:dism>0?(v.runs/dism).toFixed(1):'NO',hs:v.hs};
  }).sort(function(a,b){return b.runs-a.runs;});

  document.querySelector('#potm-detail-bat tbody').innerHTML = batStats.map(function(r){
    var isW=r.player===winner;
    return '<tr'+(isW?' class="row-highlight-purple"':'')+'>' +
      '<td><strong>'+r.player+'</strong>'+(isW?' <span class="badge badge-motm">PotM</span>':'')+'</td>' +
      '<td>'+r.inn+'</td><td class="highlight">'+r.runs+'</td><td>'+r.avg+'</td><td>'+r.hs+'</td></tr>';
  }).join('');

  var bowlByPlayer = {};
  bowlRows.forEach(function(r){
    if(!r.Bowler) return;
    if(!bowlByPlayer[r.Bowler]) bowlByPlayer[r.Bowler]={wkts:0,ballsBowled:0,runs:0};
    var v=bowlByPlayer[r.Bowler];
    v.wkts+=(r.Wickets||0); v.ballsBowled+=oversToBalls(r.Overs); v.runs+=(r.Runs||0);
  });
  var bowlStats = Object.entries(bowlByPlayer).map(function(e){
    var p=e[0],v=e[1];
    var trueOvers=v.ballsBowled/6;
    return {player:p,wkts:v.wkts,overs:ballsToOvers(v.ballsBowled),
            avg:v.wkts>0?(v.runs/v.wkts).toFixed(1):'—',
            econ:trueOvers>0?(v.runs/trueOvers).toFixed(2):'—'};
  }).sort(function(a,b){return b.wkts-a.wkts;});

  document.querySelector('#potm-detail-bowl tbody').innerHTML = bowlStats.map(function(r){
    var isW=r.player===winner;
    return '<tr'+(isW?' class="row-highlight-purple"':'')+'>' +
      '<td><strong>'+r.player+'</strong>'+(isW?' <span class="badge badge-motm">PotM</span>':'')+'</td>' +
      '<td class="highlight">'+r.wkts+'</td><td>'+r.overs+'</td><td>'+r.avg+'</td><td>'+r.econ+'</td></tr>';
  }).join('');

  document.getElementById('potm-detail-panel').style.display='block';
  document.getElementById('potm-detail-panel').scrollIntoView({behavior:'smooth',block:'start'});
}

function closePotmDetail() {
  document.getElementById('potm-detail-panel').style.display='none';
}




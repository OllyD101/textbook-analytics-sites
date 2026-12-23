// ============================================================
// AWARDS — INLINE MATCH SCORECARD
// ============================================================
function openMotmScorecard(date, opponent, team) {
  var match = CRICKET_DATA.matches.find(function(r){
    return r.Date===date && r.Team===team && r.Opponent===opponent;
  });
  if(!match) return;

  document.getElementById('motm-sc-title').textContent = team + ' XI vs ' + opponent;
  document.getElementById('motm-sc-meta').textContent = date + ' · ' + match['Home/Away'];

  var scoresEl = document.getElementById('motm-sc-scores');
  var vsStyle = 'style="font-family:Barlow Condensed,sans-serif;font-weight:700;font-size:1.2rem;color:var(--muted)"';
  scoresEl.innerHTML =
    '<div class="match-score-box"><div class="match-score">' + match['Runs Scored'] + '/' + match['Wickets Lost'] + '</div><div class="match-score-label">Hessle</div></div>' +
    '<div ' + vsStyle + '>VS</div>' +
    '<div class="match-score-box"><div class="match-score">' + match['Runs Conceded'] + '/' + match['Wickets Taken'] + '</div><div class="match-score-label">' + opponent + '</div></div>' +
    '<span class="badge badge-' + (match.Result==='W'?'w':'l') + '" style="font-size:0.9rem;padding:5px 12px">' + (match.Result==='W'?'WIN':'LOSS') + '</span>';

  var motm = getMOTM(date, opponent, team);
  document.getElementById('motm-sc-motm-badge').innerHTML = motm ?
    '<span class="profile-motm-badge">⭐ MoTM: ' + motm + '</span>' : '';

  var batFirst = match['Bat/Field First']==='Bat';
  var batInnings = batFirst ? 1 : 2;
  var batRows = CRICKET_DATA.batting.filter(function(r){
    return r.Date===date && r.Team===team && r.Innings===batInnings;
  });
  if(!batRows.length) {
    batInnings = batFirst ? 2 : 1;
    batRows = CRICKET_DATA.batting.filter(function(r){ return r.Date===date&&r.Team===team&&r.Innings===batInnings; });
  }
  batRows = batRows.sort(function(a,b){return (a.Pos||99)-(b.Pos||99);});

  document.querySelector('#motm-sc-batting tbody').innerHTML = batRows.length ?
    batRows.map(function(r){
      return '<tr><td><strong>'+r.Batter+'</strong></td><td>'+(r.Pos||'-')+'</td>' +
        '<td class="'+((r.Runs||0)>=50?'highlight':'')+'">'+(typeof r.Runs==='number'?r.Runs:'-')+'</td>' +
        '<td>'+(typeof r.Balls==='number'?r.Balls:'-')+'</td>' +
        '<td>'+(typeof r.SR==='number'?r.SR.toFixed(1):'-')+'</td>' +
        '<td>'+(typeof r['4s']==='number'?r['4s']:'–')+'</td><td>'+(typeof r['6s']==='number'?r['6s']:'–')+'</td>' +
        '<td>'+r.Dismissal+'</td></tr>';
    }).join('') :
    '<tr><td colspan="8" class="text-muted" style="text-align:center;padding:12px">No batting data</td></tr>';

  var bowlInnings = batFirst ? 2 : 1;
  var bowlRows = CRICKET_DATA.bowling.filter(function(r){
    return r.Date===date && r.Team===team && r.Innings===bowlInnings;
  });
  document.querySelector('#motm-sc-bowling tbody').innerHTML = bowlRows.length ?
    bowlRows.map(function(r){
      return '<tr><td><strong>'+r.Bowler+'</strong></td>' +
        '<td>'+r.Overs+'</td><td>'+r.Maidens+'</td><td>'+r.Runs+'</td>' +
        '<td class="'+((r.Wickets||0)>=3?'highlight':'')+'">'+r.Wickets+'</td>' +
        '<td>'+(typeof r.Economy==='number'?r.Economy.toFixed(2):'-')+'</td></tr>';
    }).join('') :
    '<tr><td colspan="6" class="text-muted" style="text-align:center;padding:12px">No bowling data</td></tr>';

  var panel = document.getElementById('motm-scorecard-panel');
  panel.style.display = 'block';
  panel.scrollIntoView({behavior:'smooth', block:'start'});
}

function closeMotmScorecard() {
  document.getElementById('motm-scorecard-panel').style.display = 'none';
}





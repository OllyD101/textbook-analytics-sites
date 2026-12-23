// ============================================================
// CHASING — BAND DETAIL PANEL
// ============================================================
var _chaseBandData = [];

function openChaseBand(idx) {
  var b = _chaseBandData[idx];
  if(!b) return;
  document.getElementById('chase-band-title').textContent = 'Target Band: ' + b.label + ' — ' + b.played + ' games';
  var tbody = document.querySelector('#tblChaseBandDetail tbody');
  tbody.innerHTML = b.games.map(function(r) {
    var margin = r.Result==='W'
      ? 'Won by ' + (r['Wickets Lost']!==undefined ? (10-(r['Wickets Lost']||0))+' wkts' : r['Runs Scored']-r['Runs Conceded']+' runs')
      : 'Lost by ' + (r['Runs Conceded']-r['Runs Scored']) + ' runs';
    return '<tr>' +
      '<td>' + r.Date + '</td>' +
      '<td><span class="badge badge-' + xiClass(r.Team) + '">' + r.Team + ' XI</span></td>' +
      '<td>' + r.Opponent + '</td>' +
      '<td><strong>' + (r['Runs Conceded']||0) + '</strong></td>' +
      '<td>' + (r['Runs Scored']||0) + '/' + (r['Wickets Lost']||0) + '</td>' +
      '<td><span class="badge badge-' + (r.Result==='W'?'w':'l') + '">' + (r.Result==='W'?'WIN':'LOSS') + '</span></td>' +
      '<td style="font-size:0.8rem;color:var(--muted)">' + margin + '</td>' +
    '</tr>';
  }).join('');
  var panel = document.getElementById('chase-band-detail');
  panel.style.display = 'block';
  panel.scrollIntoView({behavior:'smooth', block:'start'});
}

// Games listed on Chase/Defend open their match card (columns start Date | XI | Opponent)
var MATCH_ROW_TABLES = ['tblBestChases', 'tblFailedChases', 'tblBestDef', 'tblDefLost', 'tblChaseBandDetail', 'tblDefBandDetail'];
document.addEventListener('click', function(e) {
  var tr = e.target.closest && e.target.closest('tbody tr');
  if (!tr || tr.classList.contains('show-more-row')) return;
  var t = tr.closest('table'); if (!t || MATCH_ROW_TABLES.indexOf(t.id) === -1 || tr.cells.length < 3) return;
  var date = tr.cells[0].dataset.iso || tr.cells[0].textContent.trim(), team = (tr.cells[1].textContent.match(/1st|2nd|3rd/) || [])[0], opp = tr.cells[2].textContent.trim();
  if (date && team && opp) openMatchDetail(date, opp, team);
});

function closeChaseBandDetail() {
  document.getElementById('chase-band-detail').style.display = 'none';
}

// ============================================================
// DEFENDING — BAND DETAIL PANEL
// ============================================================
var _defBandData = [];

function openDefBand(idx) {
  var b = _defBandData[idx];
  if(!b) return;
  document.getElementById('def-band-title').textContent = 'Score Band: ' + b.label + ' — ' + b.played + ' games';
  var tbody = document.querySelector('#tblDefBandDetail tbody');
  tbody.innerHTML = b.games.map(function(r) {
    var margin = r.Result==='W'
      ? 'Won by ' + (r['Runs Scored']-r['Runs Conceded']) + ' runs'
      : 'Lost by ' + (r['Wickets Taken']!==undefined ? (10-(r['Wickets Taken']||0))+' wkts' : r['Runs Conceded']-r['Runs Scored']+' runs');
    return '<tr>' +
      '<td>' + r.Date + '</td>' +
      '<td><span class="badge badge-' + xiClass(r.Team) + '">' + r.Team + ' XI</span></td>' +
      '<td>' + r.Opponent + '</td>' +
      '<td><strong>' + (r['Runs Scored']||0) + '</strong></td>' +
      '<td>' + (r['Runs Conceded']||0) + '/' + (r['Wickets Taken']||0) + '</td>' +
      '<td><span class="badge badge-' + (r.Result==='W'?'w':'l') + '">' + (r.Result==='W'?'WIN':'LOSS') + '</span></td>' +
      '<td style="font-size:0.8rem;color:var(--muted)">' + margin + '</td>' +
    '</tr>';
  }).join('');
  var panel = document.getElementById('def-band-detail');
  panel.style.display = 'block';
  panel.scrollIntoView({behavior:'smooth', block:'start'});
}

function closeDefBandDetail() {
  document.getElementById('def-band-detail').style.display = 'none';
}



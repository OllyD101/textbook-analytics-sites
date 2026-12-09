// ============================================================
// FORM GUIDE
// ============================================================
var formLength=5;




// ============================================================
// ALL MATCHES + SCORECARD DETAIL
// ============================================================
function renderAllMatches() {} // replaced by renderMatchesPage

// ============================================================
// MATCH CARD — a pop-up scorecard that opens from any page
// ============================================================
function openMatchDetail(date, opponent, team) {
  const match = CRICKET_DATA.matches.find(r => r.Date === date && r.Team === team && r.Opponent === opponent);
  if (!match) return;
  const esc = v => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const same = r => r.Date === date && r.Team === team && r.Opponent === opponent;
  const batFirst = match['Bat/Field First'] === 'Bat';
  const bat = (CRICKET_DATA._all || CRICKET_DATA).batting.filter(same).sort((x, y) => (x.Pos || 99) - (y.Pos || 99));
  const bowl = (CRICKET_DATA._all || CRICKET_DATA).bowling.filter(same);
  const fld = (CRICKET_DATA._all || CRICKET_DATA).fielding.filter(same), kp = (CRICKET_DATA._all || CRICKET_DATA).keeping.filter(same);
  const RS = match['Runs Scored'], RC = match['Runs Conceded'], WL = match['Wickets Lost'], WT = match['Wickets Taken'];
  const nice = _shortDate(date, true);

  // Result in words, from the order the sides batted
  let resultText;
  if (match.Result === 'D') resultText = 'Match drawn';
  else if (RS === RC) resultText = 'Match tied';
  else if (match.Result === 'W') resultText = batFirst ? `Hessle won by ${RS - RC} run${RS - RC === 1 ? '' : 's'}` : `Hessle won by ${10 - WL} wicket${10 - WL === 1 ? '' : 's'}`;
  else resultText = batFirst ? `${esc(opponent)} won by ${10 - WT} wicket${10 - WT === 1 ? '' : 's'}` : `${esc(opponent)} won by ${RC - RS} run${RC - RS === 1 ? '' : 's'}`;
  const resCls = match.Result === 'W' ? 'win' : match.Result === 'L' ? 'loss' : 'draw';

  const side = (name, runs, wkts, overs, us) =>
    `<div class="mc-side${us ? ' mc-us' : ''}"><div class="mc-side-name">${esc(name)}</div>` +
    `<div class="mc-side-score">${runs}<span>/${wkts}</span></div><div class="mc-side-overs">${overs != null && overs !== '' ? overs + ' overs' : ''}</div></div>`;
  const usSide = side('Hessle ' + team + ' XI', RS, WL, match['Overs Batted'], true);
  const themSide = side(opponent, RC, WT, match['Overs Bowled'], false);

  // Key facts
  const motm = getMOTM(date, opponent, team);
  const batted = bat.filter(r => r.Dismissal !== 'DNB' && typeof r.Runs === 'number');
  const top = batted.slice().sort((x, y) => y.Runs - x.Runs)[0];
  const best = bowl.slice().sort((x, y) => (y.Wickets || 0) - (x.Wickets || 0) || (x.Runs || 0) - (y.Runs || 0))[0];
  const notOut = r => /not out/i.test(r.Dismissal || '');
  const facts = [
    ['Toss', `${match['Toss Won/Lost'] === 'W' ? 'Won' : 'Lost'} · ${batFirst ? 'batted first' : 'fielded first'}`],
    motm ? ['Man of the Match', esc(motm)] : null,
    top ? ['Top score', `${esc(top.Batter)} ${top.Runs}${notOut(top) ? '*' : ''}${typeof top.Balls === 'number' ? ' (' + top.Balls + ')' : ''}`] : null,
    best && (best.Wickets || 0) > 0 ? ['Best bowling', `${esc(best.Bowler)} ${best.Wickets}/${best.Runs}`] : null
  ].filter(Boolean).map(f => `<div class="mc-fact"><div class="mc-fact-l">${f[0]}</div><div class="mc-fact-v">${f[1]}</div></div>`).join('');

  // Batting card: dismissal under the name keeps it narrow enough for a phone
  const maxR = Math.max(1, ...batted.map(r => r.Runs));
  const batRowsHTML = bat.map(r => {
    const dnb = r.Dismissal === 'DNB' || typeof r.Runs !== 'number';
    if (dnb) return '';
    const pct = Math.round(r.Runs / maxR * 100);
    return `<tr><td class="mc-name"><strong>${esc(r.Batter)}</strong><span class="mc-how">${esc(r.Dismissal || '')}</span></td>` +
      `<td class="num mc-runs" style="background-image:linear-gradient(to left, rgba(214,58,70,0.22) ${pct}%, transparent ${pct}%)"><strong>${r.Runs}${notOut(r) ? '*' : ''}</strong></td>` +
      `<td class="num">${typeof r.Balls === 'number' ? r.Balls : '–'}</td><td class="num">${typeof r['4s'] === 'number' ? r['4s'] : '–'}</td>` +
      `<td class="num">${typeof r['6s'] === 'number' ? r['6s'] : '–'}</td><td class="num">${typeof r.SR === 'number' ? r.SR.toFixed(0) : '–'}</td></tr>`;
  }).join('');
  const dnbNames = bat.filter(r => r.Dismissal === 'DNB' || typeof r.Runs !== 'number').map(r => esc(r.Batter));
  const extras = RS - batted.reduce((t, r) => t + r.Runs, 0);
  const batCard = `<div class="mc-card" data-chart-role="batting"><div class="mc-card-h"><span>Hessle batting</span><span class="chart-chip">Batting</span></div>` +
    (batted.length ? `<table class="mc-table"><thead><tr><th>Batter</th><th class="num">R</th><th class="num">B</th><th class="num">4s</th><th class="num">6s</th><th class="num">SR</th></tr></thead><tbody>${batRowsHTML}</tbody></table>` +
      `<div class="mc-foot">${dnbNames.length ? '<div>Did not bat: ' + dnbNames.join(', ') + '</div>' : ''}<div>Extras <strong>${extras >= 0 ? extras : '–'}</strong> · Total <strong>${RS}/${WL}</strong>${match['Overs Batted'] != null ? ' (' + match['Overs Batted'] + ' ov)' : ''}</div></div>`
      : '<div class="mc-none">No batting card recorded for this match</div>') + `</div>`;

  const maxW = Math.max(1, ...bowl.map(r => r.Wickets || 0));
  const bowlCard = `<div class="mc-card" data-chart-role="bowling"><div class="mc-card-h"><span>Hessle bowling</span><span class="chart-chip">Bowling</span></div>` +
    (bowl.length ? `<table class="mc-table"><thead><tr><th>Bowler</th><th class="num">O</th><th class="num">M</th><th class="num">R</th><th class="num">W</th><th class="num">Econ</th></tr></thead><tbody>` +
      bowl.map(r => { const pct = Math.round((r.Wickets || 0) / maxW * 100);
        return `<tr><td class="mc-name"><strong>${esc(r.Bowler)}</strong></td><td class="num">${r.Overs}</td><td class="num">${r.Maidens || 0}</td><td class="num">${r.Runs || 0}</td>` +
          `<td class="num mc-runs" style="background-image:linear-gradient(to left, rgba(61,127,224,0.24) ${pct}%, transparent ${pct}%)"><strong>${r.Wickets || 0}</strong></td>` +
          `<td class="num">${typeof r.Economy === 'number' ? r.Economy.toFixed(2) : '–'}</td></tr>`; }).join('') + `</tbody></table>`
      : '<div class="mc-none">No bowling figures recorded for this match</div>') + `</div>`;

  // In the field: catches, stumpings and run-outs by Hessle fielders
  const tally = {};
  fld.forEach(r => { const t = tally[r.Fielder] = tally[r.Fielder] || { ct: 0, st: 0, ro: 0 }; if (r.Dismissal === 'Run Out') t.ro++; else t.ct++; });
  kp.forEach(r => { const t = tally[r.Keeper] = tally[r.Keeper] || { ct: 0, st: 0, ro: 0 }; if (/stump/i.test(r.Dismissal)) t.st++; else t.ct++; });
  const fieldList = Object.keys(tally).sort((x, y) => (tally[y].ct + tally[y].st + tally[y].ro) - (tally[x].ct + tally[x].st + tally[x].ro)).map(n => {
    const t = tally[n], bits = [t.ct ? t.ct + ' ct' : '', t.st ? t.st + ' st' : '', t.ro ? t.ro + ' run out' + (t.ro > 1 ? 's' : '') : ''].filter(Boolean).join(' · ');
    return `<span class="mc-field-chip"><strong>${esc(n)}</strong> ${bits}</span>`; }).join('');
  const fieldCard = `<div class="mc-card" data-chart-role="fielding"><div class="mc-card-h"><span>In the field</span><span class="chart-chip">Fielding</span></div>` +
    (fieldList ? `<div class="mc-field">${fieldList}</div>` : '<div class="mc-none">No catches, stumpings or run-outs recorded</div>') + `</div>`;

  let ov = document.getElementById('mc-overlay');
  if (!ov) {
    ov = document.createElement('div'); ov.id = 'mc-overlay';
    ov.addEventListener('click', e => { if (e.target === ov) closeMatchDetail(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && ov.classList.contains('open')) closeMatchDetail(); });
    document.body.appendChild(ov);
  }
  ov.innerHTML = `<div class="mc-modal" role="dialog" aria-modal="true" aria-label="Match scorecard">
    <div class="mc-head">
      <div class="mc-head-top"><div class="mc-meta"><span class="badge badge-${xiClass(team)}">${team} XI</span> ${nice} · ${esc(match['Home/Away'])}</div>
        <button class="mc-close" onclick="closeMatchDetail()" aria-label="Close">✕</button></div>
      <div class="mc-board">${batFirst ? usSide + '<div class="mc-v">v</div>' + themSide : themSide + '<div class="mc-v">v</div>' + usSide}</div>
      <div class="mc-result mc-${resCls}">${resultText}</div>
    </div>
    <div class="mc-body">
      <div class="mc-facts">${facts}</div>
      <div class="mc-grid">${batCard}<div class="mc-col">${bowlCard}${fieldCard}</div></div>
    </div></div>`;
  ov.classList.add('open');
  document.body.classList.add('mc-lock');
  window._mcReturnFocus = document.activeElement;
  const btn = ov.querySelector('.mc-close'); if (btn) btn.focus();
}

function closeMatchDetail() {
  const ov = document.getElementById('mc-overlay'); if (ov) ov.classList.remove('open');
  document.body.classList.remove('mc-lock');
  const old = document.getElementById('match-detail-panel'); if (old) old.classList.remove('open');
  if (window._mcReturnFocus && window._mcReturnFocus.focus) window._mcReturnFocus.focus();
}


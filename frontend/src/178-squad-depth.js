// ============================================================
// RESULT STREAKS — rendered on matches page
// ============================================================
function renderStreaks() {} // the old Matches-page banner; the Streaks page does this now

// ============================================================
// SQUAD DEPTH
// ============================================================
function renderSquadDepth() {
  const yr   = document.getElementById('depthYear').value || filterYear || new Date().getFullYear().toString();
  const team = document.getElementById('depthTeam').value || filterTeam;

  let batRows  = CRICKET_DATA.batting.filter(r=>r.Date.slice(0,4)===yr);
  let bowlRows = CRICKET_DATA.bowling.filter(r=>r.Date.slice(0,4)===yr);
  if(team){ batRows=batRows.filter(r=>r.Team===team); bowlRows=bowlRows.filter(r=>r.Team===team); }

  // Per-team unique date totals — a player can only play one game per date
  const matchesByTeam = {};
  CRICKET_DATA.matches
    .filter(r=>r.Date.slice(0,4)===yr&&(!team||r.Team===team))
    .forEach(function(r) {
      if(!matchesByTeam[r.Team]) matchesByTeam[r.Team] = new Set();
      matchesByTeam[r.Team].add(r.Date); // unique dates only
    });
  const totalMatches = new Set(
    CRICKET_DATA.matches
      .filter(r=>r.Date.slice(0,4)===yr&&(!team||r.Team===team))
      .map(r=>r.Date)
  ).size || 1;

  // Build player profiles using FILTERED rows for appearances/stats
  // but ALL-TIME data for role classification
  const players = {};
  batRows.forEach(function(r) {
    if(!r.Batter) return;
    const key = r.Batter+'|'+r.Team;
    if(!players[key]) players[key]={name:r.Batter,team:r.Team,batDates:new Set(),bowlDates:new Set(),positions:[],runs:0,batInns:0,notOuts:0,wickets:0,bowlOvers:0,bowlRuns:0};
    players[key].batDates.add(r.Date); // unique dates for availability
    if(r.Dismissal!=='DNB'&&typeof r.Runs==='number'){
      players[key].runs+=r.Runs; players[key].batInns++;
      if(['not out','retired not out'].includes((r.Dismissal||'').toLowerCase())) players[key].notOuts++;
    }
    if(r.Pos&&typeof r.Pos==='number') players[key].positions.push(r.Pos);
  });
  bowlRows.forEach(function(r) {
    if(!r.Bowler) return;
    const key = r.Bowler+'|'+r.Team;
    if(!players[key]) players[key]={name:r.Bowler,team:r.Team,batDates:new Set(),bowlDates:new Set(),positions:[],runs:0,batInns:0,notOuts:0,wickets:0,bowlOvers:0,bowlRuns:0};
    players[key].bowlDates.add(r.Date); // unique dates for availability
    players[key].wickets+=(r.Wickets||0);
    players[key].bowlOvers+=oversToBalls(r.Overs)/6;
    players[key].bowlRuns+=(r.Runs||0);
  });

  // Pre-compute all-time career role for every player using full dataset
  const careerRole = {};
  const allBatters = {};
  const allBowlers = {};
  CRICKET_DATA.batting.forEach(function(r) {
    if(!r.Batter||r.Dismissal==='DNB') return;
    if(!allBatters[r.Batter]) allBatters[r.Batter]={inn:0};
    allBatters[r.Batter].inn++;
  });
  CRICKET_DATA.bowling.forEach(function(r) {
    if(!r.Bowler) return;
    if(!allBowlers[r.Bowler]) allBowlers[r.Bowler]={wkts:0,ballsBowled:0};
    allBowlers[r.Bowler].wkts+=(r.Wickets||0);
    allBowlers[r.Bowler].ballsBowled+=oversToBalls(r.Overs);
  });
  const allPlayerNames = new Set([...Object.keys(allBatters),...Object.keys(allBowlers)]);
  // Also need match-level bowling counts per player
  const allBowlMatches = {};
  CRICKET_DATA.bowling.forEach(function(r) {
    if(!r.Bowler) return;
    if(!allBowlMatches[r.Bowler]) allBowlMatches[r.Bowler] = new Set();
    allBowlMatches[r.Bowler].add(r.Date+'|'+r.Team);
  });
  const allBatMatches = {};
  CRICKET_DATA.batting.filter(function(r){return r.Dismissal!=='DNB';}).forEach(function(r) {
    if(!r.Batter) return;
    if(!allBatMatches[r.Batter]) allBatMatches[r.Batter] = new Set();
    allBatMatches[r.Batter].add(r.Date+'|'+r.Team);
  });

  allPlayerNames.forEach(function(name) {
    const careerBowl = allBowlers[name] || {wkts:0,ballsBowled:0};
    const wm   = allBowlMatches[name] ? allBowlMatches[name].size : 0;
    const bm   = allBatMatches[name]  ? allBatMatches[name].size  : 0;
    const wkts = careerBowl.wkts;
    const wpm  = wkts / Math.max(wm, 1); // wickets per match bowled

    // Must bowl enough to have a bowling role
    const meaningfulBowler = wm >= 5 && wpm >= 0.7;

    // PRIMARY BOWLER: bowls more matches than bats AND is effective
    const isBowl = meaningfulBowler && wm > bm && wpm >= 1.0;

    // ALL-ROUNDER: bowls in >=30% of total appearances AND bats regularly too
    const bowlPct = wm / Math.max(wm + bm, 1);
    const isAR = !isBowl && meaningfulBowler && bowlPct >= 0.30 && bm >= 5;

    if(isBowl)       careerRole[name]={role:'bowler',     roleColour:'#5b93e8', roleBadge:'BOWL'};
    else if(isAR)    careerRole[name]={role:'allrounder', roleColour:'#3fb06a', roleBadge:'AR'};
    else             careerRole[name]={role:'batter',     roleColour:'#e5484d', roleBadge:'BAT'};
  });

  // Classify and compute stats
  const playerList = Object.values(players).map(function(p) {
    const apps = new Set([...p.batDates,...p.bowlDates]).size;
    const teamTotal = (matchesByTeam[p.team] && matchesByTeam[p.team].size) || totalMatches;
    // teamTotal is already unique dates per team
    const appPct = Math.round(apps/teamTotal*100);
    const dism = p.batInns - p.notOuts;
    const batAvg = dism>0 ? (p.runs/dism).toFixed(1) : p.batInns>0 ? 'NO' : '—';
    const econ   = p.bowlOvers>0 ? (p.bowlRuns/p.bowlOvers).toFixed(2) : '—';
    const sortedPos = p.positions.slice().sort(function(a,b){return a-b;});
    const medPos = sortedPos.length ? sortedPos[Math.floor(sortedPos.length/2)] : 99;
    // Use career role, not filtered role
    const cr = careerRole[p.name] || {role:'batter',roleColour:'#e5484d',roleBadge:'BAT'};
    var posLabel = '—';
    if(sortedPos.length) {
      if(medPos<=2)      posLabel='Opener';
      else if(medPos<=5) posLabel='Top Order';
      else if(medPos<=7) posLabel='Middle Order';
      else if(medPos<=9) posLabel='Lower Order';
      else               posLabel='Tail';
    }
    return {name:p.name, team:p.team, apps:apps, appPct:appPct,
            role:cr.role, roleColour:cr.roleColour, roleBadge:cr.roleBadge,
            batAvg:batAvg, econ:econ, wickets:p.wickets, runs:p.runs, posLabel:posLabel};
  }).sort(function(a,b){ return b.apps-a.apps; });

  const teamGroups = team ? [team] : TEAMS.slice();
  const roleGroups = [
    {key:'batter',     label:'Batters',     icon:'Bat'},
    {key:'allrounder', label:'All-Rounders', icon:'AR'},
    {key:'bowler',     label:'Bowlers',     icon:'Bowl'},
  ];

  // Build entirely with DOM methods — no template literals
  const container = document.getElementById('squad-depth-content');
  container.innerHTML = '';

  teamGroups.forEach(function(tm) {
    const tmPlayers = playerList.filter(function(p){ return p.team===tm; });
    if(!tmPlayers.length) return;

    // Team header
    const teamDiv = document.createElement('div');
    teamDiv.style.cssText = 'margin-bottom:32px';

    const teamHeader = document.createElement('div');
    teamHeader.style.cssText = "font-family:'Barlow Condensed',sans-serif;font-size:1.3rem;color:var(--text);letter-spacing:1px;margin-bottom:16px;padding-bottom:8px;border-bottom:2px solid var(--accent)";
    teamHeader.textContent = tm + ' XI — ' + tmPlayers.length + ' players used';
    teamDiv.appendChild(teamHeader);

    roleGroups.forEach(function(rg) {
      const rPlayers = tmPlayers.filter(function(p){ return p.role===rg.key; });
      if(!rPlayers.length) return;
      const colour = rPlayers[0].roleColour;

      // Role section header
      const roleSection = document.createElement('div');
      roleSection.style.cssText = 'margin-bottom:20px';

      const roleHeader = document.createElement('div');
      roleHeader.style.cssText = 'font-size:.75rem;color:var(--muted);text-transform:uppercase;letter-spacing:0.8px;margin-bottom:10px;display:flex;align-items:center;gap:8px';
      const roleLabel = document.createElement('span');
      roleLabel.textContent = rg.label;
      const roleCount = document.createElement('span');
      roleCount.style.cssText = 'color:'+colour+';font-weight:700';
      roleCount.textContent = rPlayers.length;
      roleHeader.appendChild(roleLabel);
      roleHeader.appendChild(roleCount);
      roleSection.appendChild(roleHeader);

      // Cards grid
      const grid = document.createElement('div');
      grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px';

      rPlayers.forEach(function(p) {
        // Stat line
        var statLine;
        if(p.role==='bowler')
          statLine = p.wickets + ' wkts' + (p.econ!=='—' ? ' · Econ '+p.econ : '');
        else if(p.role==='allrounder')
          statLine = 'Avg '+p.batAvg+' · '+p.wickets+' wkts';
        else
          statLine = 'Avg '+p.batAvg+' · '+p.posLabel;

        // Card
        const card = document.createElement('div');
        card.style.cssText = 'background:var(--surface);border:1px solid var(--border);border-radius:8px;padding:12px 14px;border-left:3px solid '+p.roleColour;

        // Name row
        const nameRow = document.createElement('div');
        nameRow.style.cssText = 'display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px';
        const nameEl = document.createElement('div');
        nameEl.style.cssText = 'font-size:0.88rem;font-weight:600;color:var(--text)';
        nameEl.textContent = p.name;
        const badge = document.createElement('span');
        badge.style.cssText = 'font-size:.75rem;font-weight:700;color:'+(p.roleColour==='#e5484d'?'#ff8a8e':p.roleColour)+';background:'+p.roleColour+'22;padding:2px 6px;border-radius:3px;flex-shrink:0;margin-left:6px';
        badge.textContent = p.roleBadge;
        nameRow.appendChild(nameEl);
        nameRow.appendChild(badge);
        card.appendChild(nameRow);

        // Stat line
        const statEl = document.createElement('div');
        statEl.style.cssText = 'font-size:0.75rem;color:var(--muted);margin-bottom:8px';
        statEl.textContent = statLine;
        card.appendChild(statEl);

        // Progress bar
        const barWrap = document.createElement('div');
        barWrap.style.cssText = 'background:var(--surface2);border-radius:3px;height:5px;overflow:hidden';
        const barFill = document.createElement('div');
        barFill.style.cssText = 'height:100%;width:'+p.appPct+'%;background:'+p.roleColour+';border-radius:3px;opacity:0.8';
        barWrap.appendChild(barFill);
        card.appendChild(barWrap);

        // Appearances
        const appsRow = document.createElement('div');
        appsRow.style.cssText = 'display:flex;justify-content:space-between;margin-top:4px;font-size:.75rem;color:var(--muted)';
        const appsLeft = document.createElement('span');
        appsLeft.textContent = p.apps+' app'+(p.apps!==1?'s':'');
        const appsRight = document.createElement('span');
        appsRight.textContent = p.appPct+'% of games';
        appsRow.appendChild(appsLeft);
        appsRow.appendChild(appsRight);
        card.appendChild(appsRow);

        grid.appendChild(card);
      });

      roleSection.appendChild(grid);
      teamDiv.appendChild(roleSection);
    });

    container.appendChild(teamDiv);
  });
}



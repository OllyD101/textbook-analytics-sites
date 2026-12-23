// ============================================================
// STATS HELPERS
// ============================================================
// Balls faced that were really recorded. Older scorecards have estimated balls (BallsEstimated), which are fine to show
// but must never feed a strike rate: the Match Value awards already leave them out, and so does everything below.
function realBalls(r) { return typeof r.Balls === 'number' && r.Balls > 0 && !r.BallsEstimated; }
function computeBatStats(rows) {
  const p = {};
  rows.forEach(r => {
    const name = r.Batter; if(!name) return;
    if(!p[name]) p[name]={name,inn:0,runs:0,hs:0,fours:0,sixes:0,balls:0,srRuns:0,srInn:0,notOuts:0,dnbs:0,fifties:0,hundreds:0};
    const v=p[name], d=(r.Dismissal||'').toLowerCase();
    if(d==='dnb'){v.dnbs++;return;}
    v.inn++;
    const runs=typeof r.Runs==='number'?r.Runs:0;
    v.runs+=runs; v.hs=Math.max(v.hs,runs);
    v.fours+=(typeof r['4s']==='number'?r['4s']:0);
    v.sixes+=(typeof r['6s']==='number'?r['6s']:0);
    // strike rate only counts innings where balls faced were recorded (older scorecards often have none),
    // so runs without balls don't inflate it
    if(realBalls(r)){ v.balls+=r.Balls; v.srRuns+=runs; v.srInn++; }
    if(d==='not out'||d==='retired not out') v.notOuts++;
    if(runs>=100) v.hundreds++; else if(runs>=50) v.fifties++;
  });
  return Object.values(p).map(v=>{
    const dism=v.inn-v.notOuts;
    v.avg=dism>0?(v.runs/dism).toFixed(2):v.inn>0?'NO':'-';
    v.sr=v.balls>0?(v.srRuns/v.balls*100).toFixed(1):'-';
    return v;
  });
}

// Overs are recorded in cricket's base-6 notation (e.g. 4.3 = 4 overs + 3
// balls), not true decimal — so summing raw values across matches (4.3 + 3.4
// = 7.7) can produce an invalid fraction like .6/.7/.8/.9, since a full over
// only ever has 0-5 balls left over. These helpers convert to/from a total
// ball count so arithmetic (sums, economy, strike rate) is always correct,
// with the base-6 notation only ever re-applied at the point of display.
function oversToBalls(overs) {
  overs = overs || 0;
  var whole = Math.trunc(overs);
  var frac = Math.round((overs - whole) * 10);
  return whole * 6 + frac;
}
function ballsToOvers(balls) {
  balls = balls || 0;
  var whole = Math.floor(balls / 6);
  var rem = balls % 6;
  return whole + rem / 10;
}

// Wides and no-balls weren't recorded on many older scorecards, which then show 0 for every bowler. A game counts
// as "extras recorded" if any Hessle bowler has a wide or a no-ball in it; extras rates only use those games, so
// unrecorded games don't drag them down. (A whole innings with no extras at all is very rare.)
var _extrasGames = null;
function extrasRecorded(r) {
  if (!_extrasGames) {
    _extrasGames = new Set();
    CRICKET_DATA.bowling.forEach(function(b) { if ((b.Wides || 0) > 0 || (b['No Balls'] || 0) > 0) _extrasGames.add(b.Date + '|' + b.Team); });
  }
  return _extrasGames.has(r.Date + '|' + r.Team);
}

function computeBowlStats(rows) {
  const p={};
  rows.forEach(r=>{
    const name=r.Bowler; if(!name) return;
    if(!p[name]) p[name]={name,matches:new Set(),ballsBowled:0,maidens:0,runs:0,wickets:0,wides:0,noballs:0,extrasBalls:0,best_w:0,best_r:999,fiveWickets:0};
    const v=p[name];
    v.matches.add(r.Date+r.Opponent);
    v.ballsBowled+=oversToBalls(r.Overs); v.maidens+=(r.Maidens||0); v.runs+=(r.Runs||0);
    const wkts=r.Wickets||0; v.wickets+=wkts;
    if(extrasRecorded(r)){ v.wides+=(r.Wides||0); v.noballs+=(r['No Balls']||0); v.extrasBalls+=oversToBalls(r.Overs); }
    if(wkts>v.best_w||(wkts===v.best_w&&(r.Runs||0)<v.best_r)){v.best_w=wkts;v.best_r=r.Runs||0;}
    if(wkts>=5) v.fiveWickets++;
  });
  return Object.values(p).map(v=>{
    v.matchCount=v.matches.size;
    const trueOvers=v.ballsBowled/6; // for division math — always exact, unlike the display notation
    v.avg=v.wickets>0?(v.runs/v.wickets).toFixed(2):'-';
    v.econ=trueOvers>0?(v.runs/trueOvers).toFixed(2):'-';
    v.sr=v.wickets>0?(v.ballsBowled/v.wickets).toFixed(1):'-';
    v.best=v.best_w>0?`${v.best_w}/${v.best_r}`:'-';
    v.overs=ballsToOvers(v.ballsBowled);
    return v;
  });
}


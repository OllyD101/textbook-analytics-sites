// ============================================================
// KPI TREND HELPER
// ============================================================
function kpiTrend(current, previous, lowerIsBetter) {
  if(previous === null || previous === undefined || previous === 0) return '';
  var diff = current - previous;
  var pct = Math.abs(Math.round(diff / previous * 100));
  if(Math.abs(diff) < 0.01) return '<span class="kpi-trend flat">→ same as last season</span>';
  var up = lowerIsBetter ? diff < 0 : diff > 0;
  var arrow = diff > 0 ? '↑' : '↓';
  var cls = up ? 'up' : 'down';
  return '<span class="kpi-trend ' + cls + '">' + arrow + ' ' + pct + '% vs last season</span>';
}

function getSeasonStats(yr, tm) {
  var m = CRICKET_DATA.matches.filter(function(r){
    return r.Date.slice(0,4)===yr && (!tm||r.Team===tm) && (r.Result==='W'||r.Result==='L');
  });
  if(!m.length) return null;
  var wins = m.filter(function(r){return r.Result==='W';}).length;
  return {
    played: m.length,
    wins: wins,
    winPct: Math.round(wins/m.length*100),
    avgScored:  Math.round(m.reduce(function(s,r){return s+(r['Runs Scored']||0);},0)/m.length),
    avgConceded:Math.round(m.reduce(function(s,r){return s+(r['Runs Conceded']||0);},0)/m.length),
  };
}



// ============================================================
// SPARKLINE HELPER
// ============================================================
function drawSparkline(canvasId, values, colour) {
  var canvas = document.getElementById(canvasId);
  if(!canvas || !values.length) return;
  var ctx = canvas.getContext('2d');
  var w = canvas.width, h = canvas.height;
  ctx.clearRect(0,0,w,h);
  if(values.length < 2) return;
  var min = Math.min(...values), max = Math.max(...values);
  var range = max - min || 1;
  var pts = values.map(function(v,i){
    return {x: (i/(values.length-1))*(w-4)+2, y: h-2 - ((v-min)/range)*(h-4)};
  });
  // Fill
  ctx.beginPath();
  ctx.moveTo(pts[0].x, h);
  pts.forEach(function(p){ctx.lineTo(p.x,p.y);});
  ctx.lineTo(pts[pts.length-1].x, h);
  ctx.closePath();
  ctx.fillStyle = colour + '22';
  ctx.fill();
  // Line
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  pts.forEach(function(p){ctx.lineTo(p.x,p.y);});
  ctx.strokeStyle = colour;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // End dot
  ctx.beginPath();
  ctx.arc(pts[pts.length-1].x, pts[pts.length-1].y, 2.5, 0, Math.PI*2);
  ctx.fillStyle = colour;
  ctx.fill();
}

function renderOverviewSparklines() {
  // Build season-by-season data for sparklines
  // the last five seasons on record (moves on by itself each year)
  var years = Array.from(new Set(CRICKET_DATA.matches.map(function(r){ return r.Date.slice(0,4); }))).sort().slice(-5);
  var winPcts=[], avgScored=[], avgConceded=[];
  years.forEach(function(y){
    var m = CRICKET_DATA.matches.filter(function(r){
      return r.Date.slice(0,4)===y && teamInFilter(r.Team) && (r.Result==='W'||r.Result==='L');
    });
    if(!m.length){winPcts.push(null);avgScored.push(null);avgConceded.push(null);return;}
    var wins = m.filter(function(r){return r.Result==='W';}).length;
    winPcts.push(Math.round(wins/m.length*100));
    avgScored.push(Math.round(m.reduce(function(s,r){return s+(r['Runs Scored']||0);},0)/m.length));
    avgConceded.push(Math.round(m.reduce(function(s,r){return s+(r['Runs Conceded']||0);},0)/m.length));
  });
  // Filter out nulls for valid seasons
  function validVals(arr){return arr.filter(function(v){return v!==null;});}
  drawSparkline('spark-winpct',   validVals(winPcts),    '#3fb950');
  drawSparkline('spark-scored',   validVals(avgScored),  '#d63a46');   // runs scored = batting red
  drawSparkline('spark-conceded', validVals(avgConceded),'#3d7fe0');   // runs conceded = bowling blue
}




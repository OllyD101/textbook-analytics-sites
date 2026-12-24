// ============================================================
// CHARTS
// ============================================================


// ── Club palette for charts. Colours come from the crest and always mean the same
// thing: red = batting, blue = bowling, green = fielding / wins, Hessle red = club-wide.
// A chart's meaning is read from its own title and series names, so new charts are
// coloured correctly automatically.
var CLUB_COL = { batting: ['#d63a46', '#f08a92'], bowling: ['#3d7fe0', '#8db8f2'], fielding: ['#2fa35a', '#7fd6a0'],
                 win: ['#2fa35a', '#7fd6a0'], loss: ['#d63a46', '#f08a92'], draw: ['#7d8794', '#a9b1bc'], club: ['#c8202f', '#9aa4b2'], team: ['#c8202f', '#9aa4b2'] };
var OLD_TO_CLUB = { '#f0a500': null, '#58a6ff': '#3d7fe0', '#3fb950': '#2fa35a', '#f85149': '#d63a46', '#c5202f': '#c8202f', '#a371f7': '#3d7fe0', '#bc8cff': '#9aa4b2' };
function _rgb(hex) { var h = hex.replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
function _rgba(hex, a) { var c = _rgb(hex); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
function chartRole(text) {
  var t = (text || '').toLowerCase().replace(/field(ed|ing)? (first|second)/g, 'batting second').replace(/bat(ted|ting)? (first|second)/g, 'batting $2');
  if (/net run rate|\bnrr\b/.test(t)) return 'team';
  if (/motm|potm|award|\bwar\b/.test(t)) return 'club';
  if (/win ?%|win rate/.test(t)) return 'club';
  if (/\b(wins?|won)\b/.test(t)) return 'win';
  if (/\b(loss(es)?|lost)\b/.test(t)) return 'loss';
  if (/\bdraws?\b/.test(t)) return 'draw';
  if (/wicket|wkts?\b|\becon|bowl|conceded|against|wides|no ?balls|dot ball/.test(t)) return 'bowling';
  if (/catch|run ?outs?|stump|field|keep/.test(t)) return 'fielding';
  if (/runs?\b|bat|avg|average|strike|\bsr\b|score|innings|duck|boundar|form|dismissal/.test(t)) return 'batting';
  return null;
}
function _mapColour(v, roleHex) {
  if (typeof v !== 'string') return v;
  var m = v.match(/^#([0-9a-f]{6})([0-9a-f]{2})?$/i);
  if (m) {
    var base = '#' + m[1].toLowerCase(), to = (base in OLD_TO_CLUB) ? (OLD_TO_CLUB[base] || roleHex) : null;
    return to ? to + (m[2] || '') : v;
  }
  var r = v.match(/^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)$/);
  if (r) {
    var key = '#' + [r[1], r[2], r[3]].map(function(x) { return ('0' + (+x).toString(16)).slice(-2); }).join('');
    if (key in OLD_TO_CLUB) return _rgba(OLD_TO_CLUB[key] || roleHex, r[4]);
  }
  return v;
}
function clubChartStyle(canvas, config) {
  var card = canvas.closest('.chart-card, .profile-chart-card, .table-card');
  var titleEl = card && card.querySelector('.chart-title, .table-title');
  // for a title, a discipline beats result words: "Economy Rate — Wins vs Losses" is about bowling
  var ttl = titleEl ? (titleEl.childNodes[0] ? titleEl.childNodes[0].textContent : titleEl.textContent) : canvas.id;
  var discFirst = chartRole(ttl.replace(/\b(wins?|won|loss(es)?|lost|draws?)\b/gi, ' '));
  var chartRoleName = (['batting', 'bowling', 'fielding'].indexOf(discFirst) !== -1 ? discFirst : chartRole(ttl)) || chartRole(canvas.id) || 'club';
  var type = config.type, ds = (config.data && config.data.datasets) || [];
  var used = {};
  var DISC = ['batting', 'bowling', 'fielding'];
  function weakLabel(label) {  // label says nothing about discipline once generic words are removed
    var stripped = (label || '').toLowerCase().replace(/\b(avg|average|sr|strike rate|strike|rate|%|per|innings|top|best|value|total)\b/g, ' ');
    return !chartRole(stripped);
  }
  var dsRoles = [];
  ds.forEach(function(d) {
    var role = chartRole(d.label) || chartRoleName;
    if (DISC.indexOf(chartRoleName) !== -1 && DISC.indexOf(role) !== -1 && role !== chartRoleName && weakLabel(d.label)) role = chartRoleName;
    dsRoles.push(role);
    if (role === 'batting' || role === 'bowling' || role === 'fielding' || role === 'club') {
      // two series with the same meaning in one chart get the role colour and its lighter tint
      var idx = used[role] || 0; used[role] = idx + 1;
    }
    var pair = CLUB_COL[role] || CLUB_COL.club, hex = pair[Math.min(idx || 0, 1)];
    var isLeader = d.backgroundColor === LEADER_COLORS;
    ['backgroundColor', 'borderColor', 'pointBackgroundColor', 'pointBorderColor', 'hoverBackgroundColor'].forEach(function(k) {
      var v = d[k];
      if (v === LEADER_COLORS) { d[k] = [hex].concat(Array(29).fill(_rgba(hex, 0.45))); return; }
      if (Array.isArray(v)) {
        // a short comparison (e.g. Home vs Away) shown as differently coloured bars takes the role colour and its tint,
        // but genuine win/loss colouring (green and red together) keeps its meaning
        var lowered = v.map(function(x) { return typeof x === 'string' ? x.toLowerCase().slice(0, 7) : x; });
        var winLoss = lowered.indexOf('#3fb950') !== -1 && lowered.indexOf('#f85149') !== -1;
        if (ds.length === 1 && v.length >= 2 && v.length <= 3 && !winLoss && ['batting', 'bowling', 'fielding'].indexOf(role) !== -1) {
          d[k] = v.map(function(x, i) { return i === 0 ? pair[0] : pair[1]; }); return;
        }
        d[k] = v.map(function(x) { return _mapColour(x, hex); }); return;
      }
      if (typeof v === 'string' && type !== 'doughnut' && type !== 'pie' && type !== 'radar') {
        // single-colour series take the colour of what they measure (keeping any transparency)
        var a = (v.match(/^rgba\([^)]*,\s*([\d.]+)\)$/) || [])[1];
        var hexA = (v.match(/^#[0-9a-f]{6}([0-9a-f]{2})$/i) || [])[1];
        d[k] = a ? _rgba(hex, a) : (hexA ? hex + hexA : (/^#|^rgb/.test(v) ? hex : v));
      } else if (typeof v === 'string') d[k] = _mapColour(v, hex);
    });
    if (type === 'bar' && d.maxBarThickness == null) d.maxBarThickness = 38;
    if (type === 'line') { if (d.pointRadius == null) d.pointRadius = 3; if (d.borderWidth == null) d.borderWidth = 2.5; }
    void isLeader;
  });
  // what the chart is about, shown as a tag beside the title and a coloured strip on the card
  if (card && titleEl && !card.classList.contains('table-card')) {
    var uniq = dsRoles.filter(function(r, i) { return dsRoles.indexOf(r) === i; });
    var tag;
    if (uniq.indexOf('batting') !== -1 && uniq.indexOf('bowling') !== -1) tag = 'team';
    else if (uniq.indexOf('win') !== -1 || uniq.indexOf('loss') !== -1) tag = DISC.indexOf(chartRoleName) !== -1 ? chartRoleName : 'results';
    else if (uniq.length === 1 && DISC.indexOf(uniq[0]) !== -1) tag = uniq[0];
    else tag = DISC.indexOf(chartRoleName) !== -1 ? chartRoleName : (chartRoleName === 'club' ? 'club' : 'team');
    var tt = titleEl.childNodes[0] ? titleEl.childNodes[0].textContent : titleEl.textContent;
    if (/win\/loss|results?|win rate|wins|close game|margin|target band|score posted|score band/i.test(tt) && DISC.indexOf(chartRoleName) === -1) tag = 'results';
    if (/^\s*(win rate|matches)\b/i.test(tt)) tag = 'results';   // "Win Rate — Batting First vs Second", "Matches by Score Band"
    if (/net run rate|nrr/i.test(tt)) tag = 'team';
    if (/radar|\bwar\b|motm|potm/i.test(tt)) tag = 'club';
    card.setAttribute('data-chart-role', tag);
    var chip = titleEl.querySelector('.chart-chip');
    if (!chip) { chip = document.createElement('span'); chip.className = 'chart-chip'; titleEl.appendChild(chip); }
    chip.textContent = {batting: 'Batting', bowling: 'Bowling', fielding: 'Fielding', results: 'Results', team: 'Team', club: 'Club'}[tag];
  }
  // calmer axes: faint horizontal gridlines only, no vertical lines on bar charts
  var o = config.options = config.options || {};
  // phones: sideways bar charts get ~24px per bar so every name is labelled
  if (o.indexAxis === 'y' && type === 'bar' && window.matchMedia('(max-width: 768px)').matches) {
    var nBars = ((config.data && config.data.labels) || []).length;
    var wrap = canvas.parentElement;
    if (wrap && nBars) wrap.style.height = Math.max(270, nBars * 24 + 60) + 'px';
    o.scales = o.scales || {}; o.scales.y = o.scales.y || {}; o.scales.y.ticks = o.scales.y.ticks || {}; o.scales.y.ticks.autoSkip = false;
  }
  var sc = o.scales || {};
  Object.keys(sc).forEach(function(k) {
    var a = sc[k] || {};
    a.grid = a.grid || {};
    if (a.grid.color === '#21262d' || !a.grid.color) a.grid.color = 'rgba(255,255,255,0.05)';
    a.border = a.border || {}; a.border.display = false;
    var catAxis = o.indexAxis === 'y' ? 'y' : 'x';
    if (type === 'bar' && k === catAxis) a.grid.display = false;
    if (a.ticks) a.ticks.color = _mapColour(a.ticks.color, (CLUB_COL[chartRoleName] || CLUB_COL.club)[0]) || a.ticks.color;
    if (a.title && a.title.color) a.title.color = _mapColour(a.title.color, (CLUB_COL[chartRoleName] || CLUB_COL.club)[0]);
  });
  o.plugins = o.plugins || {};
  var lg = o.plugins.legend = o.plugins.legend || {};
  lg.labels = lg.labels || {}; lg.labels.usePointStyle = true; lg.labels.pointStyle = 'circle'; lg.labels.boxWidth = 8; lg.labels.boxHeight = 8;
  var tt = o.plugins.tooltip = o.plugins.tooltip || {};
  if (tt.padding == null) tt.padding = 10; if (tt.cornerRadius == null) tt.cornerRadius = 6; if (tt.boxPadding == null) tt.boxPadding = 4;
}

// ---- a dashed reference line on a chart (club average, average score...): options.plugins.refLine = {value, label}
var REF_LINE_PLUGIN = { id: 'refLine', afterDatasetsDraw: function(chart, args, o) {
  if (!o || o.value === null || o.value === undefined || isNaN(o.value)) return;
  var horiz = chart.options.indexAxis === 'y', sc = horiz ? chart.scales.x : chart.scales.y; if (!sc) return;
  var pos = sc.getPixelForValue(o.value), a = chart.chartArea, ctx = chart.ctx;
  if (pos < (horiz ? a.left : a.top) - 1 || pos > (horiz ? a.right : a.bottom) + 1) return;
  ctx.save(); ctx.strokeStyle = 'rgba(230,237,243,0.6)'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]); ctx.beginPath();
  if (horiz) { ctx.moveTo(pos, a.top); ctx.lineTo(pos, a.bottom); } else { ctx.moveTo(a.left, pos); ctx.lineTo(a.right, pos); }
  ctx.stroke(); ctx.setLineDash([]);
  ctx.font = '600 11px "Inter", sans-serif'; ctx.fillStyle = 'rgba(230,237,243,0.9)';
  var t = o.label || '', w = ctx.measureText(t).width;
  var box = function(x, y) { ctx.fillStyle = 'rgba(13,17,23,0.85)'; ctx.fillRect(x - 4, y - 11, w + 8, 15); ctx.fillStyle = 'rgba(230,237,243,0.95)'; ctx.fillText(t, x, y); };
  if (horiz) { var x = pos + 8 + w > a.right ? pos - 8 - w : pos + 8; box(x, a.top + 11); }
  else { box(a.right - 8 - w, pos - 6); }
  ctx.restore();
} };
function withRefLine(opts, value, label) {
  opts.plugins = Object.assign({}, opts.plugins, { refLine: { value: value, label: label } });
  if (value !== null && value !== undefined && !isNaN(value)) {   // make sure the axis reaches the line
    var ax = opts.indexAxis === 'y' ? 'x' : 'y';
    opts.scales = Object.assign({}, opts.scales); opts.scales[ax] = Object.assign({}, opts.scales[ax], { suggestedMax: value * 1.12 });
  }
  return opts;
}
// Chart.js keeps every chart until it's told to let go, even once its canvas has left the page
function dropChart(id) { delete _chartWait[id]; try { chartInstances[id].destroy(); } catch (e) {} delete chartInstances[id]; }
function dropChartsIn(el) { Object.keys(chartInstances).forEach(function(id) { var c = chartInstances[id].canvas; if (!c || el.contains(c) || !document.body.contains(c)) dropChart(id); }); }
// The chart code (200 KB) isn't needed for Home, so it's fetched by the first chart, or a few seconds after the page has opened
var _chartWait = {};
function loadCharts() {
  if (loadCharts.asked || typeof Chart !== 'undefined') return; loadCharts.asked = true;
  var s = document.createElement('script'); s.src = 'vendor/chart-4.4.1.umd.js';
  s.onload = function() { applyChartTheme('dark'); var w = _chartWait; _chartWait = {}; Object.keys(w).forEach(function(id) { _safeRun(function() { makeChart(id, w[id]); }, 'chart:' + id); }); };
  s.onerror = function() { loadCharts.asked = false; };   // no signal: tables still work, and the next chart tries again
  document.head.appendChild(s);
}
window.addEventListener('load', function() { setTimeout(loadCharts, 4000); });
function makeChart(id, config) {
  if (typeof Chart === 'undefined') { _chartWait[id] = config; loadCharts(); return; }   // drawn when the chart code arrives
  if (!makeChart._ref) { try { Chart.register(REF_LINE_PLUGIN); } catch (e) {} makeChart._ref = true; }
  const c = document.getElementById(id);
  if (chartInstances[id]) dropChart(id);
  if(!c) return;
  try { clubChartStyle(c, config); } catch (e) { console.warn('chart style', e); }
  chartInstances[id] = new Chart(c, config);
}
const chartOpts = (extra={}) => ({
  responsive:true, maintainAspectRatio:false,
  plugins:{legend:{labels:{color:'#8b949e',font:{size:11}}}},
  scales:{x:{ticks:{color:'#8b949e'},grid:{color:'#21262d'}},y:{ticks:{color:'#8b949e'},grid:{color:'#21262d'}}},
  datasets:{bar:{borderRadius:4,borderSkipped:false}},
  ...extra
});
const hBarOpts = (extra={}) => ({...chartOpts(extra), indexAxis:'y', plugins:{legend:{display:false}},
  datasets:{bar:{borderRadius:4,borderSkipped:'start'}},
  scales:{x:{ticks:{color:'#8b949e'},grid:{color:'#21262d'}},y:{ticks:{color:'#e6edf3',font:{size:11}},grid:{color:'#21262d'}}}});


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
// the colours for a chart's bars, from its title and what each series is called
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
  });
}

// Charts are written like this: makeChart('canvas id', { data: { labels, datasets }, options }). options:
// stacked, onClick(event, [{ index }]), refLine { value, label } for a line at the club's average. 122-bar-lists.js draws the rows.
function makeChart(id, config) {
  const c = document.getElementById(id); if (!c) return;
  try { clubChartStyle(c, config); } catch (e) { console.warn('chart style', e); }
  cbDraw(c, config);
}

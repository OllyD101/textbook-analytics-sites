// ════ Bar charts, drawn as rows ════
// Every bar chart on the site: a name (with his face), its bar and its figure, like the leaderboards, drawn by makeChart
// (121-charts.js). chartNames(...).full gives the whole names.
function cbDraw(c, cfg) {
  var o = cfg.options || {}, L = cfg.data.labels, all = cfg.data.datasets, bars = all.filter(function(d) { return d.type !== 'line'; }), line = all.find(function(d) { return d.type === 'line'; });
  var stacked = !!o.stacked, full = L.full, seasons = L.length > 0 && L.every(function(l) { return /^\d{4}$/.test(l); });
  var val = function(d, i) { var v = d.data[i]; return v === null || v === undefined || v === '' ? null : +v; };
  var show = function(d) {   // the same decimals down the column
    var dp = Math.max.apply(null, [0].concat(d.data.map(function(v) { return String(v === null || v === undefined ? '' : v).split('.')[1] || ''; }).map(function(s) { return s.length; }))), pct = /%/.test(d.label || '');
    return function(i) { var v = val(d, i); return v === null || isNaN(v) ? '–' : v.toFixed(dp).replace('-', '−') + (pct ? '%' : ''); };
  };
  var fmt = bars.map(show), ref = (o.refLine || {}).value, pctAll = bars.every(function(d) { return /%/.test(d.label || ''); });
  var sums = L.map(function(l, i) { var v = bars.map(function(d) { return Math.abs(val(d, i) || 0); }); return stacked ? v.reduce(function(a, b) { return a + b; }, 0) : Math.max.apply(null, v); });
  var max = pctAll ? 100 : Math.max.apply(null, sums.concat([ref || 0])) || 1, neg = bars.some(function(d) { return d.data.some(function(v) { return +v < 0; }); });
  // two kinds of game side by side: gold and blue, as on Trends (wins and defeats keep green and red)
  if (bars.length === 2 && /^(bat|home)/i.test(bars[0].label)) { bars[0].backgroundColor = '#e3b341'; bars[1].backgroundColor = '#5b93e8'; }
  var col = function(d, i) { return Array.isArray(d.backgroundColor) ? d.backgroundColor[i % d.backgroundColor.length] : d.backgroundColor; };
  var idx = L.map(function(l, i) { return i; }); if (seasons) idx.reverse(); if (full) idx = idx.slice(0, 10);
  var rows = idx.map(function(i, k) {
    var bar = function(d) { var v = val(d, i) || 0, w = Math.max(v ? 1.5 : 0, Math.abs(v) / max * (neg ? 50 : 100)); return '<i style="width:' + w.toFixed(1) + '%;background:' + col(d, i) + (neg ? ';margin-left:' + (v < 0 ? 50 - w : 50).toFixed(1) + '%' : '') + '"></i>'; };
    var track = (stacked ? '<span class="cb-t">' + bars.map(bar).join('') + '</span>' : bars.map(function(d) { return '<span class="cb-t' + (neg ? ' mid' : '') + '">' + bar(d) + (ref ? '<u style="left:' + (ref / max * 100).toFixed(1) + '%"></u>' : '') + '</span>'; }).join(''));
    var figs = line ? '<b class="st-v">' + show(line)(i) + '</b>' : stacked ? '<b class="st-v">' + sums[i] + '</b>' : bars.map(function(d, n) { return '<b class="st-v"' + (bars.length > 1 ? ' style="color:' + _cbLight(col(d, i)) + '"' : '') + '>' + fmt[n](i) + '</b>'; }).join('');
    var name = full ? full[i] : String(L[i]), tag = full || o.onClick ? 'button type="button"' : 'div';
    return '<' + tag + ' class="cb-r' + (seasons && k > 7 ? ' cb-x' : '') + (full ? meCls(name) : '') + '" data-i="' + i + '"' + (full ? ' onclick="' + _stProf(name) + '"' : '') + '>' + (full ? _stFace(name) : '') +
      '<span class="cb-m"><span class="cb-n">' + _esc(name) + (full ? meTag(name) : '') + (line ? ' <small>' + sums[i] + (sums[i] === 1 ? ' game' : ' games') + '</small>' : '') + '</span>' + track + '</span><span class="cb-v">' + figs + '</span></' + tag.split(' ')[0] + '>';
  }).join('');
  var host = c.parentNode, box = host.querySelector('.cb') || host.appendChild(document.createElement('div')), was = box.classList.contains('open');
  c.hidden = true; host.classList.add('cb-host'); box.className = 'cb' + (was ? ' open' : '') + (full ? ' p' : '') + (bars.length > 1 && !stacked ? ' two' : '');
  box.innerHTML = (bars.length > 1 ? '<p class="cb-k">' + bars.map(function(d) { return '<span><i style="background:' + col(d, 0) + '"></i>' + _esc(d.label.replace(/ ?(win ?%|avg)$/i, '').replace(/^Bat First/, 'Batting first').replace(/^Field First/, 'Fielding first')) + '</span>'; }).join('') + (line ? '<span>Figure: ' + _esc(line.label.toLowerCase()) + '</span>' : '') + '</p>' : '') + (rows || '<div class="st-none">Nothing for these filters.</div>') +
    (seasons && L.length > 8 ? '<button type="button" class="show-more-btn cb-all" onclick="this.parentNode.classList.add(\'open\')">All ' + L.length + ' seasons</button>' : '') +
    (ref ? '<p class="cb-note">The white line is the club’s average, ' + _esc(String(o.refLine.label).replace(/^Club /, '')) + '.</p>' : '');
  if (o.onClick) box.onclick = function(e) { var r = e.target.closest('.cb-r'); if (r) o.onClick(e, [{ index: +r.dataset.i }]); };
}
// the lighter shade of a bar's colour, so a coloured figure is easy to read
function _cbLight(c) { var k = Object.keys(CLUB_COL).find(function(r) { return CLUB_COL[r].indexOf(String(c).slice(0, 7)) >= 0; }); return k ? CLUB_COL[k][1] : c; }

// ============================================================
// LEADERBOARD POP-UP — opened from any club record, recently-broken record
// or season award. Each source supplies its own board() built from the same
// calculation as the record itself, so the #1 here always matches the card.
// ============================================================
function showLeaderboard(title, subtitle, rows) {
  var ov = document.getElementById('lb-overlay');
  if (!ov) {
    ov = document.createElement('div'); ov.id = 'lb-overlay';
    ov.innerHTML = '<div class="lb-modal" role="dialog" aria-modal="true" aria-labelledby="lb-title">' +
      '<div class="lb-head"><div><div id="lb-title" class="lb-title"></div><div id="lb-sub" class="lb-sub"></div></div>' +
      '<button class="lb-close" onclick="closeLeaderboard()" aria-label="Close">\u2715</button></div>' +
      '<div id="lb-body" class="lb-body"></div></div>';
    ov.addEventListener('click', function(e) { if (e.target === ov) closeLeaderboard(); });
    ov.addEventListener('click', function(e) { var l = e.target.closest('.lb-player'); if (l) { e.preventDefault(); closeLeaderboard(); goToPlayer(l.dataset.player); } });
    document.body.appendChild(ov);
    document.addEventListener('keydown', function(e) { if (e.key === 'Escape' && ov.classList.contains('open')) closeLeaderboard(); });
  }
  document.getElementById('lb-title').textContent = title;
  document.getElementById('lb-sub').textContent = subtitle || '';
  var safe = function(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); };
  rows = (rows || []).slice(0, 10);
  document.getElementById('lb-body').innerHTML = (rows && rows.length) ?
    '<table class="lb-table"><tbody>' + rows.map(function(r, i) {
      return '<tr' + (i === 0 ? ' class="lb-first"' : '') + '><td class="lb-rank">' + (i + 1) + '</td>' +
        '<td>' + (r.noLink ? '<span style="font-weight:600">' + safe(r.player) + '</span>'
                           : '<a href="#" class="lb-player" data-player="' + safe(r.player) + '">' + safe(r.player) + '</a>') +
        (r.detail ? '<div class="lb-detail">' + safe(r.detail) + '</div>' : '') + '</td>' +
        '<td class="lb-val">' + safe(r.value) + '</td></tr>';
    }).join('') + '</tbody></table>'
    : '<div style="padding:24px;text-align:center;color:var(--muted)">No ranking available for this one.</div>';
  window._lbReturnFocus = document.activeElement;
  ov.classList.add('open');
  ov.querySelector('.lb-close').focus();
}
function closeLeaderboard() {
  var ov = document.getElementById('lb-overlay'); if (ov) ov.classList.remove('open');
  if (window._lbReturnFocus && window._lbReturnFocus.focus) window._lbReturnFocus.focus();
}
function _boardRows(item) { try { return typeof item.board === 'function' ? item.board() : (item.board || []); } catch (e) { console.warn('leaderboard failed', e); return []; } }
function openClubRecordBoard(i) {
  var r = (window._clubRecords || [])[i]; if (!r) return;
  showLeaderboard(r.label, r.boardNote || 'Top 10, using the current Year and Team filters', _boardRows(r));
}
function openRecentRecordBoard(i) {
  var r = (window._recentRecordsData || [])[i]; if (!r) return;
  showLeaderboard(r.label, r.boardNote || 'Top 10 all time', _boardRows(r));
}
function openSeasonAwardBoard(i) {
  var a = (window._seasonAwardsData || [])[i]; if (!a) return;
  showLeaderboard(a.label + ' \u2014 ' + a.boardYear, a.boardNote || 'Top 10 this season', _boardRows(a));
}

// ── Headline cards on other pages that open a top 10 ───────────────────────
// Each provider uses exactly the same scope as the card it's attached to
// (all-time, the Year/Team filters, or the Season page's own pickers).
function _countBy(rows, playerFn, valueFn) {
  var t = {}; rows.forEach(function(r) { var p = playerFn(r); if (!p) return; var v = valueFn ? valueFn(r) : 1; if (v) t[p] = (t[p] || 0) + v; });
  return Object.keys(t).sort(function(a, b) { return t[b] - t[a]; }).map(function(p) { return { player: p, n: t[p] }; });
}
function _plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
function _filterNote() {
  return 'Top 10' + (yearFilterLabel() ? ', ' + yearFilterLabel() : ', all years') +
         (teamFilterLabel() ? ', ' + teamFilterLabel() : ', all XIs');
}
var KPI_BOARDS = [
  { box: 'awards-kpis', match: /Most MoTM/i, title: 'Most Man of the Match awards', note: function() { return 'Top 10, all time'; },
    rows: function() { return _countBy(CRICKET_DATA.motm, function(r) { return r.MOTM; }).map(function(e) { return { player: e.player, value: _plural(e.n, 'award', 'awards') }; }); } },
  { box: 'awards-kpis', match: /Most PotM/i, title: 'Most Player of the Month awards', note: function() { return 'Top 10, all time'; },
    rows: function() { return CRICKET_DATA.potm.slice().sort(function(a, b) { return b.months.length - a.months.length; })
      .map(function(r) { return { player: r.player, value: _plural(r.months.length, 'month', 'months') }; }); } },
  { box: 'awards-kpis', match: /Most Player of Season/i, title: 'Most Player of the Season awards', note: function() { return 'Top 10, all time (by WAR, one winner per XI each season)'; },
    rows: function() { var w = getPlayerOfSeasonWins(); return Object.keys(w).sort(function(a, b) { return w[b].length - w[a].length; })
      .map(function(p) { return { player: p, value: _plural(w[p].length, 'season', 'seasons'), detail: w[p].map(function(x) { return x.year + ' ' + x.team; }).join(', ') }; }); } }
];
function markKpiBoards() {
  KPI_BOARDS.forEach(function(b, i) {
    var box = document.getElementById(b.box); if (!box) return;
    box.querySelectorAll('.kpi').forEach(function(k) {
      var lbl = k.querySelector('.kpi-label'); if (!lbl) return;
      var text = lbl.textContent.replace(/\s+/g, ' ').trim();
      if (!b.match.test(text) || k.dataset.kpiboard === String(i)) return;
      k.dataset.kpiboard = i; k.classList.add('lb-clickable');
      k.setAttribute('role', 'button'); k.setAttribute('tabindex', '0'); k.title = 'View top 10';
    });
  });
}
function _openKpiBoard(el) {
  var b = KPI_BOARDS[+el.dataset.kpiboard]; if (!b) return;
  var rows = []; try { rows = b.rows(); } catch (e) { console.warn('leaderboard failed', e); }
  showLeaderboard(b.title, b.note ? b.note() : '', rows);
}
document.addEventListener('click', function(e) { var k = e.target.closest('[data-kpiboard]'); if (k) _openKpiBoard(k); });
document.addEventListener('keydown', function(e) { if (e.key !== 'Enter' && e.key !== ' ') return; var k = e.target.closest && e.target.closest('[data-kpiboard]'); if (k) { e.preventDefault(); _openKpiBoard(k); } });
// Cards are re-rendered whenever filters change, so re-attach after any re-render
(function() {
  var pending = false;
  new MutationObserver(function() { if (pending) return; pending = true; setTimeout(function() { pending = false; markKpiBoards(); }, 30); })
    .observe(document.documentElement, { childList: true, subtree: true });
})();



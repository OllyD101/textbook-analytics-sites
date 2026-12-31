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
        '<td class="lb-f">' + (r.noLink || clubPlayers().indexOf(r.player) < 0 ? '' : _stFace(r.player, i ? '' : 'gold')) + '</td><td>' + (r.noLink ? '<span style="font-weight:600">' + safe(r.player) + '</span>'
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
  showLeaderboard(a.label + ', ' + a.boardYear, a.boardNote || 'Top 10 this season', _boardRows(a));
}



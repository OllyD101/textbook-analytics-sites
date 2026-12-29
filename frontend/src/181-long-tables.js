// ============================================================
// SHOW-MORE TABLE HELPER
// ============================================================
const TABLE_PAGE_SIZE = 25;
const tableShownRows = {};

const tablePageSize = { tblMotmLeaderboard: 10, tblPotmLeaderboard: 10, tblSeasonLeaderboard: 10 };

// The biggest tables (every innings and every spell since 2006: about 8,000 and 4,000 rows) draw their first rows
// now and keep the rest as text until someone sorts, searches or shows more than were drawn. Drawing all of them
// took most of the time it took to open the Batting page on a phone.
const TABLE_DRAW_FIRST = 200;
const _tblRest = {};
function setTableRows(tableId, rowsHtml) {
  const tbody = document.querySelector('#' + tableId + ' tbody');
  if (!tbody) return;
  _sortClear(tableId);
  tbody.innerHTML = rowsHtml.slice(0, TABLE_DRAW_FIRST).join('');
  _tblRest[tableId] = rowsHtml.length > TABLE_DRAW_FIRST ? rowsHtml.slice(TABLE_DRAW_FIRST) : null;
}
// draw the rows still kept back, under the ones already there
function tableFull(tableId) {
  const rest = _tblRest[tableId], tbody = document.querySelector('#' + tableId + ' tbody');
  if (!rest || !tbody) return;
  _tblRest[tableId] = null;
  const more = tbody.querySelector('.show-more-row');
  if (more) more.remove();
  tbody.insertAdjacentHTML('beforeend', rest.join(''));
}
function initTableLimit(tableId, size) {
  const tbody = document.querySelector('#' + tableId + ' tbody');
  if(!tbody) return;
  _sortClear(tableId);
  if (size) tablePageSize[tableId] = size;
  tableShownRows[tableId] = tablePageSize[tableId] || TABLE_PAGE_SIZE;
  applyTableLimit(tableId);
}

function applyTableLimit(tableId) {
  const tbody = document.querySelector('#' + tableId + ' tbody');
  if(!tbody) return;
  const step = tablePageSize[tableId] || TABLE_PAGE_SIZE;
  const shown = tableShownRows[tableId] || step;
  if (_tblRest[tableId] && shown >= tbody.querySelectorAll('tr:not(.show-more-row)').length) tableFull(tableId);
  const rows = Array.from(tbody.querySelectorAll('tr:not(.show-more-row)'));
  const kept = _tblRest[tableId] ? _tblRest[tableId].length : 0;
  rows.forEach((r, i) => r.style.display = i < shown ? '' : 'none');
  meMarkTable(tbody);
  const existing = tbody.querySelector('.show-more-row');
  if(existing) existing.remove();
  if(rows.length + kept > shown) {
    const remaining = rows.length + kept - shown;
    const cols = rows[0] ? rows[0].cells.length : 1;
    const tr = document.createElement('tr');
    tr.className = 'show-more-row';
    const btn = document.createElement('button');
    btn.className = 'show-more-btn';
    btn.textContent = 'Show ' + Math.min(remaining, step) + ' more of ' + remaining + ' remaining ▼';
    btn.addEventListener('click', function() { showMoreRows(tableId); });
    const td = document.createElement('td');
    td.colSpan = cols;
    td.appendChild(btn);
    tr.appendChild(td);
    tbody.appendChild(tr);
  }
}

function showMoreRows(tableId) {
  const step = tablePageSize[tableId] || TABLE_PAGE_SIZE;
  tableShownRows[tableId] = (tableShownRows[tableId] || step) + step;
  applyTableLimit(tableId);
}

// ============================================================
// GLOBAL SEARCH
// ============================================================
function goToPlayer(name) {
  showPage('profiles', null);
  setTimeout(()=>{
    const sel = document.getElementById('profileSelect');
    if(sel){ sel.value = name; renderProfile(); }
  }, 50);
}





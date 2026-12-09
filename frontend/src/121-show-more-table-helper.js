// ============================================================
// SHOW-MORE TABLE HELPER
// ============================================================
const TABLE_PAGE_SIZE = 25;
const tableShownRows = {};

const tablePageSize = {};
function initTableLimit(tableId, size) {
  const tbody = document.querySelector('#' + tableId + ' tbody');
  if(!tbody) return;
  if (size) tablePageSize[tableId] = size;
  tableShownRows[tableId] = tablePageSize[tableId] || TABLE_PAGE_SIZE;
  applyTableLimit(tableId);
}

function applyTableLimit(tableId) {
  const tbody = document.querySelector('#' + tableId + ' tbody');
  if(!tbody) return;
  const rows = Array.from(tbody.querySelectorAll('tr:not(.show-more-row)'));
  const step = tablePageSize[tableId] || TABLE_PAGE_SIZE;
  const shown = tableShownRows[tableId] || step;
  rows.forEach((r, i) => r.style.display = i < shown ? '' : 'none');
  const existing = tbody.querySelector('.show-more-row');
  if(existing) existing.remove();
  if(rows.length > shown) {
    const remaining = rows.length - shown;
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





// ============================================================
// DATA ENTRY
// ============================================================
// ============================================================
// TABLE SORT & SEARCH
// ============================================================
let sortState={};
function sortTable(tableId,colIdx) {
  if (typeof tableFull === 'function') tableFull(tableId);     // every row, not just those drawn so far
  const table=document.getElementById(tableId);
  const tbody=table.querySelector('tbody');
  const rows=Array.from(tbody.querySelectorAll('tr:not(.show-more-row)'));
  const key=tableId+colIdx, asc=sortState[key]!==true;
  sortState[key]=asc;
  table.querySelectorAll('thead th').forEach((th,i)=>{th.classList.remove('sort-asc','sort-desc');if(i===colIdx)th.classList.add(asc?'sort-asc':'sort-desc');});
  rows.sort((a,b)=>{
    const av=_cellSortText(a.cells[colIdx]), bv=_cellSortText(b.cells[colIdx]);
    const an=parseFloat(av.replace(/[^0-9.-]/g,'')), bn=parseFloat(bv.replace(/[^0-9.-]/g,''));
    if(!isNaN(an)&&!isNaN(bn)) return asc?an-bn:bn-an;
    return asc?av.localeCompare(bv):bv.localeCompare(av);
  });
  rows.forEach(r=>tbody.appendChild(r));
  // Re-apply the row-limit/show-more logic against the NEW sort order — otherwise
  // whichever rows happened to be hidden under the old order stay hidden, so a
  // re-sort can show a stale, incorrect "top 25" instead of the true top 25.
  if (tableShownRows[tableId] !== undefined) applyTableLimit(tableId);
}
function filterTableSearch(tableId,query) {
  const q=query.toLowerCase();
  if (q && typeof tableFull === 'function') tableFull(tableId);  // search every row, not just those drawn so far
  const tbody = document.querySelector('#'+tableId+' tbody');
  if(!tbody) return;
  if (q === '' && tableShownRows[tableId] !== undefined) {
    // No active search — restore the normal row-limit view instead of showing everything.
    tbody.querySelectorAll('tr:not(.show-more-row)').forEach(row=>{row.style.display='';});
    applyTableLimit(tableId);
    return;
  }
  tbody.querySelectorAll('tr:not(.show-more-row)').forEach(row=>{row.style.display=row.textContent.toLowerCase().includes(q)?'':'none';});
  // While actively searching, hide the "show more" control and don't let the
  // page-size limit re-hide genuine search matches beyond the default page size.
  const showMoreRow = tbody.querySelector('.show-more-row');
  if (showMoreRow) showMoreRow.style.display = 'none';
}


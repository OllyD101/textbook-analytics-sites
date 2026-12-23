// ============================================================
// DATA ENTRY
// ============================================================
// ============================================================
// TABLE SORT & SEARCH
// ============================================================
let sortState={};
// Columns where a small number is the good one, so the first tap puts the smallest on top
const SORT_LOW = { tblBowlStats: [5, 6, 7], tblBowlSpells: [8], tblWinSpells: [6] };
// Averages and rates: one innings of 8 not out isn't the best average at the club, so whoever has enough innings (or games)
// comes first and the rest follow. 'n' or 'sr' names the row's own count: data-n, or data-sr for innings with balls recorded.
const SORT_RATE = { tblBatStats: { 4: 'n', 5: 'sr' }, tblBowlStats: { 5: 'n', 6: 'n', 7: 'n' } };
const SORT_MIN_BOX = { tblBatStats: 'batMinInnings', tblBowlStats: 'bowlMinWickets' };
// a cell as a number: null when there's nothing to sort on ("-", "NO"), best figures by wickets then runs, 148* just above 148
function _sortNum(v) {
  if (!v || /^(?:[-\u2013\u2014]|NO|n\/a)$/i.test(v)) return null;
  const f = /^(\d+)[/-](\d+)$/.exec(v); if (f) return +f[1] * 1000 - +f[2];
  const n = parseFloat(v.replace(/[^0-9.-]/g, ''));
  return isNaN(n) || !/^[^a-z]*\d/i.test(v) ? undefined : n + (/\*$/.test(v) ? .5 : 0);     // undefined: words
}
function sortTable(tableId,colIdx) {
  if (typeof tableFull === 'function') tableFull(tableId);     // every row, not just those drawn so far
  const table=document.getElementById(tableId), tbody=table.querySelector('tbody');
  const rows=Array.from(tbody.querySelectorAll('tr:not(.show-more-row)'));
  const cells=rows.map(r=>{const text=_cellSortText(r.cells[colIdx]); return {r, text, n:_sortNum(text)};});
  const words=cells.some(c=>c.n===undefined);
  const low=(SORT_LOW[tableId]||[]).indexOf(colIdx)>=0;
  // the first tap shows the best (or newest) first, names from A; the next tap turns it round
  const key=tableId+colIdx, first=words||low, asc=key in sortState?!sortState[key]:first;
  _sortClear(tableId); sortState[key]=asc;
  table.querySelectorAll('thead th').forEach((th,i)=>{if(i===colIdx){th.classList.add(asc?'sort-asc':'sort-desc');th.setAttribute('aria-sort',asc?'ascending':'descending');}});
  const by=(SORT_RATE[tableId]||{})[colIdx], box=document.getElementById(SORT_MIN_BOX[tableId]);
  const min=by&&!(box&&+box.value>0)?(selYears.size===1?6:20):0;
  const group=c=>words?0:c.n===null?2:min&&(+c.r.dataset[by]||0)<min?1:0;     // blanks always go last
  cells.sort((a,b)=>group(a)-group(b)||(words?(asc?1:-1)*a.text.localeCompare(b.text):a.n===null?0:(asc?1:-1)*(a.n-b.n)));
  cells.forEach(c=>tbody.appendChild(c.r));
  const wrap=table.closest('.table-wrap'), what=tableId==='tblBowlStats'?'games':by==='sr'?'innings with balls recorded':'innings';
  if (min&&wrap) { let p=document.getElementById(tableId+'Note'); if(!p){p=document.createElement('p');p.id=tableId+'Note';p.className='tbl-note';p.setAttribute('role','status');wrap.parentNode.insertBefore(p,wrap);} p.textContent='Players with '+min+' or more '+what+' first, then the rest.'; }
  // Re-apply the row-limit/show-more logic against the NEW sort order — otherwise
  // whichever rows happened to be hidden under the old order stay hidden, so a
  // re-sort can show a stale, incorrect "top 25" instead of the true top 25.
  if (tableShownRows[tableId] !== undefined) applyTableLimit(tableId);
}
// back to unsorted: a table drawn again (new filters) is in its own order, so no heading should claim otherwise
function _sortClear(tableId) {
  Object.keys(sortState).forEach(k=>{ if (new RegExp('^'+tableId+'\\d+$').test(k)) delete sortState[k]; });
  document.querySelectorAll('#'+tableId+' thead th').forEach(th=>{th.classList.remove('sort-asc','sort-desc');th.removeAttribute('aria-sort');});
  const p=document.getElementById(tableId+'Note'); if (p) p.remove();
}
// Headings you can reach with Tab: a button inside each (its click carries on up to the heading's own onclick)
function _sortHeads() {
  document.querySelectorAll('thead th[onclick^="sortTable"]').forEach(th=>{
    if (th.querySelector('.th-b')) return;
    const b=document.createElement('button'); b.type='button'; b.className='th-b';
    while (th.firstChild) b.appendChild(th.firstChild);
    th.appendChild(b);
  });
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


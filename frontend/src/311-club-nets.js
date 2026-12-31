// ════ Winter nets: every Sunday from the first date to the last. Change these each winter; a Sunday with no nets goes in off. ════
var CLUB_NETS = { from: '2027-01-24', to: '2027-03-21', off: [] };
function netsAll() {
  var out = [], d = _isoDay(CLUB_NETS.from), end = _isoDay(CLUB_NETS.to), iso;
  for (; d <= end; d.setDate(d.getDate() + 7)) { iso = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); if (CLUB_NETS.off.indexOf(iso) === -1) out.push(iso); }
  return out;
}
function netsLeft() { var t = hbToday(); return netsAll().filter(function(d) { return d >= t; }); }
function netsDay(iso) { return _shortDate(iso, true).replace(/ \d\d$/, ''); }   // Sun 24 Jan
// on Home, from four weeks before the next one
function netsHome() {
  var n = netsLeft()[0]; if (!n || _isoDay(n) - _isoDay(hbToday()) > 28 * 864e5) return '';
  return '<button type="button" class="hb-pv" onclick="whenAll(function(){coOpen(\'nets\')})"><b>Nets: ' + (n === hbToday() ? 'today' : netsDay(n)) + '</b><span>What we’re working on, and drills for you</span></button>';
}

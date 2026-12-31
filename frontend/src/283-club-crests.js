// ════ Opposition crests (docs/crests). Names are matched loosely, so "Drax CC" and "Drax" both find drax.webp ════
var CRESTS = { beverleytown: 'beverley-town', brandesburton: 'brandesburton', carltontowers: 'carlton-towers', cherryburton: 'cherry-burton', cottingham: 'cottingham',
  daltonholme: 'dalton-holme', drax: 'drax', driffieldtown: 'driffield-town', driffield: 'driffield-town', eastrington: 'eastrington', gilberdyke: 'gilberdyke', gooletown: 'goole-town', goole: 'goole-town',
  hensall: 'hensall', hornsea: 'hornsea', hullstrikers: 'hull-strikers', hullzingari: 'hull-zingari', humbleton: 'humbleton', huttoncranswick: 'hutton-cranswick', kirkella: 'kirkella',
  londesboroughpark: 'londesborough-park', middletonnd: 'middleton-nd', middletonnorthdalton: 'middleton-nd', ncce: 'ncce', northcavecoalexporters: 'ncce', newport: 'newport', northferriby: 'north-ferriby',
  oldhymerians: 'old-hymerians', patrington: 'patrington', pelican: 'pelican', skirlaugh: 'skirlaugh', snainton: 'snainton', southcavebrantingham: 'south-cave', southcave: 'south-cave',
  southholderness: 'south-holderness', stamfordbridge: 'stamford-bridge', sutton: 'sutton', swanland: 'swanland', walkington: 'walkington', welton: 'welton', woodhousegrange: 'woodhouse-grange',
  yapham: 'yapham', ajax: 'ajax', barton: 'barton', travellingexiles: 'travelling-exiles' };
// crests drawn in dark ink get a thin light outline so they still read on the dark site
var CREST_HALO = { brandesburton: 1, humbleton: 1, kirkella: 1, 'londesborough-park': 1, 'north-ferriby': 1, snainton: 1, 'south-holderness': 1, walkington: 1, sutton: 1, 'beverley-town': 1, 'cherry-burton': 1, 'dalton-holme': 1, eastrington: 1, yapham: 1 };
var _crestBase = 'crests/';
// clubs Play-Cricket's tables call something else than our scorecards do
var CLUB_SAME = { suttononhull: 'sutton', middletonnorthdalton: 'middletonnd', bransholmekingswood: 'bransholme', northcavecoalexporters: 'ncce' };
function _crestKey(n) { var k = _clubKey(n); return CLUB_SAME[k] || k; }
function _clubKey(n) { return String(n || '').toLowerCase().replace(/\bcricket club\b|\bc\.?c\.?\b|,\s*yorks.*$|\bthe\b|\band\b/g, '').replace(/[^a-z]/g, ''); }
function crestFor(n) {
  var k = _crestKey(n); if (!k) return null;
  if (CRESTS[k]) return CRESTS[k];
  var best = null; Object.keys(CRESTS).forEach(function(c) { if (k.indexOf(c) === 0 && (!best || c.length > best.length)) best = c; });
  return best ? CRESTS[best] : null;
}
function crestHTML(n, cls) {
  var f = crestFor(n);
  if (!f) return '';
  return '<span class="crest ' + (cls || '') + (CREST_HALO[f] ? ' halo' : '') + '"><img src="' + _crestBase + f + '.webp" alt="' + _esc(n) + ' crest" loading="lazy" decoding="async"></span>';
}

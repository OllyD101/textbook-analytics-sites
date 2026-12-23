// ============================================================
// LEAGUE TABLE PAGE
// ============================================================

// FINAL STANDINGS — season complete.
var LEAGUE_TABLE = [
  {pos:1,  team:'Cottingham CC',        short:'Cottingham',    P:22, W:17, T:1, L:2,  pts:189, nrr: 2.01, isHessle:false},
  {pos:2,  team:'Beverley Town CC',     short:'Beverley',      P:22, W:15, T:0, L:7,  pts:166, nrr: 0.90, isHessle:false},
  {pos:3,  team:'Driffield Town CC',    short:'Driffield',     P:22, W:16, T:0, L:6,  pts:162, nrr: 0.88, isHessle:false},
  {pos:4,  team:'Hessle CC',            short:'Hessle',        P:22, W:15, T:0, L:5,  pts:158, nrr: 0.61, isHessle:true},
  {pos:5,  team:'Welton CC',            short:'Welton',        P:22, W:12, T:0, L:9,  pts:132, nrr: 0.29, isHessle:false},
  {pos:6,  team:'Kirkella CC',          short:'Kirkella',      P:22, W:9,  T:0, L:11, pts:114, nrr:-0.35, isHessle:false},
  {pos:7,  team:'Sutton-on-Hull CC',    short:'Sutton',        P:22, W:8,  T:1, L:13, pts:105, nrr: 0.26, isHessle:false},
  {pos:8,  team:'Hull Strikers CC',     short:'Hull Strikers', P:22, W:9,  T:0, L:11, pts:102, nrr:-0.34, isHessle:false},
  {pos:9,  team:'North Ferriby CC',     short:'N. Ferriby',    P:22, W:9,  T:0, L:12, pts:102, nrr:-0.07, isHessle:false},
  {pos:10, team:'Walkington CC',        short:'Walkington',    P:22, W:7,  T:0, L:11, pts:84,  nrr:-0.97, isHessle:false},
  {pos:11, team:'Cherry Burton CC',     short:'Cherry Burton', P:22, W:6,  T:0, L:15, pts:72,  nrr:-1.21, isHessle:false},
  {pos:12, team:'Brandesburton CC',     short:'Brandesburton', P:22, W:2,  T:0, L:18, pts:42,  nrr:-2.11, isHessle:false},
];

// FINAL STANDINGS — season complete. Hessle CC 2nd XI finished 2nd, promoted
// (PROMO_SPOTS_2ND = 2). This league is decided by Points Per Game (PPG).
var LEAGUE_TABLE_2ND = [
  {pos:1,  team:'Londesborough Park CC', short:'Londesborough', P:17, W:15, T:0, L:0,  pts:158, nrr: 4.43, isHessle:false, rem:0},
  {pos:2,  team:'Hessle CC 2nd XI',      short:'Hessle 2nd',    P:17, W:14, T:0, L:3,  pts:142, nrr: 0.85, isHessle:true,  rem:0},
  {pos:3,  team:'Humbleton CC',          short:'Humbleton',     P:18, W:11, T:1, L:5,  pts:123, nrr: 0.60, isHessle:false, rem:0},
  {pos:4,  team:'South Holderness CC',   short:'S.Holderness',  P:17, W:11, T:0, L:4,  pts:116, nrr: 1.46, isHessle:false, rem:0},
  {pos:5,  team:'Dalton Holme CC',       short:'Dalton Holme',  P:18, W:10, T:1, L:7,  pts:111, nrr:-0.03, isHessle:false, rem:0},
  {pos:6,  team:'Beverley Town CC 5th',  short:'Beverley 5th',  P:18, W:7,  T:0, L:10, pts:84,  nrr:-0.63, isHessle:false, rem:0},
  {pos:7,  team:'Swanland CC',           short:'Swanland',      P:18, W:6,  T:0, L:11, pts:82,  nrr:-0.80, isHessle:false, rem:0},
  {pos:8,  team:'Old Hymerians CC',      short:'Old Hymerians', P:18, W:7,  T:0, L:11, pts:80,  nrr:-0.23, isHessle:false, rem:0},
  {pos:9,  team:'South Cave CC',         short:'South Cave',    P:17, W:6,  T:0, L:10, pts:72,  nrr:-0.34, isHessle:false, rem:0},
  {pos:10, team:'Cottingham CC 3rd XI',  short:'Cottingham 3rd',P:18, W:7,  T:0, L:11, pts:76,  nrr:-0.23, isHessle:false, rem:0},
  {pos:11, team:'Kirkella CC 2nd XI',    short:'Kirkella 2nd',  P:17, W:6,  T:0, L:11, pts:64,  nrr:-1.39, isHessle:false, rem:0},
  {pos:12, team:'Hutton Cranswick CC',   short:'Hutton Cr.',    P:17, W:5,  T:0, L:12, pts:62,  nrr:-1.18, isHessle:false, rem:0},
  {pos:13, team:'Eastrington CC',        short:'Eastrington',   P:18, W:4,  T:0, L:12, pts:56,  nrr:-1.44, isHessle:false, rem:0},
];

var PROMO_SPOTS_2ND = 2;
var LEAGUE_DIVS = {};   // division names of the current tables, by XI
var LEAGUE_TABLES = {};   // tables for other XIs (e.g. the 3rd XI), from league.json
// Past seasons' final tables (league.json "history": season -> XI -> table), kept by the automation
var LEAGUE_HISTORY = {};
function leagueCurrentYear(xi) {
  var last = CRICKET_DATA.matches.filter(function(m) { return m.Team === xi; }).reduce(function(a, m) { return m.Date > a ? m.Date : a; }, '');
  return last.slice(0, 4);
}

var PROMO_SPOTS = 2;
var RELG_SPOTS  = 2;

// "Final Standing, 2026" once that XI's season is over; "Standing, 2027 · after 15 May" while it's on
// (the table follows the latest league game the automation fetched, so the year follows the data)
function leagueSeasonLabel(xi) {
  var last = CRICKET_DATA.matches.filter(function(m) { return m.Team === xi; }).reduce(function(a, m) { return m.Date > a ? m.Date : a; }, '');
  if (!last) return 'League Standing';
  var year = last.slice(0, 4), days = (Date.now() - _isoDay(last).getTime()) / 86400000;
  var over = days > 21 || new Date().getFullYear() > +year;
  return over ? 'Final Standing, ' + year : 'Standing, ' + year + ' \u00b7 after ' + _isoDay(last).getDate() + ' ' + _MONTHS[_isoDay(last).getMonth()];
}





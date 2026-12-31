// ============================================================
// SMART CHART LABELS
// ============================================================
const PLAYER_LABEL_MAP = {
    "Adnan Khan": "A. Khan",
    "Andrew Jude": "Jude",
    "Andy Jude": "Jude",
    "Craig Asquith": "C. Asquith",
    "Danny Hudson": "D. Hudson",
    "Ethan Chappell": "E. Chappell",
    "Graham Broadley": "G. Broadley",
    "Hamed Khan": "Ham. Khan",
    "Hasnain Khan": "Has. Khan",
    "Jack Rudston": "J. Rudston",
    "Jack Walker": "J. Walker",
    "Jacob Hudson": "Ja. Hudson",
    "Joe Broadley": "J. Broadley",
    "Joe Hudson": "Jo. Hudson",
    "Jordan Callis": "Callis",
    "Josh Chappell": "J. Chappell",
    "Kieran Hudson": "K. Hudson",
    "Mark Chappell": "M. Chappell",
    "Mark Rudston": "M. Rudston",
    "Najeeb Shah": "Najeeb",
    "Navin Shah": "Navin",
    "Peter Walker": "P. Walker",
    "Ryan Callis": "Callis",
    "Sam Asquith": "S. Asquith",
    "Simranjeet Singh": "Si. Singh",
    "Sukhjit Singh": "Su. Singh",
    "Waqar Khan": "Waq. Khan"
  };

function chartName(fullName) {
  if(!fullName) return '';
  if(PLAYER_LABEL_MAP[fullName]) return PLAYER_LABEL_MAP[fullName];
  const parts = fullName.trim().split(' ');
  return parts[parts.length - 1];
}

function chartNames(names) {
  const short = names.map(chartName); short.full = names; return short;   // full: for the rows in 122-bar-lists.js
}


// ============================================================
// GLOBAL
// ============================================================

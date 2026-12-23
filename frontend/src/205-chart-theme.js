// Design System V2 — Chart.js global polish (runs before onload renders)
// Chart.js theming: fonts, grid and tooltip colours for every chart.
var CHART_THEME = {
  dark:  { tickColor:'#94A0B3', gridColor:'rgba(148,160,179,0.10)',
           tooltipBg:'rgba(27,33,44,0.96)', tooltipBorder:'#2A3140',
           tooltipTitle:'#EAEFF7', tooltipBody:'#94A0B3' }
};

function applyChartTheme(mode) {
  if (!window.Chart) return;
  var t = CHART_THEME[mode] || CHART_THEME.dark;
  Chart.defaults.font.family = "'Inter', sans-serif";
  Chart.defaults.font.size = 11;
  Chart.defaults.color = t.tickColor;
  Chart.defaults.borderColor = t.gridColor;
  Chart.defaults.elements.bar.borderRadius = 3;
  Chart.defaults.elements.bar.borderSkipped = 'bottom';
  Chart.defaults.elements.line.borderWidth = 2;
  Chart.defaults.elements.point.hoverRadius = 5;
  Chart.defaults.plugins.legend.labels.boxWidth = 10;
  Chart.defaults.plugins.legend.labels.boxHeight = 10;
  Chart.defaults.plugins.legend.labels.usePointStyle = true;
  Chart.defaults.plugins.legend.labels.padding = 14;
  Chart.defaults.plugins.legend.labels.color = t.tickColor;
  Chart.defaults.plugins.tooltip.backgroundColor = t.tooltipBg;
  Chart.defaults.plugins.tooltip.borderColor = t.tooltipBorder;
  Chart.defaults.plugins.tooltip.borderWidth = 1;
  Chart.defaults.plugins.tooltip.titleColor = t.tooltipTitle;
  Chart.defaults.plugins.tooltip.bodyColor = t.tooltipBody;
  Chart.defaults.plugins.tooltip.padding = 10;
  Chart.defaults.plugins.tooltip.cornerRadius = 8;
  Chart.defaults.plugins.tooltip.displayColors = true;
  Chart.defaults.plugins.tooltip.boxPadding = 4;
  Chart.defaults.animation.duration = 450;
  Chart.defaults.animation.easing = 'easeOutQuart';
}

if (window.Chart) {
  applyChartTheme('dark');
}

// The site has one (dark) look. Clear any old saved choice from when a light theme was planned.
function initTheme() {
  try { localStorage.removeItem('hesslecc-theme'); } catch (e) {}
  document.documentElement.removeAttribute('data-theme');
  applyChartTheme('dark');
}


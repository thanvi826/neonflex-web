// calls-ui.js : Calls screen par "Calls (naya pehle)" bar
(function () {
  const C = '#22d3ee';
  const FILTER_ICON =
    '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="' + C +
    '" stroke-width="2" stroke-linecap="round">' +
    '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/>' +
    '<circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/></svg>';

  function run() {
    const tab = document.getElementById('tab-calls');
    if (!tab || document.getElementById('callsBar')) return;

    const bar = document.createElement('div');
    bar.id = 'callsBar';
    bar.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;' +
      'margin:10px 14px 14px;padding:12px 16px;border-radius:26px;' +
      'border:1.5px solid #a855f7;' +
      'background:linear-gradient(90deg,rgba(60,20,100,0.85),rgba(12,6,30,0.9));' +
      'box-shadow:0 0 14px rgba(168,85,247,0.5);color:#ffffff;font-size:16px;';
    bar.innerHTML =
      '<span><b>Calls</b> <span style="color:#c4b5fd;font-size:14px;">(naya pehle)</span></span>' +
      '<span style="display:flex;">' + FILTER_ICON + '</span>';

    tab.insertBefore(bar, tab.firstChild);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run);
  } else {
    run();
  }
  setInterval(run, 1000);
})();

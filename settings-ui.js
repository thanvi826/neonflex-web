// settings-ui.js : Settings rows par icons
(function () {
  const ICONS = [
    ['Profile edit', '👀'],
    ['Account', '🪪'],
    ['Chats', '🎨'],
    ['Sound effects', '🔔'],
    ['Message padh', '🗣'],
    ['Storage', '🗄️'],
    ['Help', '❓'],
    ['About', 'ℹ️']
  ];

  function run() {
    document.querySelectorAll('.set-row').forEach(function (row) {
      if (row.dataset.iconDone) return;
      const text = (row.textContent || '').trim();
      const hit = ICONS.find(function (x) { return text.indexOf(x[0]) === 0; });
      if (!hit) return;
      row.dataset.iconDone = '1';

      const ic = document.createElement('span');
      ic.textContent = hit[1];
      ic.style.cssText =
        'display:inline-flex;align-items:center;justify-content:center;' +
        'width:46px;height:46px;min-width:46px;border-radius:50%;' +
        'border:1.5px solid #22d3ee;box-shadow:0 0 12px rgba(34,211,238,0.6);' +
        'font-size:22px;margin-right:12px;';
      row.insertBefore(ic, row.firstChild);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run);
  } else {
    run();
  }
  setTimeout(run, 1500);
})();

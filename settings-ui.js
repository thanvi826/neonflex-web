// settings-ui.js : Settings rows par sirf neon line icons (purane emoji chhupao)
(function () {
  const C = '#22d3ee';
  function svg(inner) {
    return '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="' + C +
      '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + inner + '</svg>';
  }

  const ICONS = [
    ['Profile edit', svg('<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M14 6l4 4"/>')],
    ['Account', svg('<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3z"/><rect x="9" y="11" width="6" height="5" rx="1"/><path d="M10 11V9.5a2 2 0 0 1 4 0V11"/>')],
    ['Chats', svg('<path d="M12 3a9 9 0 1 0 0 18c1 0 1.5-.7 1.5-1.5 0-1-.8-1.5-.8-2.5 0-1 .8-1.5 1.8-1.5H17a4 4 0 0 0 4-4c0-4.5-4-8.5-9-8.5z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7.5" r="1"/><circle cx="15" cy="7.5" r="1"/>')],
    ['Sound effects', svg('<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4l2-2z"/><path d="M10 20a2 2 0 0 0 4 0"/>')],
    ['Message padh', svg('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/>')],
    ['Storage', svg('<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6"/><path d="M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/>')],
    ['Help', svg('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.5V14"/><circle cx="12" cy="17" r=".6"/>')],
    ['About', svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><circle cx="12" cy="8" r=".6"/>')]
  ];

  function hasLetters(t) {
    return /[A-Za-z0-9\u0900-\u097F]/.test(t);
  }
  function isChevron(t) {
    return /^[›>❯✓]+$/.test(t);
  }

  // Purane emoji wale icon chhupao
  function hideOldIcons(row) {
    Array.from(row.children).forEach(function (child) {
      if (child.dataset.neon || child.dataset.oldHidden) return;
      if (child.tagName === 'INPUT' || child.querySelector('input')) return;
      const t = (child.textContent || '').trim();
      if (t && !hasLetters(t) && !isChevron(t)) {
        child.style.display = 'none';
        child.dataset.oldHidden = '1';
      }
    });
    row.querySelectorAll('*').forEach(function (el) {
      if (el.children.length) return;
      if (el.dataset.oldHidden || el.closest('[data-neon]') || el.closest('input')) return;
      const t = (el.textContent || '').trim();
      if (t && !hasLetters(t) && !isChevron(t)) {
        el.style.display = 'none';
        el.dataset.oldHidden = '1';
      }
    });
  }

  function run() {
    document.querySelectorAll('.set-row').forEach(function (row) {
      hideOldIcons(row);
      if (row.dataset.iconDone) return;
      const text = (row.textContent || '').trim();
      const hit = ICONS.find(function (x) { return text.indexOf(x[0]) !== -1; });
      if (!hit) return;
      row.dataset.iconDone = '1';

      const ic = document.createElement('span');
      ic.dataset.neon = '1';
      ic.innerHTML = hit[1];
      ic.style.cssText =
        'display:inline-flex;align-items:center;justify-content:center;' +
        'width:50px;height:50px;min-width:50px;border-radius:50%;' +
        'border:1.5px solid ' + C + ';box-shadow:0 0 12px rgba(34,211,238,0.6);' +
        'margin-right:12px;background:rgba(8,6,28,0.6);';
      row.insertBefore(ic, row.firstChild);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run);
  } else {
    run();
  }
  setInterval(run, 800);
})();

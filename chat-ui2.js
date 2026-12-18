// chat-ui2.js : Chat header aur composer par neon line icons (emoji ki jagah)
(function () {
  const C = '#22d3ee';
  function svg(inner) {
    return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="' + C +
      '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + inner + '</svg>';
  }

  const MAP = {
    '←': svg('<path d="M19 12H5M11 6l-6 6 6 6"/>'),
    '📹': svg('<rect x="2" y="7" width="13" height="10" rx="2"/><path d="M15 10l7-4v12l-7-4"/>'),
    '📞': svg('<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>'),
    '⋮': svg('<circle cx="12" cy="5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="19" r="1.5"/>'),
    '😊': svg('<circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><circle cx="9" cy="10" r=".6"/><circle cx="15" cy="10" r=".6"/>'),
    '📎': svg('<path d="M21 11l-8.5 8.5a5 5 0 0 1-7-7L14 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L15 7"/>'),
    '📷': svg('<path d="M4 7h3l2-3h6l2 3h3v12H4z"/><circle cx="12" cy="13" r="4"/>'),
    '🎤': svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>')
  };
  const SEND = svg('<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>');

  function run() {
    document.querySelectorAll('button').forEach(function (btn) {
      if (btn.dataset.neonDone) return;

      if (btn.id === 'sendBtn') {
        btn.innerHTML = SEND;
        btn.dataset.neonDone = '1';
        return;
      }

      const key = (btn.textContent || '').replace(/\uFE0F/g, '').trim();
      if (!key || !MAP[key]) return;
      btn.innerHTML = MAP[key];
      btn.dataset.neonDone = '1';
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run);
  } else {
    run();
  }
  setInterval(run, 1000);
})();

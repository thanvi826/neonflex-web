// chat-ui.js : Chats screen - filter button, placeholder, hint text
(function () {
  function showMsg(text) {
    const d = document.createElement('div');
    d.textContent = text;
    d.style.cssText = 'position:fixed;left:50%;bottom:90px;transform:translateX(-50%);' +
      'background:#2a1040;color:#fff;border:1px solid #d946ef;padding:12px 18px;' +
      'border-radius:14px;z-index:99999;font-size:15px;max-width:88%;text-align:center;' +
      'box-shadow:0 0 18px #d946ef';
    document.body.appendChild(d);
    setTimeout(function () { d.remove(); }, 2500);
  }

  function run() {
    // Search box ka placeholder
    const input = document.getElementById('searchInput');
    if (input) {
      input.placeholder = 'Username se search karein';
      // Enter dabane par search ho
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          const sb = document.getElementById('searchBtn');
          if (sb) sb.click();
        }
      });
    }

    // Purana search button chhupao (Enter se kaam chalega)
    const sb = document.getElementById('searchBtn');
    if (sb) sb.style.display = 'none';

    // Filter button search ke baad
    const box = document.querySelector('.search-box');
    if (box && !document.getElementById('filterBtn')) {
      const fb = document.createElement('button');
      fb.id = 'filterBtn';
      fb.type = 'button';
      fb.textContent = '☰';
      fb.title = 'Filter';
      fb.addEventListener('click', function () {
        showMsg('Filter options jaldi aayenge');
      });
      box.appendChild(fb);
    }

    // "Tap and hold a chat" text chat list ke neeche
    const list = document.getElementById('chatList');
    if (list && !document.getElementById('holdHint')) {
      const h = document.createElement('div');
      h.id = 'holdHint';
      h.textContent = 'Tap and hold a chat for more options';
      h.style.cssText = 'text-align:center;color:#a78bfa;font-size:14px;margin:18px 14px;';
      list.insertAdjacentElement('afterend', h);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run);
  } else {
    run();
  }
  setTimeout(run, 1500);
})();

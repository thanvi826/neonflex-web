// images-ui.js : neon PNG images (logo, chats, status, calls)
(function () {
  function mk(id, src, style) {
    const im = document.createElement('img');
    im.id = id;
    im.src = src;
    im.alt = '';
    im.style.cssText = style;
    im.onerror = function () { im.dataset.broken = '1'; im.style.display = 'none'; };
    return im;
  }

  function show(im, want) {
    if (!im) return;
    im.style.display = (want && !im.dataset.broken) ? 'block' : 'none';
  }

  function run() {
    // 1) Header logo
    const top = document.querySelector('.home-top');
    if (top && !document.getElementById('imgLogo')) {
      top.insertBefore(
        mk('imgLogo', 'logo.png', 'width:58px;height:58px;object-fit:contain;margin-right:8px;'),
        top.firstChild
      );
    }

    // 2) Chats screen: "Tap and hold" text se pehle
    const hint = document.getElementById('holdHint');
    if (hint && !document.getElementById('imgChats')) {
      hint.parentNode.insertBefore(
        mk('imgChats', 'chats-empty.png', 'display:block;width:72%;max-width:320px;margin:20px auto 0;'),
        hint
      );
    }

    // 3) Updates screen: sirf tab dikhe jab koi dost ka status na ho
    const tu = document.getElementById('tab-updates');
    if (tu && !document.getElementById('imgStatus')) {
      tu.appendChild(
        mk('imgStatus', 'status-empty.png', 'display:block;width:72%;max-width:320px;margin:20px auto;')
      );
    }
    show(document.getElementById('imgStatus'), tu && !tu.querySelector('[data-uid]'));

    // 4) Calls screen: neeche hero image
    const tc = document.getElementById('tab-calls');
    if (tc && !document.getElementById('imgCalls')) {
      tc.appendChild(
        mk('imgCalls', 'calls-hero.png', 'display:block;width:90%;max-width:360px;margin:24px auto;')
      );
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run);
  } else {
    run();
  }
  setInterval(run, 1000);
})();

/* chatlist.js - NeonFlex chat list
   1) Chat list me username se @ hata deta hai
   2) Gol avatar (J, S wala) me user ki photo lagata hai
   3) Avatar par tap karne se poori profile (About sahit) khulti hai
*/
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var BUCKET = 'media';
  var client = new Appwrite.Client().setEndpoint(CFG.endpoint).setProject(CFG.project);
  var db = new Appwrite.Databases(client);
  var storage = new Appwrite.Storage(client);
  var cache = {};            // username -> user document (ya null)
  var openedFromList = false;

  var css = [
    '.pv-box span{display:block;white-space:pre-wrap;word-break:break-word;color:#e6dcff;font-size:15px;line-height:1.45;}',
    '.cl-avatar-click{cursor:pointer;}'
  ].join('\n');

  function toast(msg) {
    var t = $('toast');
    if (!t) { alert(msg); return; }
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.add('hidden'); }, 2500);
  }

  function avatarUrl(fileId) {
    if (!fileId) return '';
    try { return String(storage.getFileView(BUCKET, fileId)); } catch (e) { return ''; }
  }

  // Photo ho to photo, warna naam ka pehla akshar (hidden ho to 🔒)
  function fillAvatar(el, doc, hidden) {
    el.innerHTML = '';
    var url = (doc && !hidden) ? avatarUrl(doc.avatarId) : '';
    if (url) {
      var img = document.createElement('img');
      img.src = url;
      img.alt = '';
      img.style.cssText = 'width:100%;height:100%;object-fit:cover;border-radius:50%;display:block;';
      el.appendChild(img);
    } else if (hidden) {
      el.textContent = '🔒';
    } else {
      var label = (doc && (doc.name || doc.username)) || '?';
      el.textContent = label.charAt(0).toUpperCase();
    }
  }

  function getDoc(username) {
    if (!cache[username]) {
      cache[username] = db.listDocuments(CFG.db, CFG.users, [
        Appwrite.Query.equal('username', username),
        Appwrite.Query.limit(1)
      ]).then(function (r) {
        return r.documents[0] || null;
      }).catch(function () {
        delete cache[username];
        return null;
      });
    }
    return cache[username];
  }

  function showScreen(id) {
    document.querySelectorAll('.screen').forEach(function (s) { s.classList.remove('active'); });
    var el = $(id);
    if (el) el.classList.add('active');
  }

  // Dusre user ki profile (list ke avatar se)
  function openProfile(username) {
    delete cache[username];
    getDoc(username).then(function (doc) {
      if (!doc) { toast('Profile nahi mila'); return; }
      var hidden = doc.hidden === true;
      fillAvatar($('pvAvatar'), doc, hidden);
      $('pvName').textContent = doc.name || doc.username;
      $('pvUser').textContent = doc.username;
      $('pvAbout').textContent = hidden
        ? 'Is user ne profile hide ki hai'
        : (doc.about || 'About abhi khali hai');
      $('pvStatus').textContent = '';
      openedFromList = true;
      showScreen('profile');
    });
  }

  // Ek chat row me: @ hatao, photo lagao, avatar par click set karo
  function processRow(row) {
    if (!row || row.nodeType !== 1 || row.dataset.clDone) return;
    row.dataset.clDone = '1';

    var walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT, null);
    var node, username = '';
    while ((node = walker.nextNode())) {
      var t = node.nodeValue.trim();
      if (t.charAt(0) === '@') {
        username = t.slice(1).trim();
        node.nodeValue = node.nodeValue.replace('@', '');
        break;
      }
    }
    if (!username) return;

    var avatar = null;
    var els = row.querySelectorAll('*');
    for (var i = 0; i < els.length; i++) {
      if (els[i].textContent.trim().length === 1) { avatar = els[i]; break; }
    }
    if (!avatar) return;

    avatar.classList.add('cl-avatar-click');
    avatar.addEventListener('click', function (e) {
      e.stopPropagation();
      e.preventDefault();
      openProfile(username);
    });

    getDoc(username).then(function (doc) {
      if (doc && doc.hidden !== true) fillAvatar(avatar, doc, false);
    });
  }

  function processAll() {
    var list = $('chatList');
    if (!list) return;
    Array.prototype.forEach.call(list.children, processRow);
  }

  // Profile screen me "@" na dikhe (dono jagah se: list aur chat header)
  function stripAt(el) {
    if (!el) return;
    function fix() {
      var t = el.textContent;
      if (t.charAt(0) === '@') el.textContent = t.slice(1);
    }
    fix();
    new MutationObserver(fix).observe(el, { childList: true, characterData: true, subtree: true });
  }

  function init() {
    var st = document.createElement('style');
    st.textContent = css;
    document.head.appendChild(st);

    var list = $('chatList');
    if (list) {
      processAll();
      new MutationObserver(processAll).observe(list, { childList: true, subtree: true });
    }

    stripAt($('pvUser'));
    stripAt($('myUser'));

    // Capture phase: list se khuli profile ka back button chat list par le jaye
    document.addEventListener('click', function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      if (t.closest('#peerBox')) openedFromList = false;
      if (openedFromList && t.closest('#profBack')) {
        e.stopPropagation();
        e.stopImmediatePropagation();
        openedFromList = false;
        if (typeof showTab === 'function') showTab('tab-chats');
        showScreen('home');
      }
    }, true);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

/* callhistory.js - NeonFlex call history
   Calls tab me sabhi calls (kis ko, kab, kis date par) dikhata hai.
   Row ya 📞 dabane par us user ki chat khulti hai aur call shuru hoti hai.
*/
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var CALLS = CFG.calls || 'calls';

  var css = [
    '.ch-empty{text-align:center;color:#8f86ad;padding:30px 16px;font-size:14px;}',
    '.ch-row{display:flex;align-items:center;gap:12px;padding:14px 16px;border-bottom:1px solid #1a1230;cursor:pointer;}',
    '.ch-av{width:48px;height:48px;border-radius:50%;background:#1d1733;border:2px solid #c040ff;box-shadow:0 0 12px #c040ff55;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:18px;flex-shrink:0;overflow:hidden;color:#fff;}',
    '.ch-av img{width:100%;height:100%;object-fit:cover;}',
    '.ch-info{flex:1;min-width:0;}',
    '.ch-name{font-size:16px;font-weight:600;color:#fff;}',
    '.ch-sub{font-size:13px;color:#a99cd0;margin-top:3px;}',
    '.ch-sub.miss{color:#ff5c7a;}',
    '.ch-time{font-size:12px;color:#8f86ad;text-align:right;white-space:nowrap;}',
    '.ch-btn{width:42px;height:42px;border-radius:50%;border:0;background:linear-gradient(135deg,#8a2be2,#c040ff);color:#fff;font-size:18px;flex-shrink:0;box-shadow:0 0 14px #c040ff88;margin-left:4px;}',
    '.ch-head{padding:14px 16px 6px;color:#8f86ad;font-size:12px;}'
  ].join('\n');

  var client = new Appwrite.Client().setEndpoint(CFG.endpoint).setProject(CFG.project);
  var account = new Appwrite.Account(client);
  var db = new Appwrite.Databases(client);
  var storage = new Appwrite.Storage(client);
  var me = null;
  var userCache = {};

  function toast(msg) {
    var t = $('toast');
    if (!t) { alert(msg); return; }
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.add('hidden'); }, 2500);
  }

  // "aaj 03:32 pm", "kal 09:10 am", ya "12 Mar 2026, 06:30 pm"
  function fmtWhen(iso) {
    var d = new Date(iso), now = new Date();
    var y = new Date(now);
    y.setDate(now.getDate() - 1);
    var t = d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }).toLowerCase();
    if (d.toDateString() === now.toDateString()) return 'aaj ' + t;
    if (d.toDateString() === y.toDateString()) return 'kal ' + t;
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) + ', ' + t;
  }

  async function getMe() {
    if (!me) me = await account.get();
    return me;
  }

  async function getUser(id) {
    if (userCache[id]) return userCache[id];
    try {
      userCache[id] = await db.getDocument(CFG.db, CFG.users, id);
    } catch (e) {
      userCache[id] = { $id: id, username: 'user', name: 'User' };
    }
    return userCache[id];
  }

  // Meri calls: jo maine ki (callerId) + jo mujhe aayi (calleeId)
  async function fetchCalls(u) {
    var a = await db.listDocuments(CFG.db, CALLS, [
      Appwrite.Query.equal('callerId', u.$id),
      Appwrite.Query.orderDesc('$createdAt'),
      Appwrite.Query.limit(50)
    ]);
    var b = await db.listDocuments(CFG.db, CALLS, [
      Appwrite.Query.equal('calleeId', u.$id),
      Appwrite.Query.orderDesc('$createdAt'),
      Appwrite.Query.limit(50)
    ]);
    var map = {};
    a.documents.concat(b.documents).forEach(function (d) { map[d.$id] = d; });
    return Object.keys(map).map(function (k) { return map[k]; })
      .sort(function (x, y) { return new Date(y.$createdAt) - new Date(x.$createdAt); });
  }

  // Call ka label: outgoing / incoming / missed / declined
  function describe(c, u) {
    var out = c.callerId === u.$id;
    var label, miss = false;
    if (c.status === 'missed') {
      label = out ? 'Outgoing – koi jawab nahi' : 'Missed call';
      miss = !out;
    } else if (c.status === 'declined') {
      label = out ? 'Outgoing – cut ho gayi' : 'Declined';
      miss = !out;
    } else {
      label = out ? 'Outgoing call' : 'Incoming call';
    }
    return { peerId: out ? c.calleeId : c.callerId, label: label, miss: miss, out: out };
  }

  // Chat kholkar call shuru karna (existing search aur 📞 button use karta hai)
  function callPeer(username) {
    if (typeof showTab === 'function') showTab('tab-chats');
    var input = $('searchInput');
    input.value = username;
    $('searchBtn').click();
    setTimeout(function () {
      var results = $('searchResults');
      var kids = Array.prototype.slice.call(results.children);
      if (!kids.length) { toast('User nahi mila: ' + username); return; }
      var match = kids.find(function (el) { return el.textContent.indexOf(username) !== -1; }) || kids[0];
      match.click();
      setTimeout(function () {
        var btn = Array.prototype.slice.call(document.querySelectorAll('#chat button'))
          .find(function (b) { return b.textContent.trim() === '📞'; });
        if (btn) btn.click();
        else toast('Chat khul gayi, ab 📞 dabayein');
      }, 1500);
    }, 1200);
  }

  function esc(s) {
    var d = document.createElement('div');
    d.textContent = s == null ? '' : String(s);
    return d.innerHTML;
  }

  function avatarInner(doc) {
    var name = (doc && (doc.name || doc.username)) || '?';
    return esc(name.charAt(0).toUpperCase());
  }

  async function load() {
    var box = $('tab-calls');
    if (!box) return;
    box.innerHTML = '<div class="ch-empty">Calls load ho rahi hain...</div>';
    try {
      var u = await getMe();
      var calls = await fetchCalls(u);
      if (!calls.length) {
        box.innerHTML = '<div class="ch-empty">Abhi koi call nahi hai.<br>Chat khol kar 📞 dabayein.</div>';
        return;
      }
      // Sabhi peers ki details ek baar me
      var ids = {};
      calls.forEach(function (c) {
        var d = describe(c, u);
        ids[d.peerId] = true;
      });
      await Promise.all(Object.keys(ids).map(getUser));

      var html = '<div class="ch-head">Calls (naya pehle)</div>';
      calls.forEach(function (c) {
        var d = describe(c, u);
        var peer = userCache[d.peerId] || { username: 'user', name: 'User' };
        var name = peer.name || peer.username;
        html +=
          '<div class="ch-row" data-user="' + esc(peer.username) + '">' +
            '<div class="ch-av">' + avatarInner(peer) + '</div>' +
            '<div class="ch-info">' +
              '<div class="ch-name">' + esc(name) + '</div>' +
              '<div class="ch-sub' + (d.miss ? ' miss' : '') + '">' +
                (d.out ? '↗ ' : '↙ ') + esc(d.label) +
              '</div>' +
            '</div>' +
            '<div class="ch-time">' + esc(fmtWhen(c.$createdAt)) + '</div>' +
            '<button class="ch-btn" data-user="' + esc(peer.username) + '">📞</button>' +
          '</div>';
      });
      box.innerHTML = html;
      box.querySelectorAll('.ch-row').forEach(function (row) {
        row.addEventListener('click', function () { callPeer(row.getAttribute('data-user')); });
      });
    } catch (e) {
      box.innerHTML = '<div class="ch-empty">Calls load nahi hui</div>';
      toast('Calls error: ' + e.message);
    }
  }

  function init() {
    var st = document.createElement('style');
    st.textContent = css;
    document.head.appendChild(st);

    var tab = $('tab-calls');
    if (!tab) return;
    // Jab Calls tab khule, list refresh ho
    new MutationObserver(function () {
      if (tab.classList.contains('active')) load();
    }).observe(tab, { attributes: true, attributeFilter: ['class'] });
    var navCalls = document.querySelector('[data-tab="tab-calls"]');
    if (navCalls) navCalls.addEventListener('click', load);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

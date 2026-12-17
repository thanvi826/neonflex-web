/* profile.js - NeonFlex profile
   1) Apni profile edit (naam, about, photo) - Settings me
   2) Dusre user ki profile - chat header me naam/photo tap karne par
*/
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var BUCKET = 'media';

  // ---- CSS (apne aap lagti hai) ----
  var css = [
    '.hidden{display:none !important;}',
    '.avatar{overflow:hidden;}',
    '.avatar img{width:100%;height:100%;object-fit:cover;border-radius:50%;display:block;}',
    '.pv-avatar{width:120px;height:120px;border-radius:50%;margin:24px auto 12px;display:flex;align-items:center;justify-content:center;font-size:44px;font-weight:700;color:#fff;background:#2a1d4d;border:3px solid #c040ff;box-shadow:0 0 22px #c040ff88;overflow:hidden;}',
    '.pv-avatar img{width:100%;height:100%;object-fit:cover;}',
    '.pv-name{text-align:center;font-size:22px;font-weight:700;color:#fff;margin:0;}',
    '.pv-user{text-align:center;color:#a99cd0;margin:4px 0 16px;}',
    '.pv-box{background:#16102a;border-radius:14px;padding:12px 14px;margin:10px 14px;color:#e6dcff;}',
    '.pv-box small{display:block;color:#9a8fb8;margin-bottom:4px;}',
    '.edit-box{padding:12px;}',
    '.edit-box input,.edit-box textarea{width:100%;box-sizing:border-box;margin:6px 0 10px;padding:12px;border-radius:12px;border:1px solid #6a3cff55;background:#1d1733;color:#fff;font-size:15px;}',
    '.edit-box textarea{min-height:70px;resize:none;font-family:inherit;}',
    '.about-line{color:#cfc4ec;font-size:13px;margin:4px 0 0;}'
  ].join('\n');
  var st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  // ---- Appwrite ----
  var client = new Appwrite.Client().setEndpoint(CFG.endpoint).setProject(CFG.project);
  var account = new Appwrite.Account(client);
  var db = new Appwrite.Databases(client);
  var storage = new Appwrite.Storage(client);
  var me = null;     // login account
  var myDoc = null;  // users collection me apna document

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

  // photo ho to photo, nahi to naam ka pehla akshar
  function fillAvatar(el, doc) {
    el.innerHTML = '';
    var url = doc ? avatarUrl(doc.avatarId) : '';
    if (url) {
      var img = document.createElement('img');
      img.src = url;
      el.appendChild(img);
    } else {
      var label = (doc && (doc.name || doc.username)) || '?';
      el.textContent = label.charAt(0).toUpperCase();
    }
  }

  // ---- Apni profile load karna ----
  async function loadMine() {
    try {
      me = await account.get();
    } catch (e) {
      return; // login nahi hai, kuch mat dikhao
    }
    try {
      myDoc = await db.getDocument(CFG.db, CFG.users, me.$id);
    } catch (e) {
      toast('Profile load error: ' + e.message);
      return;
    }
    $('myName').textContent = myDoc.name || myDoc.username;
    $('myUser').textContent = '@' + myDoc.username;
    $('myAbout').textContent = myDoc.about || 'About abhi khali hai';
    fillAvatar($('myAvatar'), myDoc);
    $('profName').value = myDoc.name || '';
    $('profAbout').value = myDoc.about || '';
  }

  // ---- Apni profile save karna ----
  async function saveMine() {
    if (!myDoc || !me) { toast('Pehle login karein'); return; }
    var btn = $('saveProfBtn');
    var name = $('profName').value.trim().slice(0, 60);
    var about = $('profAbout').value.trim().slice(0, 200);
    var file = $('profPhoto').files[0];
    var avatarId = myDoc.avatarId || '';

    btn.disabled = true;
    btn.textContent = 'Save ho raha hai...';
    try {
      if (file) {
        if (file.size > 5 * 1024 * 1024) {
          toast('Photo 5 MB se chhoti honi chahiye');
          return;
        }
        var up = await storage.createFile(BUCKET, Appwrite.ID.unique(), file);
        avatarId = up.$id;
      }
      myDoc = await db.updateDocument(CFG.db, CFG.users, me.$id, {
        name: name || myDoc.username,
        about: about,
        avatarId: avatarId
      });
      $('profPhoto').value = '';
      $('editBox').classList.add('hidden');
      await loadMine();
      toast('Profile save ho gaya ✅');
    } catch (e) {
      toast('Save error: ' + e.message);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Save';
    }
  }

  // ---- Dusre user ki profile (chat header se) ----
  async function openPeer() {
    var raw = ($('chatTitle').textContent || '').trim().replace(/^@/, '');
    if (!raw || raw === 'Chat') { toast('Pehle chat kholein'); return; }
    try {
      var res = await db.listDocuments(CFG.db, CFG.users, [
        Appwrite.Query.equal('username', raw), Appwrite.Query.limit(1)
      ]);
      if (!res.documents.length) {
        res = await db.listDocuments(CFG.db, CFG.users, [
          Appwrite.Query.equal('name', raw), Appwrite.Query.limit(1)
        ]);
      }
      if (!res.documents.length) { toast('Profile nahi mila'); return; }
      showPeer(res.documents[0]);
    } catch (e) {
      toast('Profile error: ' + e.message);
    }
  }

  function showPeer(doc) {
    fillAvatar($('pvAvatar'), doc);
    $('pvName').textContent = doc.name || doc.username;
    $('pvUser').textContent = '@' + doc.username;
    $('pvAbout').textContent = doc.about || 'About abhi khali hai';
    $('pvStatus').textContent = ($('peerStatus') && $('peerStatus').textContent) || '';
    document.querySelectorAll('.screen').forEach(function (s) { s.classList.remove('active'); });
    $('profile').classList.add('active');
  }

  function backToChat() {
    $('profile').classList.remove('active');
    $('chat').classList.add('active');
  }

  function bind() {
    $('editProfBtn').addEventListener('click', function () {
      $('editBox').classList.toggle('hidden');
    });
    $('saveProfBtn').addEventListener('click', saveMine);
    $('peerBox').addEventListener('click', openPeer);
    $('profBack').addEventListener('click', backToChat);
    var settingsBtn = document.querySelector('[data-tab="tab-settings"]');
    if (settingsBtn) settingsBtn.addEventListener('click', loadMine);
    setTimeout(loadMine, 1500);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bind);
  } else {
    bind();
  }
})();

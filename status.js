/* status.js - NeonFlex Status (Updates tab)
   1) Text, photo, video status lagayein
   2) Privacy: sab ko / ye log chhod kar / sirf ye log
   3) Status 24 ghante baad apne aap chhup jata hai
   Note: privacy abhi app ke andar lagti hai (baad me Appwrite Function se pakki hogi)
*/
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var BUCKET = 'media';
  var COLL = CFG.statuses || 'statuses';
  var MAX_MB = 50;
  var DAY_MS = 24 * 60 * 60 * 1000;
  var SHOW_MS = 5000;
  var BGS = [
    'linear-gradient(135deg,#7b2ff7,#ff3fd0)',
    'linear-gradient(135deg,#1e6bff,#3ba7ff)',
    'linear-gradient(135deg,#0f2027,#2c5364)',
    'linear-gradient(135deg,#f12711,#f5af19)',
    'linear-gradient(135deg,#11998e,#38ef7d)'
  ];

  var client = new Appwrite.Client().setEndpoint(CFG.endpoint).setProject(CFG.project);
  var account = new Appwrite.Account(client);
  var db = new Appwrite.Databases(client);
  var storage = new Appwrite.Storage(client);

  var me = null;
  var allStatuses = [];
  var users = {};
  var userList = [];
  var viewer = null;
  var form = { type: 'text', privacy: 'all', bg: 0, file: null, people: {} };

  var css = [
    '.st-hidden{display:none !important;}',
    '.st-sec{padding:14px 16px 6px;color:#8f86ad;font-size:12px;letter-spacing:.5px;}',
    '.st-row{display:flex;align-items:center;gap:12px;padding:12px 16px;border-bottom:1px solid #1a1230;cursor:pointer;}',
    '.st-wrap{position:relative;width:56px;height:56px;flex-shrink:0;}',
    '.st-ring{width:56px;height:56px;border-radius:50%;padding:2px;background:linear-gradient(135deg,#c040ff,#3ba7ff);flex-shrink:0;}',
    '.st-ring.seen{background:#3a2b66;}',
    '.st-ring > div{width:100%;height:100%;border-radius:50%;background:#1d1733;overflow:hidden;display:flex;align-items:center;justify-content:center;font-weight:700;color:#fff;font-size:20px;}',
    '.st-ring img{width:100%;height:100%;object-fit:cover;}',
    '.st-plus{position:absolute;right:-2px;bottom:-2px;width:22px;height:22px;border-radius:50%;background:#c040ff;color:#fff;font-size:16px;line-height:20px;text-align:center;font-weight:700;border:2px solid #07040f;}',
    '.st-info{flex:1;min-width:0;}',
    '.st-name{font-size:16px;font-weight:600;color:#fff;}',
    '.st-sub{font-size:13px;color:#a99cd0;margin-top:3px;}',
    '.st-empty{text-align:center;color:#8f86ad;padding:24px 16px;font-size:14px;}',
    '.st-modal{position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(7,4,15,.8);display:none;align-items:flex-end;justify-content:center;z-index:70;}',
    '.st-modal.open{display:flex;}',
    '.st-sheet{width:100%;max-height:92vh;overflow-y:auto;background:#120c24;border-top:1px solid #6a3cff66;border-radius:22px 22px 0 0;padding:16px 16px 28px;box-sizing:border-box;}',
    '.st-sheet h3{margin:0 0 6px;font-size:19px;color:#fff;}',
    '.st-lbl{color:#cfc4ec;font-size:13px;margin:14px 0 6px;}',
    '.st-seg{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-top:10px;}',
    '.st-seg.two{grid-template-columns:1fr;}',
    '.st-opt{padding:12px 8px;border-radius:14px;border:1px solid #3a2b66;background:#1d1733;color:#fff;font-size:14px;text-align:center;}',
    '.st-opt.on{border-color:#ff3fd0;box-shadow:0 0 12px #ff3fd066;background:#2a1656;}',
    '.st-sheet textarea{width:100%;min-height:80px;padding:12px 14px;border-radius:14px;border:1px solid #3a2b66;background:#1d1733;color:#fff;font-size:15px;resize:none;font-family:inherit;box-sizing:border-box;}',
    '.st-swatches{display:flex;gap:10px;margin-top:4px;}',
    '.st-sw{width:34px;height:34px;border-radius:50%;border:2px solid transparent;}',
    '.st-sw.on{border-color:#fff;box-shadow:0 0 10px #ffffff99;}',
    '.st-people{max-height:200px;overflow-y:auto;background:#1d1733;border-radius:14px;padding:4px 12px;}',
    '.st-people label{display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid #2a1d4d;color:#fff;font-size:15px;}',
    '.st-people label:last-child{border-bottom:0;}',
    '.st-people input{width:20px;height:20px;accent-color:#c040ff;flex-shrink:0;}',
    '.st-file{color:#a99cd0;font-size:13px;margin:8px 0;word-break:break-all;}',
    '.st-cancel{display:block;width:100%;margin-top:10px;background:none;border:0;color:#ff4fd8;font-size:15px;}',
    '.st-view{position:fixed;top:0;left:0;right:0;bottom:0;background:#07040f;z-index:80;display:none;flex-direction:column;}',
    '.st-view.open{display:flex;}',
    '.st-bar{height:3px;margin:8px 12px 0;background:#2a1d4d;border-radius:3px;overflow:hidden;}',
    '.st-bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#8a2be2,#ff3fd0);}',
    '.st-vhead{display:flex;align-items:center;gap:10px;padding:10px 12px;}',
    '.st-vav{width:40px;height:40px;border-radius:50%;background:#1d1733;overflow:hidden;display:flex;align-items:center;justify-content:center;font-weight:700;color:#fff;flex-shrink:0;}',
    '.st-vav img{width:100%;height:100%;object-fit:cover;}',
    '.st-vtitle{flex:1;min-width:0;}',
    '.st-vtitle b{display:block;color:#fff;font-size:15px;}',
    '.st-vtitle small{color:#a99cd0;font-size:12px;}',
    '.st-vbtn{width:40px;height:40px;border-radius:50%;border:0;background:transparent;color:#fff;font-size:20px;}',
    '.st-stage{flex:1;min-height:0;position:relative;display:flex;align-items:center;justify-content:center;overflow:hidden;}',
    '.st-stage img,.st-stage video{max-width:100%;max-height:100%;}',
    '.st-text{width:100%;height:100%;display:flex;align-items:center;justify-content:center;padding:30px;font-size:26px;font-weight:700;text-align:center;word-break:break-word;color:#fff;box-sizing:border-box;}',
    '.st-cap{padding:12px 16px 24px;color:#fff;text-align:center;font-size:15px;}',
    '.st-tap{position:absolute;top:0;bottom:0;width:50%;z-index:2;}',
    '.st-tap.l{left:0;}',
    '.st-tap.r{right:0;}'
  ].join('\n');

  function toast(msg) {
    var t = $('toast');
    if (!t) { alert(msg); return; }
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.add('hidden'); }, 2500);
  }

  function esc(s) {
    var d = document.createElement('div');
    d.textContent = s == null ? '' : String(s);
    return d.innerHTML;
  }

  function fileUrl(id) {
    if (!id) return '';
    try { return String(storage.getFileView(BUCKET, id)); } catch (e) { return ''; }
  }

  function initial(doc) {
    var l = (doc && (doc.name || doc.username)) || '?';
    return esc(l.charAt(0).toUpperCase());
  }

  function avatarHtml(doc) {
    var url = doc ? fileUrl(doc.avatarId) : '';
    if (url) return '<img src="' + url + '" alt="">';
    return initial(doc);
  }

  function ago(iso) {
    var m = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
    if (m < 1) return 'abhi';
    if (m < 60) return m + ' min pehle';
    return Math.floor(m / 60) + ' ghante pehle';
  }

  function sortAsc(arr) {
    return arr.slice().sort(function (x, y) { return x.$createdAt < y.$createdAt ? -1 : 1; });
  }

  // Kya mai ye status dekh sakta hoon?
  function canSee(s) {
    if (!me) return false;
    if (s.userId === me.$id) return true;
    var inList = (s.people || []).indexOf(me.$id) !== -1;
    if (s.privacy === 'except') return !inList;
    if (s.privacy === 'only') return inList;
    return true;
  }

  function perms() {
    return [
      Appwrite.Permission.read(Appwrite.Role.users()),
      Appwrite.Permission.update(Appwrite.Role.users()),
      Appwrite.Permission.delete(Appwrite.Role.users())
    ];
  }

  async function loadAll() {
    try {
      me = await account.get();
    } catch (e) {
      me = null;
      return false;
    }
    var since = new Date(Date.now() - DAY_MS).toISOString();
    var res = await db.listDocuments(CFG.db, COLL, [
      Appwrite.Query.greaterThan('$createdAt', since),
      Appwrite.Query.orderDesc('$createdAt'),
      Appwrite.Query.limit(100)
    ]);
    allStatuses = res.documents;
    var ids = {};
    allStatuses.forEach(function (s) { ids[s.userId] = true; });
    ids[me.$id] = true;
    await Promise.all(Object.keys(ids).map(function (id) {
      return db.getDocument(CFG.db, CFG.users, id)
        .then(function (d) { users[id] = d; })
        .catch(function () {});
    }));
    return true;
  }

  async function loadUserList() {
    var r = await db.listDocuments(CFG.db, CFG.users, [Appwrite.Query.limit(100)]);
    userList = r.documents.filter(function (d) { return me && d.$id !== me.$id; });
  }

  function render() {
    var box = $('tab-updates');
    if (!box || !me) return;
    var mine = sortAsc(allStatuses.filter(function (s) { return s.userId === me.$id; })).reverse();
    var groups = {}, order = [];
    allStatuses.forEach(function (s) {
      if (s.userId === me.$id || !canSee(s)) return;
      if (!groups[s.userId]) { groups[s.userId] = []; order.push(s.userId); }
      groups[s.userId].push(s);
    });
    order.forEach(function (uid) { groups[uid] = sortAsc(groups[uid]).reverse(); });

    var owner = users[me.$id] || { name: 'Aap', username: '' };
    var html =
      '<div class="st-sec">MERA STATUS</div>' +
      '<div class="st-row" data-act="mine">' +
        '<div class="st-wrap">' +
          '<div class="st-ring' + (mine.length ? '' : ' seen') + '"><div>' + avatarHtml(owner) + '</div></div>' +
          '<span class="st-plus" data-act="add">+</span>' +
        '</div>' +
        '<div class="st-info"><div class="st-name">Mera status</div><div class="st-sub">' +
          (mine.length ? mine.length + ' update · ' + esc(ago(mine[0].$createdAt)) : 'Status lagayein (text, photo ya video)') +
        '</div></div>' +
      '</div>' +
      '<div class="st-sec">DOSTON KE STATUS</div>';

    if (!order.length) {
      html += '<div class="st-empty">Abhi kisi dost ka status nahi hai.<br>Status 24 ghante tak dikhta hai.</div>';
    }
    order.forEach(function (uid) {
      var list = groups[uid];
      var doc = users[uid] || { username: 'user', name: 'User' };
      var inner = doc.hidden === true ? '🔒' : avatarHtml(doc);
      html +=
        '<div class="st-row" data-act="view" data-uid="' + uid + '">' +
          '<div class="st-ring"><div>' + inner + '</div></div>' +
          '<div class="st-info"><div class="st-name">' + esc(doc.name || doc.username) + '</div>' +
          '<div class="st-sub">' + esc(ago(list[0].$createdAt)) + ' · ' + list.length + ' update</div></div>' +
        '</div>';
    });
    box.innerHTML = html;
  }

  async function refresh() {
    try {
      var ok = await loadAll();
      if (ok) render();
      else {
        var box = $('tab-updates');
        if (box) box.innerHTML = '<div class="st-empty">Status dekhne ke liye login karein</div>';
      }
    } catch (e) {
      toast('Status load error: ' + e.message);
    }
  }

  // ---------- Viewer (status dekhna) ----------
  function openViewer(list) {
    if (!list.length) return;
    closeViewer();
    viewer = { list: list, i: 0, timer: null, anim: null };
    $('stView').classList.add('open');
    show();
  }

  function closeViewer() {
    if (viewer) {
      clearTimeout(viewer.timer);
      if (viewer.anim) viewer.anim.cancel();
    }
    viewer = null;
    $('stStage').innerHTML = '';
    $('stView').classList.remove('open');
  }

  function next() { if (!viewer) return; viewer.i++; show(); }
  function prev() { if (!viewer) return; if (viewer.i > 0) viewer.i--; show(); }

  function animateBar(ms) {
    if (!viewer) return;
    if (viewer.anim) viewer.anim.cancel();
    viewer.anim = $('stBar').animate(
      [{ width: '0%' }, { width: '100%' }],
      { duration: ms, fill: 'forwards' }
    );
  }

  function timed(ms) {
    animateBar(ms);
    viewer.timer = setTimeout(next, ms);
  }

  function show() {
    if (!viewer) return;
    clearTimeout(viewer.timer);
    if (viewer.anim) { viewer.anim.cancel(); viewer.anim = null; }
    var s = viewer.list[viewer.i];
    if (!s) { closeViewer(); return; }

    var owner = users[s.userId] || { username: 'user', name: 'User' };
    var mine = !!me && s.userId === me.$id;
    $('stAv').innerHTML = (owner.hidden === true && !mine) ? '🔒' : avatarHtml(owner);
    $('stName').textContent = mine ? 'Mera status' : (owner.name || owner.username);
    $('stTime').textContent = ago(s.$createdAt);
    $('stDel').classList.toggle('st-hidden', !mine);
    $('stCap').textContent = s.type === 'text' ? '' : (s.text || '');

    var stage = $('stStage');
    stage.innerHTML = '';

    if (s.type === 'text') {
      var t = document.createElement('div');
      t.className = 'st-text';
      var bi = parseInt(s.bg, 10);
      t.style.background = BGS[isNaN(bi) ? 0 : bi] || BGS[0];
      t.textContent = s.text || '';
      stage.appendChild(t);
      timed(SHOW_MS);
    } else if (s.type === 'image') {
      var img = document.createElement('img');
      img.src = fileUrl(s.fileId);
      stage.appendChild(img);
      timed(SHOW_MS);
    } else {
      var vid = document.createElement('video');
      vid.src = fileUrl(s.fileId);
      vid.autoplay = true;
      vid.playsInline = true;
      vid.onloadedmetadata = function () {
        var ms = (isFinite(vid.duration) && vid.duration > 0) ? vid.duration * 1000 : SHOW_MS;
        animateBar(ms);
      };
      vid.onended = next;
      vid.onerror = function () { toast('Video nahi chala'); setTimeout(next, 2000); };
      stage.appendChild(vid);
      var p = vid.play();
      if (p && p.catch) p.catch(function () {});
    }

    var l = document.createElement('div');
    l.className = 'st-tap l';
    l.addEventListener('click', prev);
    var r = document.createElement('div');
    r.className = 'st-tap r';
    r.addEventListener('click', next);
    stage.appendChild(l);
    stage.appendChild(r);
  }

  async function deleteCurrent() {
    if (!viewer) return;
    var s = viewer.list[viewer.i];
    if (!s) return;
    if (!confirm('Ye status hatana hai?')) return;
    try {
      await db.deleteDocument(CFG.db, COLL, s.$id);
      if (s.fileId) {
        try { await storage.deleteFile(BUCKET, s.fileId); } catch (e) {}
      }
    } catch (e) {
      toast('Delete error: ' + e.message);
      return;
    }
    allStatuses = allStatuses.filter(function (x) { return x.$id !== s.$id; });
    viewer.list.splice(viewer.i, 1);
    render();
    show();
  }

  // ---------- Status lagane wali sheet ----------
  function buildSheet() {
    var wrap = document.createElement('div');
    wrap.id = 'stModal';
    wrap.className = 'st-modal';
    wrap.innerHTML =
      '<div class="st-sheet">' +
        '<h3>Status lagayein</h3>' +
        '<div class="st-seg" id="stTypes">' +
          '<button class="st-opt on" data-type="text">✍️ Text</button>' +
          '<button class="st-opt" data-type="image">🖼️ Photo</button>' +
          '<button class="st-opt" data-type="video">🎬 Video</button>' +
        '</div>' +
        '<div id="stTextPanel">' +
          '<div class="st-lbl">Status likhein</div>' +
          '<textarea id="stText" maxlength="300" placeholder="Kuch likhein..."></textarea>' +
          '<div class="st-lbl">Background</div>' +
          '<div class="st-swatches" id="stSw"></div>' +
        '</div>' +
        '<div id="stFilePanel" class="st-hidden">' +
          '<button id="stPick" class="st-opt" style="width:100%">📁 Gallery se chunein</button>' +
          '<div id="stFileName" class="st-file">Koi file nahi chuni</div>' +
          '<div class="st-lbl">Caption (optional)</div>' +
          '<textarea id="stCap2" maxlength="300" placeholder="Caption likhein"></textarea>' +
          '<input id="stFileInput" type="file" style="display:none">' +
        '</div>' +
        '<div class="st-lbl">Kaun dekh sakta hai?</div>' +
        '<div class="st-seg two" id="stPriv">' +
          '<button class="st-opt on" data-priv="all">Sab ko dikhe</button>' +
          '<button class="st-opt" data-priv="except">Ye log chhod kar (inse chhupayein)</button>' +
          '<button class="st-opt" data-priv="only">Sirf ye logon ko dikhe</button>' +
        '</div>' +
        '<div id="stPeoplePanel" class="st-hidden">' +
          '<div class="st-lbl">Log chunein</div>' +
          '<div class="st-people" id="stPeople"></div>' +
        '</div>' +
        '<button id="stPost" class="grad-btn">Status lagayein</button>' +
        '<button id="stCancel" class="st-cancel">Cancel</button>' +
      '</div>';
    document.body.appendChild(wrap);

    var sw = $('stSw');
    BGS.forEach(function (g, i) {
      var b = document.createElement('button');
      b.className = 'st-sw';
      b.style.background = g;
      b.setAttribute('data-bg', String(i));
      sw.appendChild(b);
    });
  }

  function buildViewer() {
    var v = document.createElement('div');
    v.id = 'stView';
    v.className = 'st-view';
    v.innerHTML =
      '<div class="st-bar"><i id="stBar"></i></div>' +
      '<div class="st-vhead">' +
        '<div class="st-vav" id="stAv"></div>' +
        '<div class="st-vtitle"><b id="stName"></b><small id="stTime"></small></div>' +
        '<button id="stDel" class="st-vbtn st-hidden" title="Hatayein">🗑️</button>' +
        '<button id="stClose" class="st-vbtn">✕</button>' +
      '</div>' +
      '<div id="stStage" class="st-stage"></div>' +
      '<div id="stCap" class="st-cap"></div>';
    document.body.appendChild(v);
  }

  function setSwatch(i) {
    form.bg = i;
    document.querySelectorAll('#stSw .st-sw').forEach(function (b) {
      b.classList.toggle('on', Number(b.getAttribute('data-bg')) === i);
    });
  }

  function setType(t) {
    form.type = t;
    form.file = null;
    $('stFileInput').value = '';
    $('stFileName').textContent = 'Koi file nahi chuni';
    document.querySelectorAll('#stTypes .st-opt').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-type') === t);
    });
    $('stTextPanel').classList.toggle('st-hidden', t !== 'text');
    $('stFilePanel').classList.toggle('st-hidden', t === 'text');
    $('stFileInput').setAttribute('accept', t === 'video' ? 'video/*' : 'image/*');
  }

  function setPrivacy(p) {
    form.privacy = p;
    document.querySelectorAll('#stPriv .st-opt').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-priv') === p);
    });
    $('stPeoplePanel').classList.toggle('st-hidden', p === 'all');
  }

  function renderPeople() {
    var box = $('stPeople');
    if (!userList.length) {
      box.innerHTML = '<div class="st-empty">Abhi koi user nahi hai</div>';
      return;
    }
    box.innerHTML = userList.map(function (u) {
      var checked = form.people[u.$id] ? ' checked' : '';
      return '<label><input type="checkbox" data-id="' + esc(u.$id) + '"' + checked + '>' +
        '<span>' + esc(u.name || u.username) +
        ' <small style="color:#8f86ad">' + esc(u.username) + '</small></span></label>';
    }).join('');
  }

  function resetForm() {
    form = { type: 'text', privacy: 'all', bg: 0, file: null, people: {} };
    $('stText').value = '';
    $('stCap2').value = '';
    setType('text');
    setPrivacy('all');
    setSwatch(0);
    renderPeople();
  }

  async function openSheet() {
    if (!me) { toast('Pehle login karein'); return; }
    resetForm();
    $('stModal').classList.add('open');
    try {
      await loadUserList();
      renderPeople();
    } catch (e) {
      toast('Users load error: ' + e.message);
    }
  }

  function closeSheet() {
    $('stModal').classList.remove('open');
  }

  async function post() {
    var isText = form.type === 'text';
    var text = isText ? $('stText').value.trim() : $('stCap2').value.trim();
    if (isText && !text) { toast('Status ka text likhein'); return; }
    if (!isText && !form.file) { toast('Pehle photo ya video chunein'); return; }
    var ids = form.privacy === 'all' ? [] : Object.keys(form.people).filter(function (k) { return form.people[k]; });
    if (form.privacy !== 'all' && !ids.length) { toast('Kam se kam ek user chunein'); return; }

    var btn = $('stPost');
    btn.disabled = true;
    btn.textContent = 'Lag raha hai...';
    try {
      var fileId = '';
      if (!isText) {
        var up = await storage.createFile(BUCKET, Appwrite.ID.unique(), form.file);
        fileId = up.$id;
      }
      await db.createDocument(CFG.db, COLL, Appwrite.ID.unique(), {
        userId: me.$id,
        type: form.type,
        text: text.slice(0, 500),
        fileId: fileId,
        bg: String(form.bg),
        privacy: form.privacy,
        people: ids
      }, perms());
      closeSheet();
      await refresh();
      toast('Status laga diya ✅');
    } catch (e) {
      toast('Status error: ' + e.message);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Status lagayein';
    }
  }

  function init() {
    var st = document.createElement('style');
    st.textContent = css;
    document.head.appendChild(st);

    var box = $('tab-updates');
    if (!box) return;

    buildSheet();
    buildViewer();

    // Updates tab ka click: status list dikhao
    box.addEventListener('click', function (e) {
      var add = e.target.closest('[data-act="add"]');
      if (add) { openSheet(); return; }
      var row = e.target.closest('[data-act]');
      if (!row) return;
      var act = row.getAttribute('data-act');
      if (act === 'mine') {
        var mineList = sortAsc(allStatuses.filter(function (s) { return me && s.userId === me.$id; }));
        if (!mineList.length) openSheet();
        else openViewer(mineList);
      } else if (act === 'view') {
        var uid = row.getAttribute('data-uid');
        openViewer(sortAsc(allStatuses.filter(function (s) { return s.userId === uid && canSee(s); })));
      }
    });

    // Viewer buttons
    $('stClose').addEventListener('click', closeViewer);
    $('stDel').addEventListener('click', deleteCurrent);

    // Sheet buttons
    $('stTypes').addEventListener('click', function (e) {
      var b = e.target.closest('[data-type]');
      if (b) setType(b.getAttribute('data-type'));
    });
    $('stPriv').addEventListener('click', function (e) {
      var b = e.target.closest('[data-priv]');
      if (b) setPrivacy(b.getAttribute('data-priv'));
    });
    $('stSw').addEventListener('click', function (e) {
      var b = e.target.closest('[data-bg]');
      if (b) setSwatch(Number(b.getAttribute('data-bg')));
    });
    $('stPeople').addEventListener('change', function (e) {
      var id = e.target.getAttribute('data-id');
      if (id) form.people[id] = e.target.checked;
    });
    $('stPick').addEventListener('click', function () { $('stFileInput').click(); });
    $('stFileInput').addEventListener('change', function () {
      var f = this.files[0];
      if (!f) return;
      if (f.size > MAX_MB * 1024 * 1024) {
        toast('File ' + MAX_MB + ' MB se chhoti honi chahiye');
        this.value = '';
        form.file = null;
        $('stFileName').textContent = 'Koi file nahi chuni';
        return;
      }
      form.file = f;
      $('stFileName').textContent = '✅ ' + f.name;
    });
    $('stPost').addEventListener('click', post);
    $('stCancel').addEventListener('click', closeSheet);

    // Jab Updates tab khule ya nav se khule, list refresh ho
    new MutationObserver(function () {
      if (box.classList.contains('active')) refresh();
    }).observe(box, { attributes: true, attributeFilter: ['class'] });
    var nav = document.querySelector('[data-tab="tab-updates"]');
    if (nav) nav.addEventListener('click', refresh);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

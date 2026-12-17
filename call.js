// NeonFlex voice call (WebRTC). Signal Appwrite 'calls' collection ke through jata hai.
const Call = (() => {
  const COLL = (typeof CFG !== 'undefined' && CFG.calls) || 'calls';
  const RING_MS = 40000; // itni der mein uthaya nahi to "missed"
  const ICE = [{ urls: 'stun:stun.l.google.com:19302' }];

  let pc = null;          // RTCPeerConnection
  let stream = null;      // mera mic
  let doc = null;         // calls collection ka current document
  let role = null;        // 'caller' ya 'callee'
  let starting = false;
  let isConnected = false;
  let peerName = '';
  let unsub = null;
  let ringTimer = null, ringTone = null, clockTimer = null, secs = 0;
  let overlay, nameEl, statusEl, timerEl, actionsEl, audioEl;

  // ---------- Screen aur style ----------
  function injectCss() {
    const s = document.createElement('style');
    s.textContent = `
      .call-btn { width:40px; height:40px; border-radius:50%; background:var(--panel); color:#4ade80; font-size:18px; cursor:pointer; margin-left:auto; display:flex; align-items:center; justify-content:center; }
      .call-ov { position:fixed; inset:0; z-index:70; background:rgba(8,5,20,.97); display:flex; flex-direction:column; align-items:center; justify-content:center; gap:14px; padding:20px; text-align:center; }
      .call-av { width:110px; height:110px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:44px; background:linear-gradient(135deg,var(--blue),var(--purple),var(--pink)); box-shadow:0 0 30px rgba(236,72,153,.6); animation:callPulse 1.6s ease-in-out infinite; }
      @keyframes callPulse { 0%,100% { transform:scale(1); } 50% { transform:scale(1.08); } }
      .call-name { font-size:26px; }
      .call-status, .call-timer { color:var(--muted); }
      .call-actions { display:flex; gap:20px; margin-top:20px; }
      .call-b { padding:14px 26px; border-radius:30px; color:#fff; font-weight:700; font-size:15px; cursor:pointer; }
      .call-b.end { background:#dc2626; }
      .call-b.accept { background:#16a34a; }
    `;
    document.head.appendChild(s);
  }

  function buildUi() {
    injectCss();
    overlay = document.createElement('div');
    overlay.className = 'call-ov hidden';
    overlay.innerHTML =
      '<div class="call-av">📞</div>' +
      '<h2 class="call-name"></h2>' +
      '<p class="call-status"></p>' +
      '<p class="call-timer"></p>' +
      '<div class="call-actions"></div>';
    document.body.appendChild(overlay);
    nameEl = overlay.querySelector('.call-name');
    statusEl = overlay.querySelector('.call-status');
    timerEl = overlay.querySelector('.call-timer');
    actionsEl = overlay.querySelector('.call-actions');

    audioEl = document.createElement('audio');
    audioEl.autoplay = true;
    document.body.appendChild(audioEl);
  }

  function showOverlay(name, status, buttons) {
    nameEl.textContent = name;
    statusEl.textContent = status;
    timerEl.textContent = '';
    actionsEl.innerHTML = '';
    buttons.forEach(([label, cls, fn]) => {
      const b = document.createElement('button');
      b.className = 'call-b ' + cls;
      b.textContent = label;
      b.addEventListener('click', fn);
      actionsEl.appendChild(b);
    });
    overlay.classList.remove('hidden');
  }

  // ---------- Timer aur ringtone ----------
  function startClock() {
    stopClock();
    secs = 0;
    timerEl.textContent = '00:00';
    clockTimer = setInterval(() => {
      secs++;
      const m = String(Math.floor(secs / 60)).padStart(2, '0');
      const s = String(secs % 60).padStart(2, '0');
      timerEl.textContent = m + ':' + s;
    }, 1000);
  }
  function stopClock() {
    if (clockTimer) { clearInterval(clockTimer); clockTimer = null; }
  }

  function startRing() {
    stopRing();
    Sound.play('pop');
    ringTone = setInterval(() => Sound.play('receive'), 1500);
  }
  function stopRing() {
    if (ringTone) { clearInterval(ringTone); ringTone = null; }
  }

  // ---------- WebRTC helpers ----------
  // ICE (network raste) poore hone ka wait karte hain, taaki signal ek hi baar bheja ja sake
  function waitIce(p) {
    return new Promise((resolve) => {
      if (p.iceGatheringState === 'complete') return resolve();
      const check = () => {
        if (p.iceGatheringState === 'complete') {
          p.removeEventListener('icegatheringstatechange', check);
          resolve();
        }
      };
      p.addEventListener('icegatheringstatechange', check);
      setTimeout(resolve, 4000);
    });
  }

  function makePc() {
    const p = new RTCPeerConnection({ iceServers: ICE });
    p.ontrack = (e) => {
      audioEl.srcObject = e.streams[0];
      audioEl.play().catch(() => {});
    };
    p.onconnectionstatechange = () => {
      if (p.connectionState === 'failed' && pc === p) {
        toast('Network ki wajah se call nahi jud paayi', 3000);
        endCall('ended');
      }
    };
    return p;
  }

  function callPerms() {
    return [
      Appwrite.Permission.read(Appwrite.Role.users()),
      Appwrite.Permission.update(Appwrite.Role.users()),
      Appwrite.Permission.delete(Appwrite.Role.users())
    ];
  }

  function cleanup() {
    stopRing();
    clearTimeout(ringTimer);
    stopClock();
    if (pc) { try { pc.close(); } catch (e) {} pc = null; }
    if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
    if (audioEl) audioEl.srcObject = null;
    doc = null;
    role = null;
    starting = false;
    isConnected = false;
    overlay.classList.add('hidden');
  }

  function setConnected() {
    isConnected = true;
    stopRing();
    clearTimeout(ringTimer);
    showOverlay(peerName, 'Connected ✓', [['End', 'end', () => endCall('ended')]]);
    startClock();
  }

  // ---------- Caller: call lagana ----------
  async function startCall() {
    if (starting || doc) return;
    if (!currentChat || !currentPeer) return toast('Pehle koi chat kholein');
    if (!navigator.mediaDevices || !window.RTCPeerConnection) {
      return toast('Ye browser call support nahi karta');
    }
    starting = true;
    role = 'caller';
    peerName = '@' + currentPeer.username;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      pc = makePc();
      stream.getTracks().forEach((t) => pc.addTrack(t, stream));
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await waitIce(pc);
      doc = await db.createDocument(CFG.db, COLL, Appwrite.ID.unique(), {
        chatId: currentChat.$id,
        callerId: me.$id,
        calleeId: currentPeer.$id,
        status: 'ringing',
        offer: JSON.stringify(pc.localDescription)
      }, callPerms());
    } catch (e) {
      cleanup();
      return toast('Call shuru nahi ho paayi: ' + (e.message || 'mic ki permission dein'), 3500);
    }
    starting = false;
    showOverlay(peerName, 'Calling...', [['End', 'end', () => endCall('ended')]]);
    ringTimer = setTimeout(() => {
      if (doc && role === 'caller' && !isConnected) endCall('missed');
    }, RING_MS);
  }

  // ---------- Callee: call aana ----------
  async function onIncoming(d) {
    doc = d;
    role = 'callee';
    let who = 'Unknown';
    try { who = '@' + (await getUser(d.callerId)).username; } catch (e) {}
    peerName = who;
    showOverlay(who, 'Incoming voice call...', [
      ['Decline', 'end', () => endCall('declined')],
      ['Accept', 'accept', acceptCall]
    ]);
    startRing();
  }

  async function acceptCall() {
    if (starting) return;
    starting = true;
    stopRing();
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      pc = makePc();
      stream.getTracks().forEach((t) => pc.addTrack(t, stream));
      await pc.setRemoteDescription(JSON.parse(doc.offer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await waitIce(pc);
      doc = await db.updateDocument(CFG.db, COLL, doc.$id, {
        answer: JSON.stringify(pc.localDescription),
        status: 'active'
      });
    } catch (e) {
      starting = false;
      toast('Call connect nahi hui: ' + (e.message || 'mic ki permission dein'), 3500);
      return endCall('ended');
    }
    starting = false;
    setConnected();
  }

  // ---------- Dono taraf: end ya status change ----------
  async function endCall(reason = 'ended') {
    const d = doc;
    cleanup();
    if (d) {
      try { await db.updateDocument(CFG.db, COLL, d.$id, { status: reason }); } catch (e) {}
    }
    toast('Call khatam', 1800);
  }

  async function onUpdate(d) {
    if (d.status === 'ended' || d.status === 'declined' || d.status === 'missed') {
      const msg = d.status === 'declined' ? 'Call decline ho gayi' : 'Call khatam ho gayi';
      cleanup();
      return toast(msg, 2500);
    }
    // Caller ko callee ka answer mila: connect karein
    if (role === 'caller' && d.status === 'active' && d.answer && !isConnected && pc) {
      doc = d;
      try {
        await pc.setRemoteDescription(JSON.parse(d.answer));
        setConnected();
      } catch (e) {
        toast('Call connect nahi hui', 3000);
        endCall('ended');
      }
      return;
    }
    doc = d;
  }

  // ---------- Realtime: naye calls aur updates sunna ----------
  function listen() {
    const ch = `databases.${CFG.db}.collections.${COLL}.documents`;
    unsub = client.subscribe(ch, (res) => {
      if (!me) return;
      const d = res.payload;
      const created = res.events.some((e) => e.endsWith('.create'));
      const updated = res.events.some((e) => e.endsWith('.update'));
      if (created && d.calleeId === me.$id && d.status === 'ringing' && !doc) {
        onIncoming(d);
      } else if (updated && doc && d.$id === doc.$id) {
        onUpdate(d);
      }
    });
  }

  // ---------- Start ----------
  function init() {
    buildUi();

    const bar = document.querySelector('#chat .top');
    if (bar) {
      const b = document.createElement('button');
      b.id = 'callBtn';
      b.className = 'call-btn';
      b.textContent = '📞';
      b.setAttribute('aria-label', 'Voice call');
      b.addEventListener('click', startCall);
      bar.appendChild(b);
    }

    // Login hone ke baad automatically calls sunna shuru
    setInterval(() => {
      if (typeof me !== 'undefined' && me && !unsub) listen();
    }, 1500);
  }

  init();
  return {};
})();

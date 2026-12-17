// NeonFlex voice note: mic se recording, Appwrite Storage mein upload, chat mein audio player
const Media = (() => {
  const BUCKET = 'media';
  const store = new Appwrite.Storage(client);
  let mic = null, rec = null, stream = null, chunks = [], recStart = 0;

  function injectCss() {
    const s = document.createElement('style');
    s.textContent = `
      #micBtn { width:50px; height:50px; border-radius:50%; flex-shrink:0; color:#fff; font-size:20px; cursor:pointer; background:var(--panel2); border:1px solid #2e2650; }
      #micBtn.rec { background:#dc2626; animation: micPulse 1s infinite; }
      @keyframes micPulse { 0%,100% { box-shadow:0 0 0 0 rgba(220,38,38,.7); } 50% { box-shadow:0 0 0 10px rgba(220,38,38,0); } }
      .bubble audio { width:230px; height:40px; }
    `;
    document.head.appendChild(s);
  }

  // File ko sunne ke liye URL
  function fileUrl(id) {
    return `${CFG.endpoint}/storage/buckets/${BUCKET}/files/${id}/view?project=${CFG.project}`;
  }

  // Browser jo format support kare wahi chunein
  function pickMime() {
    if (!window.MediaRecorder) return '';
    const list = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
    return list.find((m) => MediaRecorder.isTypeSupported(m)) || '';
  }

  // Mic button: ek baar dabayein to recording shuru, dobara dabayein to bhej do
  async function toggleMic() {
    if (rec) { rec.stop(); return; }
    if (!currentChat) return toast('Pehle koi chat kholein');
    if (!navigator.mediaDevices || !window.MediaRecorder) {
      return toast('Ye browser voice note support nahi karta');
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
      return toast('Mic ki permission dein', 3000);
    }
    const mime = pickMime();
    rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    chunks = [];
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    rec.onstop = finishRec;
    rec.start();
    recStart = Date.now();
    mic.classList.add('rec');
    mic.textContent = '⏹';
    Sound.play('pop');
    toast('Recording... dobara dabayein to bhej dega', 2000);
  }

  async function finishRec() {
    const type = rec.mimeType || 'audio/webm';
    const dur = Date.now() - recStart;
    stream.getTracks().forEach((t) => t.stop());
    rec = null;
    stream = null;
    mic.classList.remove('rec');
    mic.textContent = '🎤';
    const blob = new Blob(chunks, { type });
    if (dur < 800 || blob.size === 0) return toast('Voice note bahut chhota hai');
    await sendVoice(blob, type);
  }

  async function sendVoice(blob, type) {
    const chat = currentChat;
    if (!chat) return;
    const ext = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm';
    try {
      toast('Voice note bhej rahe hain...', 1500);
      const file = new File([blob], 'voice.' + ext, { type });
      const up = await store.createFile(BUCKET, Appwrite.ID.unique(), file);
      const msg = await db.createDocument(CFG.db, CFG.messages, Appwrite.ID.unique(), {
        chatId: chat.$id,
        senderId: me.$id,
        text: '',
        type: 'audio',
        fileId: up.$id
      }, perms(chat.members));
      addBubble(msg);
      Sound.play('send');
    } catch (e) {
      return showError(e, 'Voice note nahi gaya');
    }
    // Chat list mein last message update
    try {
      await db.updateDocument(CFG.db, CFG.chats, chat.$id, { lastMessage: '🎤 Voice message' });
    } catch (e) {}
  }

  // addBubble ko badhaya: audio message ho to player dikhega, warna purana text wala kaam
  const oldAddBubble = addBubble;
  addBubble = function (msg, animate = true) {
    if (msg.type !== 'audio') return oldAddBubble(msg, animate);
    if (renderedIds.has(msg.$id)) return;
    renderedIds.add(msg.$id);
    const div = document.createElement('div');
    div.className = 'bubble ' + (msg.senderId === me.$id ? 'me' : 'them');
    const au = document.createElement('audio');
    au.controls = true;
    au.preload = 'metadata';
    au.src = fileUrl(msg.fileId);
    div.appendChild(au);
    $('messages').appendChild(div);
    scrollBottom();
  };

  function init() {
    injectCss();
    const composer = document.querySelector('.composer');
    mic = document.createElement('button');
    mic.id = 'micBtn';
    mic.textContent = '🎤';
    mic.setAttribute('aria-label', 'Voice note');
    mic.addEventListener('click', toggleMic);
    composer.insertBefore(mic, $('sendBtn'));
  }

  init();
  return {};
})();

// NeonFlex media: voice note, photo, video, PDF bhejna
const Media = (() => {
  const BUCKET = 'media';
  const MAX_MB = 50;
  const store = new Appwrite.Storage(client);
  let mic = null, attach = null, fileInput = null;
  let rec = null, stream = null, chunks = [], recStart = 0;

  function injectCss() {
    const s = document.createElement('style');
    s.textContent = `
      #micBtn, #attachBtn { width:50px; height:50px; border-radius:50%; flex-shrink:0; color:#fff; font-size:20px; cursor:pointer; background:var(--panel2); border:1px solid #2e2650; }
      #micBtn.rec { background:#dc2626; animation: micPulse 1s infinite; }
      @keyframes micPulse { 0%,100% { box-shadow:0 0 0 0 rgba(220,38,38,.7); } 50% { box-shadow:0 0 0 10px rgba(220,38,38,0); } }
      .bubble.media { padding:4px; }
      .bubble.media img, .bubble.media video { max-width:220px; width:100%; border-radius:14px; display:block; }
      .bubble.media audio { width:230px; height:40px; }
      .pdf-card { display:flex; align-items:center; gap:10px; color:inherit; text-decoration:none; padding:8px 10px; min-width:180px; }
      .pdf-ic { font-size:26px; }
      .pdf-name { word-break:break-all; }
    `;
    document.head.appendChild(s);
  }

  // File dekhne ya sunne ke liye URL
  function fileUrl(id) {
    return `${CFG.endpoint}/storage/buckets/${BUCKET}/files/${id}/view?project=${CFG.project}`;
  }

  // File ka type pehchanna (naam se bhi, kyunki kuch phones type nahi bhejte)
  function kindOf(file) {
    const name = (file.name || '').toLowerCase();
    if (file.type.startsWith('image/')) return 'image';
    if (file.type.startsWith('video/')) return 'video';
    if (file.type === 'application/pdf' || name.endsWith('.pdf')) return 'file';
    return null;
  }

  function pickMime() {
    if (!window.MediaRecorder) return '';
    const list = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
    return list.find((m) => MediaRecorder.isTypeSupported(m)) || '';
  }

  // ---------- Voice note ----------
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
    const ext = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm';
    const file = new File([blob], 'voice.' + ext, { type });
    await sendFile(file, 'audio', '🎤 Voice message');
  }

  // ---------- Photo / video / PDF ----------
  function onPicked() {
    const f = fileInput.files[0];
    fileInput.value = '';
    if (!f) return;
    if (!currentChat) return toast('Pehle koi chat kholein');
    const k = kindOf(f);
    if (!k) return toast('Sirf photo, video ya PDF bhej sakte hain', 3000);
    const label = k === 'image' ? '📷 Photo' : k === 'video' ? '🎥 Video' : '📄 ' + f.name;
    sendFile(f, k, label);
  }

  // File upload karke chat mein message bhejna
  async function sendFile(file, kind, label) {
    const chat = currentChat;
    if (!chat) return;
    if (file.size > MAX_MB * 1024 * 1024) {
      return toast(`File ${MAX_MB} MB se badi hai`, 3000);
    }
    try {
      toast('Bhej rahe hain...', 1500);
      const up = await store.createFile(BUCKET, Appwrite.ID.unique(), file);
      const msg = await db.createDocument(CFG.db, CFG.messages, Appwrite.ID.unique(), {
        chatId: chat.$id,
        senderId: me.$id,
        text: kind === 'file' ? (file.name || 'Document').slice(0, 4900) : '',
        type: kind,
        fileId: up.$id
      }, perms(chat.members));
      addBubble(msg);
      Sound.play('send');
    } catch (e) {
      return showError(e, 'File nahi gayi');
    }
    try {
      await db.updateDocument(CFG.db, CFG.chats, chat.$id, {
        lastMessage: label.slice(0, 500)
      });
    } catch (e) {}
  }

  // ---------- Chat mein dikhana ----------
  function renderMedia(msg) {
    const div = document.createElement('div');
    div.className = 'bubble media ' + (msg.senderId === me.$id ? 'me' : 'them');
    const url = fileUrl(msg.fileId);

    if (msg.type === 'audio') {
      const au = document.createElement('audio');
      au.controls = true;
      au.preload = 'metadata';
      au.src = url;
      div.appendChild(au);
    } else if (msg.type === 'image') {
      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener';
      const im = document.createElement('img');
      im.src = url;
      im.loading = 'lazy';
      a.appendChild(im);
      div.appendChild(a);
    } else if (msg.type === 'video') {
      const v = document.createElement('video');
      v.controls = true;
      v.playsInline = true;
      v.preload = 'metadata';
      v.src = url;
      div.appendChild(v);
    } else if (msg.type === 'file') {
      const a = document.createElement('a');
      a.className = 'pdf-card';
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener';
      const ic = document.createElement('span');
      ic.className = 'pdf-ic';
      ic.textContent = '📄';
      const nm = document.createElement('span');
      nm.className = 'pdf-name';
      nm.textContent = msg.text || 'Document (PDF)';
      a.append(ic, nm);
      div.appendChild(a);
    }
    return div;
  }

  // addBubble ko badhaya: media message ho to naya bubble, warna purana text wala
  const oldAddBubble = addBubble;
  addBubble = function (msg, animate = true) {
    if (!['audio', 'image', 'video', 'file'].includes(msg.type)) return oldAddBubble(msg, animate);
    if (renderedIds.has(msg.$id)) return;
    renderedIds.add(msg.$id);
    $('messages').appendChild(renderMedia(msg));
    scrollBottom();
  };

  function init() {
    injectCss();
    const composer = document.querySelector('.composer');

    fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*,video/*,application/pdf,.pdf';
    fileInput.style.display = 'none';
    fileInput.addEventListener('change', onPicked);
    composer.appendChild(fileInput);

    attach = document.createElement('button');
    attach.id = 'attachBtn';
    attach.textContent = '📎';
    attach.setAttribute('aria-label', 'Photo, video ya PDF bhejein');
    attach.addEventListener('click', () => {
      if (!currentChat) return toast('Pehle koi chat kholein');
      fileInput.click();
    });

    mic = document.createElement('button');
    mic.id = 'micBtn';
    mic.textContent = '🎤';
    mic.setAttribute('aria-label', 'Voice note');
    mic.addEventListener('click', toggleMic);

    composer.insertBefore(attach, $('sendBtn'));
    composer.insertBefore(mic, $('sendBtn'));
  }

  init();
  return {};
})();

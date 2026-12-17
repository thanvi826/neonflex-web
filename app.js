// NeonFlex main app: login, signup (Gmail OTP), chats, search, chat screen, app start.
const { ID, Query, Permission, Role } = Appwrite;

const client = new Appwrite.Client().setEndpoint(CFG.endpoint).setProject(CFG.project);
const account = new Appwrite.Account(client);
const db = new Appwrite.Databases(client);

const $ = (id) => document.getElementById(id);

let me = null;            // logged in user (Appwrite account)
let myProfile = null;     // users collection mein mera document (username, name, email)
let pendingUserId = null; // signup ke dauran OTP wale user ka id
let pendingEmail = '';
let pendingUsername = '';
let currentChat = null;
let currentPeer = null;
const userCache = {};
const renderedIds = new Set();
let unsubscribeRealtime = null;

// ---------- Chhote helper functions ----------

function show(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
}

function showStep(name) {
  document.querySelectorAll('.step').forEach((s) => s.classList.toggle('active', s.id === 'step-' + name));
}

function toast(msg, ms = 2200) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.add('hidden'), ms);
}

function showError(e, fallback) {
  Sound.play('error');
  const detail = e && e.message ? ' (' + e.message + ')' : '';
  toast(fallback + detail, 3500);
}

function initial(s) {
  return (s || '?').trim().charAt(0).toUpperCase();
}

function note(text) {
  const p = document.createElement('p');
  p.className = 'note';
  p.style.textAlign = 'center';
  p.style.marginTop = '20px';
  p.textContent = text;
  return p;
}

// Chat/user ke liye permission: dono members ko read, update, delete
function perms(ids) {
  return ids.flatMap((id) => [
    Permission.read(Role.user(id)),
    Permission.update(Role.user(id)),
    Permission.delete(Role.user(id))
  ]);
}

async function clearSession() {
  try { await account.deleteSession('current'); } catch (e) {}
}

function scrollBottom() {
  const box = $('messages');
  box.scrollTop = box.scrollHeight;
}

// Ek list item (chat ya search result) banata hai
function listItem(title, sub, onClick) {
  const el = document.createElement('div');
  el.className = 'chat-item';

  const av = document.createElement('div');
  av.className = 'avatar sm';
  av.textContent = initial(title.replace('@', ''));

  const meta = document.createElement('div');
  meta.className = 'meta';

  const nm = document.createElement('div');
  nm.className = 'name';
  nm.textContent = title;

  const lt = document.createElement('div');
  lt.className = 'last';
  lt.textContent = sub;

  meta.append(nm, lt);
  el.append(av, meta);
  el.addEventListener('click', onClick);
  return el;
}

async function getUser(id) {
  if (userCache[id]) return userCache[id];
  try {
    userCache[id] = await db.getDocument(CFG.db, CFG.users, id);
  } catch (e) {
    userCache[id] = { $id: id, username: 'unknown', name: 'Unknown', about: '' };
  }
  return userCache[id];
}

// ---------- Start par: login session check ----------

async function restore() {
  let acc;
  try { acc = await account.get(); } catch (e) { return; }
  try {
    myProfile = await db.getDocument(CFG.db, CFG.users, acc.$id);
    me = acc;
  } catch (e) {
    // Session hai par profile nahi (signup beech mein ruka tha). Session saaf karein.
    await clearSession();
  }
}

// ---------- Sign Up (Gmail OTP -> username -> password) ----------

function resetSignup() {
  pendingUserId = null;
  pendingEmail = '';
  pendingUsername = '';
  ['signEmail', 'otpInput', 'signUsername', 'signPass', 'signPass2'].forEach((id) => { $(id).value = ''; });
  showStep('email');
  show('signup');
}

async function requestOtp(raw) {
  const email = (raw || '').trim().toLowerCase();
  if (!/^[a-z0-9._%+-]+@gmail\.com$/.test(email)) {
    return showError(null, 'Sahi Gmail address daalein (example@gmail.com)');
  }
  try {
    await clearSession();
    const token = await account.createEmailToken(ID.unique(), email);
    pendingUserId = token.userId;
    pendingEmail = email;
    $('otpInput').value = '';
    showStep('otp');
    toast('OTP aapke Gmail par bhej diya gaya. Spam folder bhi dekhein.', 3000);
  } catch (e) {
    showError(e, 'OTP nahi bheja ja saka');
  }
}

async function verifyOtp() {
  const code = $('otpInput').value.trim();
  if (!/^\d{6}$/.test(code)) return showError(null, '6 digit ka code daalein');
  if (!pendingUserId) return showError(null, 'Pehle OTP bhejein');
  try {
    await account.createSession(pendingUserId, code);
    const acc = await account.get();

    // Agar ye Gmail pehle se registered hai, to seedha login karwayein
    let exists = null;
    try { exists = await db.getDocument(CFG.db, CFG.users, acc.$id); } catch (e) {}
    if (exists) {
      await clearSession();
      toast('Ye Gmail pehle se registered hai. Login karein.', 3000);
      show('login');
      return;
    }

    Sound.play('success');
    showStep('user');
    $('signUsername').focus();
  } catch (e) {
    showError(e, 'OTP galat hai ya expire ho gaya');
  }
}

async function checkUsername() {
  const u = $('signUsername').value.trim().toLowerCase();
  if (!/^[a-z0-9_]{3,20}$/.test(u)) {
    return showError(null, 'Username 3 se 20 letters, numbers ya _ ka ho');
  }
  try {
    const res = await db.listDocuments(CFG.db, CFG.users, [Query.equal('username', u), Query.limit(1)]);
    if (res.total > 0) return showError(null, 'Ye username le liya gaya hai, koi aur chunein');
    pendingUsername = u;
    Sound.play('success');
    showStep('pass');
    $('signPass').focus();
  } catch (e) {
    showError(e, 'Username check nahi ho paya');
  }
}

async function finishSignup() {
  const p = $('signPass').value;
  const p2 = $('signPass2').value;
  if (p.length < 8) return showError(null, 'Password kam se kam 8 characters ka ho');
  if (p !== p2) return showError(null, 'Dono password same nahi hain');
  try {
    await account.updatePassword(p);
    const acc = await account.get();
    const doc = await db.createDocument(CFG.db, CFG.users, acc.$id, {
      username: pendingUsername,
      email: acc.email,
      name: pendingUsername,
      about: 'Hey there! I am using NeonFlex'
    }, perms([acc.$id]));
    me = acc;
    myProfile = doc;
    Sound.play('success');
    toast('Account ban gaya! Welcome ' + pendingUsername, 2500);
    enterHome();
  } catch (e) {
    showError(e, 'Sign up nahi ho paya');
  }
}

// ---------- Login (username + password) ----------

async function login() {
  const u = $('loginUser').value.trim().toLowerCase();
  const p = $('loginPass').value;
  if (!u || !p) return showError(null, 'Username aur password dono daalein');
  try {
    const res = await db.listDocuments(CFG.db, CFG.users, [Query.equal('username', u), Query.limit(1)]);
    if (res.total === 0) return showError(null, 'Ye username nahi mila');
    const profile = res.documents[0];
    await clearSession();
    await account.createEmailPasswordSession(profile.email, p);
    me = await account.get();
    myProfile = profile;
    Sound.play('success');
    enterHome();
  } catch (e) {
    showError(e, 'Login nahi ho paya, password check karein');
  }
}

// ---------- Home (Chats / Search / Settings) ----------

function enterHome() {
  show('home');
  $('myName').textContent = myProfile.name || myProfile.username;
  $('myUser').textContent = '@' + myProfile.username;
  $('setSfx').checked = Sound.sfxOn();
  $('setSpeak').checked = Sound.speakOn();
  if (!unsubscribeRealtime) subscribeRealtime();
  setTab('tab-chats');
}

function setTab(id) {
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.id === id));
  document.querySelectorAll('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === id));
  if (id === 'tab-chats') loadChats();
}

async function loadChats() {
  if (!me) return;
  const list = $('chatList');
  try {
    const res = await db.listDocuments(CFG.db, CFG.chats, [
      Query.contains('members', me.$id),
      Query.limit(100)
    ]);
    const chats = res.documents.sort((a, b) => new Date(b.$updatedAt) - new Date(a.$updatedAt));
    list.innerHTML = '';
    if (!chats.length) {
      list.appendChild(note('Abhi koi chat nahi. Search tab se kisi ko username se dhoondhein.'));
      return;
    }
    for (const c of chats) {
      const otherId = c.members.find((m) => m !== me.$id);
      const peer = await getUser(otherId);
      list.appendChild(listItem('@' + peer.username, c.lastMessage || 'Chat shuru karein', () => openChat(c, peer)));
    }
  } catch (e) {
    showError(e, 'Chats load nahi ho paaye');
  }
}

async function searchUsers() {
  const q = $('searchInput').value.trim().toLowerCase();
  const box = $('searchResults');
  if (!q) return showError(null, 'Username likhein');
  try {
    const res = await db.listDocuments(CFG.db, CFG.users, [
      Query.startsWith('username', q),
      Query.limit(20)
    ]);
    const others = res.documents.filter((d) => d.$id !== me.$id);
    box.innerHTML = '';
    if (!others.length) {
      box.appendChild(note('Koi user nahi mila'));
      return;
    }
    others.forEach((u) => {
      userCache[u.$id] = u;
      box.appendChild(listItem('@' + u.username, u.about || '', () => startChat(u)));
    });
  } catch (e) {
    showError(e, 'Search nahi ho paya');
  }
}

// Pehle se chat hai to wahi kholein, warna nayi chat banayein
async function startChat(peer) {
  try {
    const res = await db.listDocuments(CFG.db, CFG.chats, [
      Query.contains('members', me.$id),
      Query.limit(100)
    ]);
    let chat = res.documents.find((c) => c.members.includes(peer.$id));
    if (!chat) {
      const members = [me.$id, peer.$id];
      chat = await db.createDocument(CFG.db, CFG.chats, ID.unique(),
        { members, lastMessage: '' }, perms(members));
    }
    openChat(chat, peer);
  } catch (e) {
    showError(e, 'Chat nahi khul paayi');
  }
}

// ---------- Chat screen ----------

async function openChat(chat, peer) {
  currentChat = chat;
  currentPeer = peer;
  $('chatTitle').textContent = '@' + peer.username;
  $('chatAvatar').textContent = initial(peer.username);
  $('messages').innerHTML = '';
  renderedIds.clear();
  show('chat');
  try {
    const res = await db.listDocuments(CFG.db, CFG.messages, [
      Query.equal('chatId', chat.$id),
      Query.orderAsc('$createdAt'),
      Query.limit(100)
    ]);
    res.documents.forEach((m) => addBubble(m, false));
    scrollBottom();
  } catch (e) {
    showError(e, 'Messages load nahi ho paaye');
  }
}

function addBubble(msg, animate = true) {
  if (renderedIds.has(msg.$id)) return;
  renderedIds.add(msg.$id);

  const div = document.createElement('div');
  div.className = 'bubble ' + (msg.senderId === me.$id ? 'me' : 'them');
  if (!animate) div.style.animation = 'none';
  div.textContent = msg.text;

  // Long press (0.5 sec) par message bolkar sunayein
  let timer = null;
  const stop = () => { clearTimeout(timer); timer = null; };
  div.addEventListener('pointerdown', () => {
    timer = setTimeout(() => { timer = null; Sound.say(msg.text); }, 500);
  });
  div.addEventListener('pointerup', stop);
  div.addEventListener('pointerleave', stop);
  div.addEventListener('pointercancel', stop);
  div.addEventListener('contextmenu', (e) => e.preventDefault());

  $('messages').appendChild(div);
  scrollBottom();
}

async function sendMessage() {
  const input = $('msgInput');
  const text = input.value.trim();
  if (!text || !currentChat) return;
  input.value = '';
  Sound.play('send');
  try {
    const msg = await db.createDocument(CFG.db, CFG.messages, ID.unique(), {
      chatId: currentChat.$id,
      senderId: me.$id,
      text: text.slice(0, 5000)
    }, perms(currentChat.members));
    addBubble(msg);
  } catch (e) {
    input.value = text;
    return showError(e, 'Message nahi gaya');
  }
  // Chat list ke liye last message update (fail hone par bhi message to chala gaya)
  try {
    currentChat = await db.updateDocument(CFG.db, CFG.chats, currentChat.$id, {
      lastMessage: text.slice(0, 500)
    });
  } catch (e) {}
}

// Naye messages live (realtime) aayein
function subscribeRealtime() {
  const channel = `databases.${CFG.db}.collections.${CFG.messages}.documents`;
  unsubscribeRealtime = client.subscribe(channel, (res) => {
    if (!res.events.some((ev) => ev.endsWith('.create'))) return;
    const msg = res.payload;
    if (!me || msg.senderId === me.$id) return;

    const inChat = currentChat && msg.chatId === currentChat.$id && $('chat').classList.contains('active');
    if (inChat) {
      addBubble(msg);
      Sound.play('receive');
      Sound.speakIfOn(msg.text);
    } else {
      Sound.play('receive');
      loadChats();
    }
  });
}

// ---------- Logout ----------

async function logout() {
  if (unsubscribeRealtime) { unsubscribeRealtime(); unsubscribeRealtime = null; }
  await clearSession();
  me = null;
  myProfile = null;
  currentChat = null;
  currentPeer = null;
  renderedIds.clear();
  Object.keys(userCache).forEach((k) => delete userCache[k]);
  ['loginUser', 'loginPass'].forEach((id) => { $(id).value = ''; });
  Sound.play('pop');
  show('login');
}

// ---------- Secret unlock (game se call hota hai) ----------

function onSecret() {
  const ov = $('unlockOverlay');
  ov.classList.remove('hidden');
  Sound.play('unlock');
  setTimeout(() => {
    ov.classList.add('hidden');
    if (me) enterHome();
    else show('login');
  }, 3400);
}

// ---------- Buttons aur keys ko connect karna ----------

function wire() {
  $('loginBtn').addEventListener('click', login);
  $('loginPass').addEventListener('keydown', (e) => { if (e.key === 'Enter') login(); });
  $('googleBtn').addEventListener('click', () =>
    toast('Google login abhi available nahi hai. Username se login karein.'));
  $('goSignup').addEventListener('click', resetSignup);

  $('signBack').addEventListener('click', () => show('login'));
  $('sendOtpBtn').addEventListener('click', () => requestOtp($('signEmail').value));
  $('resendOtpBtn').addEventListener('click', () => { if (pendingEmail) requestOtp(pendingEmail); });
  $('verifyOtpBtn').addEventListener('click', verifyOtp);
  $('otpInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') verifyOtp(); });
  $('checkUserBtn').addEventListener('click', checkUsername);
  $('signUsername').addEventListener('keydown', (e) => { if (e.key === 'Enter') checkUsername(); });
  $('finishBtn').addEventListener('click', finishSignup);
  $('signPass2').addEventListener('keydown', (e) => { if (e.key === 'Enter') finishSignup(); });

  $('searchBtn').addEventListener('click', searchUsers);
  $('searchInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') searchUsers(); });

  $('setSfx').addEventListener('change', (e) => Sound.setSfx(e.target.checked));
  $('setSpeak').addEventListener('change', (e) => Sound.setSpeak(e.target.checked));
  $('logoutBtn').addEventListener('click', logout);

  document.querySelectorAll('.nav-btn').forEach((b) =>
    b.addEventListener('click', () => setTab(b.dataset.tab)));

  $('chatBack').addEventListener('click', () => {
    currentChat = null;
    show('home');
    setTab('tab-chats');
  });
  $('sendBtn').addEventListener('click', sendMessage);
  $('msgInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') sendMessage(); });
}

// ---------- App start ----------

function boot() {
  wire();
  Sound.bind();
  const ready = restore();
  Game.init(onSecret);
  // Splash par 1 second par pop awaaz
  setTimeout(() => Sound.play('pop'), 1000);
  // 4.3 second baad: agar login hai to home, warna game
  setTimeout(async () => {
    await ready;
    if (me) enterHome();
    else show('game');
  }, 4300);
}

boot();

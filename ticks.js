// NeonFlex ticks (sent / delivered / read) aur unread count
const Ticks = (() => {
  const ticks = {};   // message id -> tick element
  let unsub = null;

  function injectCss() {
    const s = document.createElement('style');
    s.textContent = `
      .tick { display:block; text-align:right; font-size:11px; color:#cfc8e8; margin-top:2px; letter-spacing:-2px; }
      .tick.read { color:#38bdf8; text-shadow:0 0 6px #38bdf8; }
      .unread { margin-left:auto; min-width:22px; height:22px; padding:0 7px; border-radius:11px; background:#4ade80; color:#0b0816; font-size:12px; font-weight:800; display:flex; align-items:center; justify-content:center; }
    `;
    document.head.appendChild(s);
  }

  // Status ke hisaab se tick dikhana
  function setTick(el, st) {
    if (st === 'read') {
      el.textContent = '✓✓';
      el.className = 'tick read';
    } else if (st === 'delivered') {
      el.textContent = '✓✓';
      el.className = 'tick';
    } else {
      el.textContent = '✓';
      el.className = 'tick';
    }
  }

  // Apne bheje hue message par tick lagana
  const prevAdd = addBubble;
  addBubble = function (msg, animate = true) {
    const already = renderedIds.has(msg.$id);
    prevAdd(msg, animate);
    if (already || !me || msg.senderId !== me.$id) return;
    const el = $('messages').lastElementChild;
    if (!el || el.dataset.mid) return;
    el.dataset.mid = msg.$id;
    const t = document.createElement('span');
    setTick(t, msg.status || 'sent');
    el.appendChild(t);
    ticks[msg.$id] = t;
  };

  // Naye messages aur tick updates sunna (realtime)
  function listen() {
    const ch = `databases.${CFG.db}.collections.${CFG.messages}.documents`;
    unsub = client.subscribe(ch, (res) => {
      if (!me) return;
      const m = res.payload;
      const created = res.events.some((e) => e.endsWith('.create'));
      const updated = res.events.some((e) => e.endsWith('.update'));

      // Doosre ka message aaya: delivered, ya chat khuli ho to read
      if (created && m.senderId !== me.$id) {
        const open = currentChat && m.chatId === currentChat.$id && $('chat').classList.contains('active');
        db.updateDocument(CFG.db, CFG.messages, m.$id, {
          status: open ? 'read' : 'delivered'
        }).catch(() => {});
      }
      // Mera bheja hua message update hua (receiver ne padha ya mila): tick badlo
      else if (updated && m.senderId === me.$id && ticks[m.$id]) {
        setTick(ticks[m.$id], m.status);
      }
    });
  }

  // Chat khuli ho to doosre ke messages ko read karna
  async function markRead() {
    if (!me || !currentChat) return;
    try {
      const res = await db.listDocuments(CFG.db, CFG.messages, [
        Query.equal('chatId', currentChat.$id),
        Query.notEqual('senderId', me.$id),
        Query.notEqual('status', 'read'),
        Query.limit(50)
      ]);
      for (const m of res.documents) {
        await db.updateDocument(CFG.db, CFG.messages, m.$id, { status: 'read' });
      }
    } catch (e) {}
  }

  // Chat list par kitne naye messages hain, wo dikhana
  async function refreshBadges() {
    if (!me) return;
    const list = $('chatList');
    try {
      const un = await db.listDocuments(CFG.db, CFG.messages, [
        Query.notEqual('senderId', me.$id),
        Query.notEqual('status', 'read'),
        Query.limit(100)
      ]);
      const counts = {};
      un.documents.forEach((m) => { counts[m.chatId] = (counts[m.chatId] || 0) + 1; });
      list.querySelectorAll('.unread').forEach((b) => b.remove());
      if (!Object.keys(counts).length) return;

      const chats = await db.listDocuments(CFG.db, CFG.chats, [
        Query.contains('members', me.$id),
        Query.limit(100)
      ]);
      for (const item of list.querySelectorAll('.chat-item')) {
        const name = item.querySelector('.name');
        if (!name) continue;
        for (const c of chats.documents) {
          if (!counts[c.$id]) continue;
          const other = c.members.find((x) => x !== me.$id);
          const u = await getUser(other);
          if ('@' + u.username === name.textContent) {
            const b = document.createElement('span');
            b.className = 'unread';
            b.textContent = counts[c.$id];
            item.appendChild(b);
            break;
          }
        }
      }
    } catch (e) {}
  }

  // Har 3 second: chat khuli ho to read karo, chat list ho to badge dikhao
  function tick() {
    if (!me) return;
    if ($('chat').classList.contains('active')) {
      markRead();
    } else if ($('home').classList.contains('active') && $('tab-chats').classList.contains('active')) {
      refreshBadges();
    }
  }

  function init() {
    injectCss();
    setInterval(() => {
      if (me && !unsub) listen();
      tick();
    }, 3000);
  }

  init();
  return {};
})();

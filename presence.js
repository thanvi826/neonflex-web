// NeonFlex online / last seen status
const Presence = (() => {
  const ONLINE_MS = 60000;  // 1 minute ke andar heartbeat aaya to online
  const BEAT_MS = 20000;    // har 20 second mein apna status save hoga
  const SHOW_MS = 5000;     // har 5 second mein doosre user ka status check hoga
  let lastBeat = 0;
  let errShown = false;

  function fail(where, e) {
    console.error('Presence ' + where, e);
    if (!errShown) {
      errShown = true;
      toast('Status error (' + where + '): ' + (e && e.message ? e.message : e), 5000);
    }
  }

  function statusText(u) {
    if (!u || !u.lastSeen) return '';
    const last = new Date(u.lastSeen);
    if (isNaN(last)) return '';
    if (Date.now() - last.getTime() < ONLINE_MS) return 'online';

    const now = new Date();
    const time = last.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    if (last.toDateString() === now.toDateString()) {
      return 'last seen aaj ' + time + ' par';
    }
    const yest = new Date(now);
    yest.setDate(now.getDate() - 1);
    if (last.toDateString() === yest.toDateString()) {
      return 'last seen kal ' + time + ' par';
    }
    const date = last.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    return 'last seen ' + date + ' ' + time + ' par';
  }

  // Apna status save karna
  async function beat() {
    if (!me || document.visibilityState === 'hidden') return;
    lastBeat = Date.now();
    try {
      await db.updateDocument(CFG.db, CFG.users, me.$id, {
        lastSeen: new Date().toISOString()
      });
    } catch (e) {
      lastBeat = 0;
      fail('save', e);
    }
  }

  // Chat khuli ho to doosre user ka status dikhana
  async function showPeer() {
    const el = document.getElementById('peerStatus');
    if (!el || !me || !currentPeer) return;
    if (!document.getElementById('chat').classList.contains('active')) return;
    try {
      const u = await db.getDocument(CFG.db, CFG.users, currentPeer.$id);
      currentPeer = u;
      userCache[u.$id] = u;
      const t = statusText(u);
      el.textContent = t;
      el.style.color = t === 'online' ? '#4ade80' : 'var(--muted)';
    } catch (e) {
      fail('read', e);
    }
  }

  function init() {
    // Login ke baad 3 second ke andar pehla heartbeat, phir har 20 second
    setInterval(() => {
      if (me && Date.now() - lastBeat > BEAT_MS) beat();
    }, 3000);
    setInterval(showPeer, SHOW_MS);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) beat();
    });
    document.addEventListener('click', () => setTimeout(showPeer, 400));
  }

  init();
  return { beat };
})();

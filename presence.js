// NeonFlex online / last seen status
const Presence = (() => {
  const ONLINE_MS = 60000;  // 1 minute ke andar heartbeat aaya to online
  const BEAT_MS = 20000;    // har 20 second mein apna status save hoga
  const SHOW_MS = 6000;     // har 6 second mein doosre user ka status check hoga

  // Status ka text banata hai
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

  // Apna status save karna (sirf tab jab app screen par khuli ho)
  async function beat() {
    if (!me || document.visibilityState === 'hidden') return;
    try {
      await db.updateDocument(CFG.db, CFG.users, me.$id, {
        lastSeen: new Date().toISOString()
      });
    } catch (e) {
      // attribute na ho to yahan error aayega, console mein dikhega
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
    } catch (e) {}
  }

  function init() {
    setInterval(beat, BEAT_MS);
    setInterval(showPeer, SHOW_MS);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) beat();
    });
    // Chat par tap karne ke baad turant status dikhe
    document.addEventListener('click', () => setTimeout(showPeer, 400));
  }

  init();
  return { beat };
})();

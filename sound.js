// NeonFlex sound system. Sari awazein yahin ban rahi hain (koi audio file nahi).
const Sound = (() => {
  let ctx = null;

  // Audio tab tak nahi chalta jab tak user screen par ek baar tap na kare
  function getCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  // Ek chhoti awaaz banane ka function
  function tone(freq, dur, opts = {}) {
    const c = getCtx();
    if (!c) return;
    const { type = 'sine', vol = 0.15, slideTo = null, delay = 0 } = opts;
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  // Har action ki awaaz
  const sounds = {
    click:   () => tone(900, 0.03, { vol: 0.08 }),
    send:    () => tone(600, 0.12, { slideTo: 950, vol: 0.12 }),
    receive: () => tone(700, 0.14, { slideTo: 480, vol: 0.12 }),
    success: () => [523, 659, 784].forEach((f, i) => tone(f, 0.18, { vol: 0.12, delay: i * 0.12 })),
    error:   () => tone(220, 0.25, { type: 'square', vol: 0.06 }),
    pop:     () => tone(1000, 0.08, { slideTo: 1500, vol: 0.1 }),
    unlock:  () => {
      tone(300, 0.8, { slideTo: 1200, vol: 0.12 });
      [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.35, { vol: 0.12, delay: 0.5 + i * 0.13 }));
    }
  };

  // Settings (localStorage mein save hoti hain)
  function getFlag(key, def) {
    try {
      const v = localStorage.getItem(key);
      return v === null ? def : v === '1';
    } catch (e) { return def; }
  }
  function setFlag(key, on) {
    try { localStorage.setItem(key, on ? '1' : '0'); } catch (e) {}
  }
  const sfxOn = () => getFlag('sfx', true);     // default: awaaz ON
  const speakOn = () => getFlag('speak', false); // default: bolkar sunana OFF

  // Normal awaaz play karna (sound setting ON ho tab)
  function play(name) {
    if (!sfxOn()) return;
    if (sounds[name]) sounds[name]();
  }

  // Secret beep: ye hamesha bajta hai (setting se nahi rukta)
  function beep(ms = 2000) {
    const c = getCtx();
    if (!c) return;
    const t0 = c.currentTime;
    const end = t0 + ms / 1000;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sine';
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.2, t0 + 0.05);
    gain.gain.setValueAtTime(0.2, end - 0.1);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    osc.connect(gain).connect(c.destination);
    osc.start(t0);
    osc.stop(end + 0.05);
  }

  // Text ko bolkar sunana
  function say(text) {
    if (!('speechSynthesis' in window) || !text) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = /[\u0900-\u097F]/.test(text) ? 'hi-IN' : 'en-IN';
    u.rate = 1;
    speechSynthesis.speak(u);
  }
  function speakIfOn(text) {
    if (speakOn()) say(text);
  }

  // Buttons ke tap par click awaaz. Game ke pipes aur secret badge par awaaz nahi.
  function bind() {
    document.addEventListener('pointerdown', () => getCtx(), { passive: true });
    document.addEventListener('click', (e) => {
      const el = e.target.closest('button, .chat-item, .row, .nav-btn, a');
      if (!el) return;
      if (el.classList.contains('badge')) return;  // secret hold: silent
      if (el.id === 'sendBtn') return;             // send par alag "send" awaaz bajegi
      play('click');
    });
  }

  return {
    play, beep, say, speakIfOn, bind,
    sfxOn, speakOn,
    setSfx: (on) => setFlag('sfx', on),
    setSpeak: (on) => setFlag('speak', on)
  };
})();

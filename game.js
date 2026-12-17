// NeonFlex pipe puzzle. Infinite levels, har level ka naya layout.
const Game = (() => {
  const TIME_LIMIT = 120;   // har level ka time (seconds)
  const HOLD_MS = 5000;     // secret ke liye badge ko itni der hold karna hai
  const MAX_SEEN = 3000;    // kitne level layouts yaad rakhne hain
  const DIRS = [[-1, 0], [0, 1], [1, 0], [0, -1]]; // up, right, down, left
  const OPP = [2, 3, 0, 1];
  const ARMS = [
    'left:42.5%;top:0;width:15%;height:50%',
    'left:50%;top:42.5%;width:50%;height:15%',
    'left:42.5%;top:50%;width:15%;height:50%',
    'left:0;top:42.5%;width:50%;height:15%'
  ];
  const HUB = 'left:37.5%;top:37.5%;width:25%;height:25%;border-radius:50%';

  let board, badge, levelInfo, timerEl, movesEl, toastEl;
  let onSecretCb = null;
  let level = 1, n = 7, moves = 0, timeLeft = TIME_LIMIT;
  let base = [];   // har tile ka asli pipe layout [up, right, down, left]
  let turns = [];  // har tile ko kitni baar ghumaya gaya
  let cells = [], wraps = [];
  let timerId = null, toastTimer = null;
  let busy = false, armed = false;
  let holdTimer = null, holdAnim = null;
  let seenList = [], seen = new Set();

  // Tile ke is direction mein pipe khula hai ya nahi (ghumane ke hisaab se)
  function isOpen(i, d) {
    return base[i][(d - (turns[i] % 4) + 4) % 4];
  }

  // Random spanning tree: sare tiles ek doosre se jude hote hain
  function makeTree(size) {
    const N = size * size;
    const conn = Array.from({ length: N }, () => [false, false, false, false]);
    const inTree = new Array(N).fill(false);
    const edges = [];

    function addFrontier(i) {
      const r = Math.floor(i / size), c = i % size;
      for (let d = 0; d < 4; d++) {
        const nr = r + DIRS[d][0], nc = c + DIRS[d][1];
        if (nr < 0 || nc < 0 || nr >= size || nc >= size) continue;
        const j = nr * size + nc;
        if (!inTree[j]) edges.push([i, d, j]);
      }
    }

    const start = Math.floor(Math.random() * N);
    inTree[start] = true;
    addFrontier(start);

    while (edges.length) {
      const k = Math.floor(Math.random() * edges.length);
      const [i, d, j] = edges[k];
      edges[k] = edges[edges.length - 1];
      edges.pop();
      if (inTree[j]) continue;
      inTree[j] = true;
      conn[i][d] = true;
      conn[j][OPP[d]] = true;
      addFrontier(j);
    }
    return conn;
  }

  // Layout ki pehchaan (same layout dobara na aaye)
  function sig(conn) {
    return n + ':' + conn.map(b =>
      ((b[0] ? 8 : 0) + (b[1] ? 4 : 0) + (b[2] ? 2 : 0) + (b[3] ? 1 : 0)).toString(16)
    ).join('');
  }

  function remember(s) {
    seen.add(s);
    seenList.push(s);
    if (seenList.length > MAX_SEEN) {
      const old = seenList.shift();
      seen.delete(old);
    }
    try { localStorage.setItem('seenLevels', JSON.stringify(seenList)); } catch (e) {}
  }

  // Top-left (0,0) se kitne tiles connected hain (BFS)
  function reach() {
    const N = n * n;
    const vis = new Array(N).fill(false);
    const q = [0];
    vis[0] = true;
    let count = 0;
    while (q.length) {
      const i = q.shift();
      count++;
      const r = Math.floor(i / n), c = i % n;
      for (let d = 0; d < 4; d++) {
        if (!isOpen(i, d)) continue;
        const nr = r + DIRS[d][0], nc = c + DIRS[d][1];
        if (nr < 0 || nc < 0 || nr >= n || nc >= n) continue;
        const j = nr * n + nc;
        if (vis[j] || !isOpen(j, OPP[d])) continue;
        vis[j] = true;
        q.push(j);
      }
    }
    return { count, vis };
  }

  // Lit tiles update karta hai. Sab connected ho to true return karta hai.
  function refresh() {
    const { count, vis } = reach();
    for (let i = 0; i < n * n; i++) cells[i].classList.toggle('lit', vis[i]);
    return count === n * n;
  }

  function fmt(s) {
    const m = Math.floor(s / 60), r = s % 60;
    return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
  }

  function updateHud() {
    levelInfo.textContent = `Level ${level} / ${n}×${n}`;
    badge.textContent = `Lv ${level}`;
    movesEl.textContent = moves;
    timerEl.textContent = fmt(timeLeft);
  }

  function drawBoard() {
    board.innerHTML = '';
    board.style.gridTemplateColumns = `repeat(${n}, 1fr)`;
    cells = [];
    wraps = [];
    for (let i = 0; i < n * n; i++) {
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.dataset.i = i;
      if (i === 0) cell.classList.add('src');
      if (i === n * n - 1) cell.classList.add('end');

      const wrap = document.createElement('div');
      wrap.style.cssText =
        'position:absolute;inset:0;transition:transform .2s ease;transform:rotate(' +
        (turns[i] * 90) + 'deg);';

      for (let d = 0; d < 4; d++) {
        if (!base[i][d]) continue;
        const arm = document.createElement('div');
        arm.className = 'p';
        arm.style.cssText = ARMS[d] + ';border-radius:3px;';
        wrap.appendChild(arm);
      }
      const hub = document.createElement('div');
      hub.className = 'p';
      hub.style.cssText = HUB;
      wrap.appendChild(hub);

      cell.appendChild(wrap);
      board.appendChild(cell);
      cells.push(cell);
      wraps.push(wrap);
    }
    refresh();
  }

  function buildLevel() {
    n = Math.min(7 + Math.floor((level - 1) / 2), 9);
    let conn, s;
    for (let t = 0; t < 50; t++) {
      conn = makeTree(n);
      s = sig(conn);
      if (!seen.has(s)) break;
    }
    base = conn;
    remember(s);
    // Shuffle karein, jab tak puzzle already solved na ho
    do {
      turns = Array.from({ length: n * n }, () => Math.floor(Math.random() * 4));
    } while (reach().count === n * n);
    moves = 0;
    timeLeft = TIME_LIMIT;
    drawBoard();
    updateHud();
  }

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 1800);
  }

  function stopTimer() {
    if (timerId) { clearInterval(timerId); timerId = null; }
  }

  function startTimer() {
    stopTimer();
    timerId = setInterval(tick, 1000);
    updateHud();
  }

  function tick() {
    if (busy) return;
    timeLeft--;
    if (timeLeft <= 0) {
      showToast('Time khatam! Naya layout aaya hai');
      buildLevel();   // same level, naya layout
      return;
    }
    updateHud();
  }

  function advance() {
    level++;
    try { localStorage.setItem('gameLevel', String(level)); } catch (e) {}
    buildLevel();
    startTimer();
    busy = false;
  }

  function onSolved() {
    busy = true;
    stopTimer();

    // Secret active tha: level solve hua, ab unlock animation aur login
    if (armed) {
      armed = false;
      badge.classList.remove('armed');
      advance();
      if (onSecretCb) onSecretCb();
      return;
    }

    // Normal level clear
    Sound.play('success');
    showToast('Level clear! ✨');
    board.animate(
      [
        { boxShadow: '0 0 24px rgba(139,92,246,.35)' },
        { boxShadow: '0 0 60px #ec4899' },
        { boxShadow: '0 0 24px rgba(139,92,246,.35)' }
      ],
      { duration: 900 }
    );
    setTimeout(advance, 1400);
  }

  // Tile par tap = ek baar ghumana (silent, koi awaaz nahi)
  function onBoardClick(e) {
    if (busy) return;
    const cell = e.target.closest('.cell');
    if (!cell) return;
    const i = Number(cell.dataset.i);
    turns[i]++;
    moves++;
    wraps[i].style.transform = `rotate(${turns[i] * 90}deg)`;
    updateHud();
    if (refresh()) onSolved();
  }

  // Secret: badge ko 5 second hold karna
  function pressStart() {
    if (holdTimer) return;
    holdAnim = badge.animate(
      [{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }],
      { duration: HOLD_MS, fill: 'forwards' }
    );
    holdTimer = setTimeout(() => {
      holdTimer = null;
      pressEnd();
      triggerSecret();
    }, HOLD_MS);
  }

  function pressEnd() {
    if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
    if (holdAnim) { holdAnim.cancel(); holdAnim = null; }
  }

  function triggerSecret() {
    armed = true;
    badge.classList.add('armed');
    badge.animate(
      [{ transform: 'scale(1)' }, { transform: 'scale(1.3)' }, { transform: 'scale(1)' }],
      { duration: 500 }
    );
    if (navigator.vibrate) navigator.vibrate(200);
    Sound.beep(2000);   // 2 second ka beep
  }

  function init(onSecret) {
    onSecretCb = onSecret;
    board = document.getElementById('board');
    badge = document.getElementById('levelBadge');
    levelInfo = document.getElementById('levelInfo');
    timerEl = document.getElementById('timer');
    movesEl = document.getElementById('moves');
    toastEl = document.getElementById('toast');

    try {
      const saved = JSON.parse(localStorage.getItem('seenLevels') || '[]');
      seenList = Array.isArray(saved) ? saved.slice(-MAX_SEEN) : [];
    } catch (e) { seenList = []; }
    seen = new Set(seenList);

    try {
      const lv = Number(localStorage.getItem('gameLevel'));
      if (lv >= 1) level = lv;
    } catch (e) {}

    board.addEventListener('click', onBoardClick);
    badge.addEventListener('pointerdown', pressStart);
    badge.addEventListener('pointerup', pressEnd);
    badge.addEventListener('pointerleave', pressEnd);
    badge.addEventListener('pointercancel', pressEnd);
    badge.addEventListener('contextmenu', (e) => e.preventDefault());

    buildLevel();
    startTimer();
  }

  return { init };
})();

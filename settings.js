/* settings.js - NeonFlex
   1) Account -> Privacy (profile hide)
   2) Chats -> Wallpaper (gallery se) + Theme
   3) Help -> Manual
   4) Dusre user ki profile me "hidden" check
*/
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var WP_KEY = 'wallpaper';
  var TH_KEY = 'theme';

  // ---- CSS (apne aap lagti hai) ----
  var css = [
    '.sub-panel{position:fixed;top:0;left:0;right:0;bottom:0;display:none;flex-direction:column;overflow-y:auto;background:radial-gradient(ellipse at 50% 0%,#2a0f4a 0%,#0e0820 45%,#07040f 100%);z-index:35;padding-bottom:80px;}',
    '.sub-panel.open{display:flex;}',
    '.sub-panel .top h2{margin:0;font-size:22px;}',
    '.sp-card{margin:12px 14px;padding:16px;background:#120c24;border:1px solid #2a1d4d;border-radius:16px;}',
    '.sp-card > b{display:block;font-size:16px;}',
    '.sp-card > small{display:block;color:#a99cd0;font-size:12.5px;margin:4px 0 6px;}',
    '.sp-row{display:flex;align-items:center;justify-content:space-between;gap:12px;}',
    '.sp-row input{width:24px;height:24px;accent-color:#c040ff;flex-shrink:0;}',
    '.sp-btn{display:block;width:100%;height:46px;margin-top:8px;border:0;border-radius:23px;background:linear-gradient(90deg,#8a2be2,#3b6cff);color:#fff;font-size:15px;font-weight:700;}',
    '.sp-btn.sp-alt{background:#1d1733;border:1px solid #3a2b66;}',
    '.sp-btn.on{box-shadow:0 0 14px #c040ff;border:2px solid #ff8ce8;}',
    '.sp-themes{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;}',
    '.sp-themes .sp-btn{margin-top:4px;}',
    '.sp-note{color:#8f86ad;font-size:12px;text-align:center;margin:10px 16px;}',
    '.sp-help h3{color:#e040fb;font-size:15px;margin:14px 0 4px;}',
    '.sp-help h3:first-child{margin-top:0;}',
    '.sp-help p{margin:0;color:#e6dcff;font-size:14px;line-height:1.5;}',
    '.watermark{z-index:50 !important;}',
    'html.theme-blue .me{background:linear-gradient(135deg,#1e6bff,#3ba7ff);box-shadow:0 0 14px #3ba7ff66;}',
    'html.theme-blue .send-btn{background:linear-gradient(135deg,#1e6bff,#3ba7ff);}',
    'html.theme-pink .me{background:linear-gradient(135deg,#d81b78,#ff5fd0);box-shadow:0 0 14px #ff5fd066;}',
    'html.theme-pink .send-btn{background:linear-gradient(135deg,#d81b78,#ff5fd0);}'
  ].join('\n');

  // ---- Appwrite ----
  var client = new Appwrite.Client().setEndpoint(CFG.endpoint).setProject(CFG.project);
  var account = new Appwrite.Account(client);
  var db = new Appwrite.Databases(client);
  var me = null;

  function toast(msg) {
    var t = $('toast');
    if (!t) { alert(msg); return; }
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.add('hidden'); }, 2500);
  }

  async function getMe() {
    if (!me) me = await account.get();
    return me;
  }

  // ---- Panels (andar wale screens) ----
  var privacyHtml =
    '<div class="sp-card"><div class="sp-row"><div><b>Profile hide karein</b>' +
    '<small>On karne par dusre log aapki photo aur about nahi dekh paayenge. Naam dikhta rahega.</small></div>' +
    '<input id="hideToggle" type="checkbox"></div></div>' +
    '<p class="sp-note">Ye setting account me save hoti hai, sabhi phones par lagu hogi.</p>';

  var chatsHtml =
    '<div class="sp-card"><b>Wallpaper</b>' +
    '<small>Phone ki gallery se photo chunein. Chat ka background ban jayega.</small>' +
    '<button id="wpPick" class="sp-btn">🖼️ Gallery se wallpaper chunein</button>' +
    '<button id="wpClear" class="sp-btn sp-alt">Wallpaper hatayein</button>' +
    '<input id="wpFile" type="file" accept="image/*" style="display:none"></div>' +
    '<div class="sp-card"><b>Theme</b><small>Apne bubbles ka rang chunein</small>' +
    '<div class="sp-themes">' +
    '<button class="sp-btn" data-theme="purple">Purple</button>' +
    '<button class="sp-btn" data-theme="blue">Blue</button>' +
    '<button class="sp-btn" data-theme="pink">Pink</button>' +
    '</div></div>' +
    '<p class="sp-note">Wallpaper aur theme is phone par hi chalenge.</p>';

  var helpHtml =
    '<div class="sp-card sp-help">' +
    '<h3>1. Account kaise banayein</h3><p>Sign Up dabayein, Gmail address likhein, OTP Gmail me aayega. OTP daal kar Verify karein, Username chunein (a-z, 0-9, _), phir Password dono baar likh kar Sign Up dabayein.</p>' +
    '<h3>2. Login</h3><p>Username aur Password daal kar Login dabayein. Google login abhi nahi hai.</p>' +
    '<h3>3. Dusron ko dhoondhein</h3><p>Chats ke upar search bar me unka username likhein. Result par tap karke chat shuru karein.</p>' +
    '<h3>4. Message bhejna</h3><p>Neeche box me likh kar ➤ dabayein. Aapke message purple dikhte hain, dusron ke dark.</p>' +
    '<h3>5. Ticks ka matlab</h3><p>✓ = bheja gaya. ✓✓ grey = receiver ke phone tak pahuncha. ✓✓ blue = usne padh liya.</p>' +
    '<h3>6. Unread count</h3><p>Chats list me chat ke aage hari number = naye messages jo abhi tak nahi padhe gaye.</p>' +
    '<h3>7. Voice message</h3><p>🎤 dabayein aur bolein. Phir dobara ⏹ dabayein, message chala jayega. Bahut chhota message (1 second se kam) nahi jayega.</p>' +
    '<h3>8. Photo, video, PDF</h3><p>Chat me 📎 dabayein aur file chunein. Photo, video ya PDF chat me chala jayega (50 MB tak).</p>' +
    '<h3>9. Voice call</h3><p>Chat khol kar upar 📞 dabayein. Dusre phone par Accept ka button aayega. Abhi sirf voice call hai, video call baad me aayega. Dono phones par app khula hona chahiye.</p>' +
    '<h3>10. Online / last seen</h3><p>Chat ke upar naam ke neeche dikhta hai: online, ya last seen kab tha.</p>' +
    '<h3>11. Profile edit karna</h3><p>Settings me "Profile edit karein" dabayein. Photo, naam aur about likh kar Save dabayein. Chat me upar naam par tap karke dusre ki profile dekh sakte hain.</p>' +
    '<h3>12. Profile hide karna</h3><p>Settings me Account (Privacy, Security) kholein, "Profile hide karein" ON karein. Tab dusre log aapki photo aur about nahi dekh paayenge.</p>' +
    '<h3>13. Wallpaper aur theme</h3><p>Settings me Chats kholein. "Gallery se wallpaper chunein" se phone ki photo lagayein. Theme me Purple, Blue ya Pink chunein.</p>' +
    '<h3>14. Message sunna (speech)</h3><p>Settings me "Message padh kar sunao" ON karein, ya kisi message ko 1 second dabakar rakhein.</p>' +
    '<h3>15. Sound</h3><p>Settings me "Sound effects" ON ya OFF karein.</p>' +
    '<h3>16. Game</h3><p>Splash ke baad game screen aati hai. Pipes ghuma kar bijli ko start se end tak jodein. Har level ka naya layout aata hai, time 2 minute hai. Tile par tap karne se wo ghoomti hai, aawaz nahi aati.</p>' +
    '<h3>17. Log Out</h3><p>Settings me sabse neeche Log Out dabayein.</p>' +
    '<h3>18. Koi problem ho to</h3><p>Page refresh karein. Phir bhi na chale to Chrome ⋮ → Settings → Clear browsing data → Cached images and files, phir app dobara kholein.</p>' +
    '</div>';

  function makePanel(id, title, html) {
    var p = document.createElement('section');
    p.id = 'sub-' + id;
    p.className = 'sub-panel';
    p.innerHTML = '<header class="top"><button class="icon-btn sp-back">←</button><h2></h2></header><div class="sp-body">' + html + '</div>';
    p.querySelector('h2').textContent = title;
    document.body.appendChild(p);
    p.querySelector('.sp-back').addEventListener('click', function () { p.classList.remove('open'); });
    return p;
  }

  function openPanel(id) {
    document.querySelectorAll('.sub-panel').forEach(function (p) { p.classList.remove('open'); });
    $('sub-' + id).classList.add('open');
  }

  // ---- Privacy: profile hide ----
  async function loadPrivacy() {
    try {
      var u = await getMe();
      var doc = await db.getDocument(CFG.db, CFG.users, u.$id);
      $('hideToggle').checked = doc.hidden === true;
    } catch (e) {
      toast('Privacy load error: ' + e.message);
    }
  }

  async function savePrivacy() {
    var box = $('hideToggle');
    box.disabled = true;
    try {
      var u = await getMe();
      await db.updateDocument(CFG.db, CFG.users, u.$id, { hidden: box.checked });
      toast(box.checked ? 'Profile hide ho gaya' : 'Profile sabko dikhega');
    } catch (e) {
      box.checked = !box.checked;
      toast('Save error: ' + e.message + ' (users me "hidden" Boolean column hai?)');
    } finally {
      box.disabled = false;
    }
  }

  // Dusre user ki profile khulne par: hidden ho to photo aur about chhupa do
  async function checkPeerHidden() {
    var raw = ($('pvUser').textContent || '').trim().replace(/^@/, '');
    if (!raw) return;
    try {
      var res = await db.listDocuments(CFG.db, CFG.users, [
        Appwrite.Query.equal('username', raw), Appwrite.Query.limit(1)
      ]);
      if (!res.documents.length) return;
      if (res.documents[0].hidden === true) {
        var av = $('pvAvatar');
        av.innerHTML = '';
        av.textContent = '🔒';
        $('pvAbout').textContent = 'Is user ne profile hide ki hai';
      }
    } catch (e) {}
  }

  // ---- Chats: wallpaper + theme ----
  function applyWallpaper(data) {
    var m = $('messages');
    if (!m) return;
    if (data) {
      m.style.backgroundImage = 'linear-gradient(rgba(7,4,15,.45),rgba(7,4,15,.45)),url("' + data + '")';
      m.style.backgroundSize = 'cover';
      m.style.backgroundPosition = 'center';
    } else {
      m.style.backgroundImage = '';
      m.style.backgroundSize = '';
      m.style.backgroundPosition = '';
    }
  }

  function applyTheme(name) {
    var root = document.documentElement;
    root.classList.remove('theme-blue', 'theme-pink');
    if (name === 'blue' || name === 'pink') root.classList.add('theme-' + name);
    document.querySelectorAll('[data-theme]').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-theme') === (name || 'purple'));
    });
  }

  // Photo ko chhota karke save karte hain (localStorage ki limit ke liye)
  function shrinkImage(file, cb) {
    var reader = new FileReader();
    reader.onload = function () {
      var img = new Image();
      img.onload = function () {
        var scale = Math.min(1, 1080 / img.width);
        var c = document.createElement('canvas');
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        cb(c.toDataURL('image/jpeg', 0.8));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  function onWallpaperPicked() {
    var f = this.files[0];
    if (!f) return;
    shrinkImage(f, function (data) {
      try {
        localStorage.setItem(WP_KEY, data);
        applyWallpaper(data);
        toast('Wallpaper laga diya ✅');
      } catch (e) {
        toast('Photo save nahi hui, dusri photo chunein');
      }
    });
    this.value = '';
  }

  function init() {
    var st = document.createElement('style');
    st.textContent = css;
    document.head.appendChild(st);

    makePanel('privacy', 'Privacy aur Security', privacyHtml);
    makePanel('chats', 'Chats', chatsHtml);
    makePanel('help', 'Help (manual)', helpHtml);

    $('accountRow').addEventListener('click', function () {
      openPanel('privacy');
      loadPrivacy();
    });
    $('chatsRow').addEventListener('click', function () { openPanel('chats'); });
    $('helpRow').addEventListener('click', function () { openPanel('help'); });

    $('hideToggle').addEventListener('change', savePrivacy);

    $('wpPick').addEventListener('click', function () { $('wpFile').click(); });
    $('wpFile').addEventListener('change', onWallpaperPicked);
    $('wpClear').addEventListener('click', function () {
      try { localStorage.removeItem(WP_KEY); } catch (e) {}
      applyWallpaper(null);
      toast('Wallpaper hata diya');
    });

    document.querySelectorAll('[data-theme]').forEach(function (b) {
      b.addEventListener('click', function () {
        var name = b.getAttribute('data-theme');
        try { localStorage.setItem(TH_KEY, name); } catch (e) {}
        applyTheme(name);
        toast('Theme: ' + name);
      });
    });

    // Saved wallpaper aur theme app khulte hi lagao
    var saved = null, theme = 'purple';
    try {
      saved = localStorage.getItem(WP_KEY);
      theme = localStorage.getItem(TH_KEY) || 'purple';
    } catch (e) {}
    applyTheme(theme);
    applyWallpaper(saved);

    // Dusre user ki profile khulne par hidden check
    var prof = $('profile');
    if (prof) {
      new MutationObserver(function () {
        if (prof.classList.contains('active')) checkPeerHidden();
      }).observe(prof, { attributes: true, attributeFilter: ['class'] });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

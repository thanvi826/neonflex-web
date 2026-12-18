// gmail-only.js : Google button hatao + Gmail already registered check
(function () {
  const client = new Appwrite.Client().setEndpoint(CFG.endpoint).setProject(CFG.project);
  const dbs = new Appwrite.Databases(client);

  // 1) Login screen se "Continue with Google" aur "OR" hatao
  function cleanLogin() {
    document.querySelectorAll('button, a, div, span, p').forEach(function (el) {
      const t = (el.textContent || '').trim();
      if (el.children.length === 0 && t === 'OR') { el.remove(); return; }
      const isGoogleBtn = el.matches('button, a') && /google/i.test(t) && t.length < 60;
      const isGoogleLeaf = el.children.length === 0 && /continue with google/i.test(t);
      if (isGoogleBtn) el.remove();
      else if (isGoogleLeaf) (el.closest('button, a') || el).remove();
    });
  }
  cleanLogin();
  document.addEventListener('DOMContentLoaded', cleanLogin);
  setTimeout(cleanLogin, 1500);

  // 2) Sign Up: OTP bhejne se pehle check karo ki Gmail pehle se registered to nahi
  let allowing = false;

  function findEmailInput() {
    const list = [...document.querySelectorAll(
      'input[type="email"], input[placeholder*="mail" i], input[placeholder*="Gmail" i]'
    )];
    return list.find(function (i) { return i.offsetParent !== null && i.value.includes('@'); }) || null;
  }

  function isNextButton(btn) {
    return /otp|code|send|bhej|next|aage/i.test(btn.textContent || '');
  }

  async function emailTaken(email) {
    try {
      const r = await dbs.listDocuments(CFG.db, CFG.users || 'users', [
        Appwrite.Query.equal('email', email.trim().toLowerCase()),
        Appwrite.Query.limit(1)
      ]);
      return r.total > 0;
    } catch (e) {
      console.warn('gmail check error', e);
      return false;
    }
  }

  function showMsg(text) {
    const d = document.createElement('div');
    d.textContent = text;
    d.style.cssText = 'position:fixed;left:50%;bottom:90px;transform:translateX(-50%);' +
      'background:#2a1040;color:#fff;border:1px solid #d946ef;padding:12px 18px;' +
      'border-radius:14px;z-index:99999;font-size:15px;max-width:88%;text-align:center;' +
      'box-shadow:0 0 18px #d946ef';
    document.body.appendChild(d);
    setTimeout(function () { d.remove(); }, 3500);
  }

  document.addEventListener('click', async function (e) {
    if (allowing) return;
    const btn = e.target.closest && e.target.closest('button');
    if (!btn || !isNextButton(btn)) return;
    const input = findEmailInput();
    if (!input) return;

    e.preventDefault();
    e.stopImmediatePropagation();

    const taken = await emailTaken(input.value);
    if (taken) {
      showMsg('Ye Gmail already registered hai. Please login karein.');
      return;
    }
    allowing = true;
    btn.click();
    allowing = false;
  }, true);
})();

/* ============================================================
   ARSTOK auth — signup, login, forgot-password UI (prototype)
   NOTE: real authentication requires a secure backend. This
   simulates accounts in localStorage of THIS browser only.
   ============================================================ */

function showPass(btn) {
  const input = document.getElementById(btn.dataset.for);
  const show = input.type === 'password';
  input.type = show ? 'text' : 'password';
  btn.innerHTML = show ? I.eyeOff : I.eye;
  btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
}
function setFieldError(id, msg) {
  const f = document.getElementById(id).closest('.field');
  f.classList.add('invalid');
  f.querySelector('.err-msg').textContent = msg;
}
function clearErrors(form) { form.querySelectorAll('.field.invalid').forEach(f => f.classList.remove('invalid')); }
function passStrength(v) {
  let s = 0;
  if (v.length >= 8) s++; if (v.length >= 12) s++;
  if (/[A-Z]/.test(v) && /[a-z]/.test(v)) s++; if (/\d/.test(v)) s++; if (/[^A-Za-z0-9]/.test(v)) s++;
  return s; // 0-5
}

/* ---------- SIGN UP ---------- */
const signupForm = document.getElementById('signupForm');
if (signupForm) {
  const passIn = document.getElementById('su-pass');
  const meter = document.getElementById('passMeter');
  passIn.addEventListener('input', () => {
    const s = passStrength(passIn.value);
    meter.style.width = (s * 20) + '%';
    meter.style.background = s <= 2 ? 'var(--error)' : s <= 3 ? 'var(--warning)' : 'var(--success)';
  });
  let avatarData = null;
  const avInput = document.getElementById('su-avatar');
  const avPrev = document.getElementById('avatarPrev');
  avInput.addEventListener('change', () => {
    const f = avInput.files[0];
    if (!f) return;
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { toast('Avatar must be JPG, PNG or WEBP', 'error'); avInput.value = ''; return; }
    if (f.size > 4 * 1024 * 1024) { toast('Avatar must be under 4 MB', 'error'); avInput.value = ''; return; }
    const r = new FileReader();
    r.onload = () => { avatarData = r.result; avPrev.src = avatarData; };
    r.readAsDataURL(f);
  });
  document.querySelectorAll('.toggle-pass').forEach(b => b.addEventListener('click', () => showPass(b)));

  signupForm.addEventListener('submit', async e => {
    e.preventDefault();
    clearErrors(signupForm);
    const fullName = document.getElementById('su-name').value.trim();
    const username = document.getElementById('su-username').value.trim().toLowerCase();
    const email = document.getElementById('su-email').value.trim().toLowerCase();
    const pass = passIn.value, confirm = document.getElementById('su-confirm').value;
    let ok = true;
    if (fullName.length < 2) { setFieldError('su-name', 'Please enter your full name.'); ok = false; }
    if (!/^[a-z0-9_]{3,20}$/.test(username)) { setFieldError('su-username', '3–20 characters: letters, numbers, underscore.'); ok = false; }
    else if (Store.users().some(u => u.username === username)) { setFieldError('su-username', 'That username is already taken in this browser.'); ok = false; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setFieldError('su-email', 'Please enter a valid email address.'); ok = false; }
    else if (Store.users().some(u => u.email === email)) { setFieldError('su-email', 'This email is already registered here.'); ok = false; }
    if (pass.length < 8) { setFieldError('su-pass', 'Password must be at least 8 characters.'); ok = false; }
    if (confirm !== pass) { setFieldError('su-confirm', 'Passwords do not match.'); ok = false; }
    if (!ok) return;
    const users = Store.users();
    users.push({
      id: uid(), fullName, username, email, passHash: await hashPass(pass),
      bio: 'New on ARSTOK — Create. Share. Inspire.', avatar: avatarData || demoAvatar(username.charCodeAt(0) + username.length),
      createdAt: Date.now(), isAdmin: false, demo: false
    });
    Store.saveUsers(users);
    Store.setSession(username);
    toast('Welcome to ARSTOK, ' + fullName.split(' ')[0] + '!', 'success');
    setTimeout(() => location.href = 'feed.html', 700);
  });
}

/* ---------- LOGIN ---------- */
const loginForm = document.getElementById('loginForm');
if (loginForm) {
  document.querySelectorAll('.toggle-pass').forEach(b => b.addEventListener('click', () => showPass(b)));
  loginForm.addEventListener('submit', async e => {
    e.preventDefault();
    clearErrors(loginForm);
    const id = document.getElementById('li-id').value.trim().toLowerCase();
    const pass = document.getElementById('li-pass').value;
    const user = Store.users().find(u => u.username === id || u.email === id);
    if (!user || (await hashPass(pass)) !== user.passHash) {
      setFieldError('li-pass', 'Wrong username/email or password.');
      return;
    }
    Store.setSession(user.username);
    toast('Welcome back, ' + user.fullName.split(' ')[0] + '!', 'success');
    setTimeout(() => location.href = 'feed.html', 600);
  });
  const demoBtn = document.getElementById('demoLogin');
  if (demoBtn) demoBtn.addEventListener('click', async () => {
    const u = Store.users().find(x => x.username === 'aurora') || Store.users()[0];
    if (!u) return toast('Demo data is still loading, try again.', 'error');
    Store.setSession(u.username);
    toast('Signed in as demo creator @' + u.username, 'success');
    setTimeout(() => location.href = 'feed.html', 600);
  });
}

/* ---------- FORGOT PASSWORD (UI only — needs a backend to email reset links) ---------- */
const forgotForm = document.getElementById('forgotForm');
if (forgotForm) {
  forgotForm.addEventListener('submit', e => {
    e.preventDefault();
    const email = document.getElementById('fp-email').value.trim().toLowerCase();
    const msg = document.getElementById('fp-msg');
    msg.style.display = 'block';
    msg.style.color = 'var(--cyan)';
    msg.textContent = 'If an account exists for ' + email + ', a reset link would be emailed. Password reset requires a real backend — this is a UI prototype.';
  });
}
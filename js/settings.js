/* ============================================================
   ARSTOK settings — profile, password, preferences (prototype)
   ============================================================ */

function initSettings() {
  const me = requireAuth(); if (!me) return;
  const users = Store.users();
  const user = users.find(u => u.username === me.username);

  /* profile */
  let avatarData = user.avatar;
  const avPrev = document.getElementById('st-avatarPrev');
  avPrev.src = avatarData;
  document.getElementById('st-avatar').addEventListener('change', e => {
    const f = e.target.files[0];
    if (!f) return;
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return toast('Avatar must be JPG, PNG or WEBP', 'error');
    if (f.size > 4 * 1024 * 1024) return toast('Avatar must be under 4 MB', 'error');
    const r = new FileReader();
    r.onload = () => { avatarData = r.result; avPrev.src = avatarData; };
    r.readAsDataURL(f);
  });
  document.getElementById('profileForm').addEventListener('submit', e => {
    e.preventDefault();
    const fullName = document.getElementById('st-name').value.trim();
    const bio = document.getElementById('st-bio').value.trim();
    if (fullName.length < 2) return toast('Please enter your full name', 'error');
    user.fullName = fullName; user.bio = bio; user.avatar = avatarData;
    Store.saveUsers(users);
    toast('Profile updated', 'success');
  });
  document.getElementById('st-name').value = user.fullName;
  document.getElementById('st-bio').value = user.bio;

  /* change password (local prototype — real apps do this server-side) */
  document.getElementById('passForm').addEventListener('submit', async e => {
    e.preventDefault();
    const cur = document.getElementById('pw-cur').value, nw = document.getElementById('pw-new').value, cf = document.getElementById('pw-confirm').value;
    if ((await hashPass(cur)) !== user.passHash) return toast('Current password is incorrect', 'error');
    if (nw.length < 8) return toast('New password must be at least 8 characters', 'error');
    if (nw !== cf) return toast('New passwords do not match', 'error');
    user.passHash = await hashPass(nw);
    Store.saveUsers(users);
    e.target.reset();
    toast('Password changed (stored hashed, locally)', 'success');
  });

  /* preferences persisted locally */
  const prefs = Store.get('prefs_' + me.username, { notifLikes: true, notifFollows: true, privateLikes: false, theme: 'dark' });
  document.querySelectorAll('.switch input').forEach(inp => {
    inp.checked = !!prefs[inp.dataset.pref];
    inp.addEventListener('change', () => {
      prefs[inp.dataset.pref] = inp.checked;
      Store.set('prefs_' + me.username, prefs);
      toast('Preference saved', 'success', 1500);
    });
  });
  document.getElementById('logoutBtn2').addEventListener('click', logout);
  document.getElementById('dangerBtn').addEventListener('click', () => {
    if (!confirm('Delete your account and ALL local ARSTOK data in this browser? This cannot be undone.')) return;
    localStorage.clear();
    location.href = 'index.html';
  });
}
initSettings();
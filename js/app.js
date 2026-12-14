/* ============================================================
   ARSTOK app shell — session, navigation, toasts, shared helpers
   ============================================================ */

/* ---------- Helpers ---------- */
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function timeAgo(ts) {
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return 'just now';
  const m = Math.floor(s / 60); if (m < 60) return m + 'm ago';
  const h = Math.floor(m / 60); if (h < 24) return h + 'h ago';
  const d = Math.floor(h / 24); if (d < 7) return d + 'd ago';
  return new Date(ts).toLocaleDateString();
}
function fmtCount(n) { return n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'K' : String(n); }
function uid() { return 'id' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function toast(msg, type = 'info', ms = 3400) {
  const wrap = document.getElementById('toastWrap');
  if (!wrap) return alert(msg);
  const t = document.createElement('div');
  t.className = 'toast ' + type;
  t.innerHTML = '<span style="flex:1">' + esc(msg) + '</span>';
  wrap.appendChild(t);
  setTimeout(() => { t.style.opacity = '0'; t.style.transition = 'opacity .3s'; setTimeout(() => t.remove(), 320); }, ms);
}
function likeCount(post) {
  const extra = (Store.likes()[post.id] || []).length;
  return (post.baseLikes || 0) + extra;
}

/* ---------- Session ---------- */
function currentUser() {
  const uname = Store.session();
  if (!uname) return null;
  return Store.users().find(u => u.username === uname) || null;
}
function requireAuth() {
  if (!currentUser()) { location.href = 'login.html'; return null; }
  return currentUser();
}
function logout() {
  Store.setSession(null);
  location.href = 'index.html';
}

/* ---------- Icons (single consistent inline SVG set) ---------- */
const I = {
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h5v-6h4v6h5V9.5"/></svg>',
  compass: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 9a6 6 0 1 0-12 0c0 6-2.5 7-2.5 7h17S18 15 18 9"/><path d="M10 20a2.2 2.2 0 0 0 4 0"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 5-5.5 8-5.5s6.5 1.5 8 5.5"/></svg>',
  chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-8 8H4l2.5-3A8 8 0 1 1 21 12z"/></svg>',
  bookmark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M6 3h12v18l-6-4.5L6 21z"/></svg>',
  heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 20.5C6 16 3.5 12.7 3.5 9.4A4.6 4.6 0 0 1 12 6.7a4.6 4.6 0 0 1 8.5 2.7c0 3.3-2.5 6.6-8.5 11.1z"/></svg>',
  comment: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5c-1.6 0-3-.4-4.3-1L3 20l1-5.2a8.5 8.5 0 1 1 17-3.3z"/></svg>',
  share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="M12 15V3m0 0-4 4m4-4 4 4"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.5-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.5 2 1.5a7 7 0 0 0 0 2.4l-2 1.5 2 3.5 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.5-2-1.5c.1-.4.1-.8.1-1.2z"/></svg>',
  logout: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/></svg>',
  upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 16V4m0 0-4 4m4-4 4 4"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>',
  grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
  shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3 4.5 6v5c0 5 3.2 8.4 7.5 10 4.3-1.6 7.5-5 7.5-10V6z"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 3l18 18"/><path d="M10.6 5.1A10.8 10.8 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-2.7 3.6M6.6 6.6A16.6 16.6 0 0 0 2 12s3.5 7 10 7a10 10 0 0 0 4-.8"/></svg>',
  up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="m6 14 6-6 6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="m6 10 6 6 6-6"/></svg>',
  send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  flag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4m0 1h12l-2.5 4L17 13H5"/></svg>',
  film: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4m10 0h4M3 15h4m10 0h4"/></svg>',
  image: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m3 18 6-5 4 3 4-4 4 4"/></svg>',
};
function avatarImg(user, cls) {
  const src = user && user.avatar ? user.avatar : demoAvatar(9);
  return `<img class="avatar ${cls}" src="${src}" alt="${esc(user ? user.fullName : 'Guest')} profile picture" width="40" height="40" loading="lazy">`;
}

/* ---------- Shell rendering for dashboard pages ---------- */
const NAV = [
  { id: 'home', label: 'Home', icon: 'home', href: 'feed.html?tab=foryou' },
  { id: 'foryou', label: 'For You', icon: 'play', href: 'feed.html?tab=foryou' },
  { id: 'following', label: 'Following', icon: 'heart', href: 'feed.html?tab=following' },
  { id: 'explore', label: 'Explore', icon: 'compass', href: 'explore.html' },
  { id: 'upload', label: 'Upload', icon: 'plus', href: 'upload.html' },
  { id: 'messages', label: 'Messages', icon: 'chat', href: 'messages.html' },
  { id: 'notifications', label: 'Notifications', icon: 'bell', href: 'notifications.html', badge: true },
  { id: 'bookmarks', label: 'Bookmarks', icon: 'bookmark', href: 'profile.html?tab=saved' },
  { id: 'profile', label: 'Profile', icon: 'user', href: 'profile.html' },
  { id: 'settings', label: 'Settings', icon: 'settings', href: 'settings.html' },
];
function renderShell(active) {
  const me = currentUser();
  if (!me) { location.href = 'login.html'; return; }
  const sb = document.getElementById('sidebar');
  if (sb) {
    const unread = Store.notifs().filter(n => n.userId === me.username && !n.read).length;
    sb.innerHTML = `
      <a href="index.html"><img src="assets/logo.svg" alt="ARSTOK logo" class="logo-img"></a>
      ${NAV.map(n => {
        const href = n.id === 'profile' ? 'profile.html?u=' + encodeURIComponent(me.username) : n.href;
        return `<a class="side-link ${active === n.id ? 'active' : ''}" href="${href}">
          ${I[n.icon]}<span>${n.label}</span>
          ${n.badge && unread ? `<span class="n-badge">${unread > 9 ? '9+' : unread}</span>` : ''}
        </a>`;
      }).join('')}
      ${me.isAdmin ? `<a class="side-link ${active === 'admin' ? 'active' : ''}" href="admin.html">${I.shield}<span>Admin</span></a>` : ''}
      <div class="side-foot">
        <a class="side-user" href="profile.html?u=${encodeURIComponent(me.username)}">
          ${avatarImg(me, 'av-40')}
          <span><span class="nm">${esc(me.fullName)}</span><br><span class="hd">@${esc(me.username)}</span></span>
        </a>
        <button class="side-link" id="logoutBtn" style="width:100%;text-align:left">${I.logout}<span>Log out</span></button>
      </div>`;
    sb.querySelector('#logoutBtn').addEventListener('click', logout);
  }
  const tn = document.getElementById('topnav');
  if (tn) {
    const unread = Store.notifs().filter(n => n.userId === me.username && !n.read).length;
    tn.innerHTML = `
      <a href="feed.html" class="hide-m"><img src="assets/logo.svg" alt="ARSTOK" class="logo-img"></a>
      <form class="search" id="topSearchForm" role="search">
        ${I.search}
        <input class="input" type="search" id="topSearch" placeholder="Search creators, captions, hashtags…" aria-label="Search">
      </form>
      <a class="btn btn-primary btn-sm hide-m" href="upload.html">${I.plus}<span>Upload</span></a>
      <a class="icon-btn ${unread ? 'has-notif' : ''}" href="notifications.html" aria-label="Notifications">${I.bell}<span class="dot"></span></a>
      <a href="profile.html?u=${encodeURIComponent(me.username)}" aria-label="Your profile">${avatarImg(me, 'av-32')}</a>`;
    const form = tn.querySelector('#topSearchForm');
    form.addEventListener('submit', e => {
      e.preventDefault();
      const q = tn.querySelector('#topSearch').value.trim();
      if (q) location.href = 'explore.html?q=' + encodeURIComponent(q);
    });
  }
  const bn = document.getElementById('bottomNav');
  if (bn) {
    const unread = Store.notifs().filter(n => n.userId === me.username && !n.read).length;
    const items = [
      { id: 'home', label: 'Home', icon: 'home', href: 'feed.html?tab=foryou' },
      { id: 'explore', label: 'Explore', icon: 'compass', href: 'explore.html' },
      { id: 'upload', label: 'Upload', icon: 'plus', href: 'upload.html' },
      { id: 'notifications', label: 'Inbox', icon: 'bell', href: 'notifications.html', badge: true },
      { id: 'profile', label: 'Me', icon: 'user', href: 'profile.html?u=' + encodeURIComponent(me.username) },
    ];
    bn.innerHTML = items.map(n => `
      <a class="${active === n.id ? 'active' : ''} ${n.badge && unread ? 'has-notif' : ''}" href="${n.href}">
        ${I[n.icon]}<span>${n.label}</span><span class="dot"></span>
      </a>`).join('');
  }
}

/* ---------- Shared post helpers ---------- */
function userById(id) { return Store.users().find(u => u.id === id) || null; }
function postById(id) { return Store.posts().find(p => p.id === id) || null; }
function isLiked(postId, uname) { return (Store.likes()[postId] || []).includes(uname); }
function isSaved(postId, uname) { return (Store.saves()[postId] || []).includes(uname); }
function isFollowing(a, b) { return (Store.follows()[a] || []).includes(b); }
function followerCount(username) {
  return Object.entries(Store.follows()).filter(([, list]) => list.includes(username)).length;
}
function addNotif(userId, type, actorId, postId, text) {
  if (userId === actorId) return; // no self-notifications
  const n = Store.notifs();
  n.unshift({ id: uid(), userId, type, actorId, postId: postId || null, text, read: false, createdAt: Date.now() });
  Store.saveNotifs(n.slice(0, 200));
}
function openModal(id) { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }

/* ---------- Scroll reveal ---------- */
function initReveal() {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12 });
  document.querySelectorAll('.reveal').forEach(el => io.observe(el));
}
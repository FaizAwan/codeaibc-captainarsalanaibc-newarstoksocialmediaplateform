/* ============================================================
   ARSTOK profile — view, tabs, follow, edit profile
   ============================================================ */

function initProfile() {
  const me = requireAuth(); if (!me) return;
  const params = new URLSearchParams(location.search);
  const uname = params.get('u') || me.username;
  const user = Store.users().find(u => u.username === uname);
  const root = document.getElementById('profileRoot');
  if (!user) {
    root.innerHTML = `<div class="empty"><div class="ico">${I.user}</div><h3>User not found</h3><p>This account does not exist in this browser.</p></div>`;
    return;
  }
  const own = user.username === me.username;
  const posts = Store.posts().filter(p => p.userId === user.id).sort((a, b) => b.createdAt - a.createdAt);
  const likedIds = Object.entries(Store.likes()).filter(([, l]) => l.includes(user.username)).map(([id]) => id);
  const savedIds = Object.entries(Store.saves()).filter(([, l]) => l.includes(user.username)).map(([id]) => id);
  const following = (Store.follows()[user.username] || []).length;

  root.innerHTML = `
    <section class="card profile-hero">
      ${avatarImg(user, 'av-96')}
      <div class="meta">
        <h2>${esc(user.fullName)} ${user.demo ? '<span class="badge badge-demo">demo account</span>' : ''}</h2>
        <div class="handle">@${esc(user.username)}</div>
        <p class="muted" style="margin:10px 0;max-width:560px">${esc(user.bio)}</p>
        <div class="pstats">
          <div><b>${posts.length}</b><span>Posts</span></div>
          <div><b>${fmtCount(followerCount(user.username))}</b><span>Followers</span></div>
          <div><b>${fmtCount(following)}</b><span>Following</span></div>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          ${own
            ? `<a class="btn btn-primary btn-sm" href="settings.html">Edit profile</a><a class="btn btn-ghost btn-sm" href="upload.html">${I.plus} Upload</a>`
            : `<button class="btn btn-sm ${isFollowing(me.username, user.username) ? 'btn-ghost' : 'btn-primary'}" id="pFollow">${isFollowing(me.username, user.username) ? 'Following' : 'Follow'}</button>
               <a class="btn btn-ghost btn-sm" href="messages.html?to=${encodeURIComponent(user.username)}">${I.chat} Message</a>`}
        </div>
      </div>
    </section>
    <div class="tabs" id="pTabs" style="margin:22px 0 18px">
      <button class="tab active" data-t="videos">Videos</button>
      <button class="tab" data-t="photos">Photos</button>
      <button class="tab" data-t="liked">Liked</button>
      <button class="tab" data-t="saved">Saved</button>
    </div>
    <div id="pGrid" class="media-grid"></div>`;

  const grid = document.getElementById('pGrid');
  function renderTab(tab) {
    let list = [];
    if (tab === 'videos') list = posts.filter(p => p.type === 'video');
    if (tab === 'photos') list = posts.filter(p => p.type === 'image');
    if (tab === 'liked') list = likedIds.map(postById).filter(Boolean);
    if (tab === 'saved') list = savedIds.map(postById).filter(Boolean);
    if (!list.length) {
      grid.innerHTML = `<div class="empty" style="grid-column:1/-1"><div class="ico">${I.grid}</div>
        <h3>Nothing here yet</h3><p>${own ? 'Upload something to fill this tab.' : '@' + esc(user.username) + ' has not posted in this tab yet.'}</p></div>`;
      return;
    }
    grid.innerHTML = list.map(p => {
      const isV = p.type === 'video';
      return `<article class="media-card" data-id="${p.id}" tabindex="0" role="button" aria-label="${esc(p.caption)}">
        ${isV ? '<span class="badge badge-purple type-tag">video</span>' : ''}
        <img data-post="${p.id}" alt="${esc(p.caption)}" loading="lazy">
        <div class="overlay"><span class="cap">${esc(p.caption)}</span>
        <span class="stats"><span>♥ ${fmtCount(likeCount(p))}</span></span></div></article>`;
    }).join('');
    grid.querySelectorAll('.media-card').forEach(el => {
      const open = () => location.href = 'profile.html?u=' + encodeURIComponent(user.username) + '&post=' + el.dataset.id;
      el.addEventListener('click', open);
      el.addEventListener('keydown', e => { if (e.key === 'Enter') open(); });
    });
    (async () => {
      for (const img of grid.querySelectorAll('img[data-post]')) {
        const p = list.find(x => x.id === img.dataset.post);
        const url = await mediaURL(p);
        if (url) img.src = url;
      }
    })();
  }
  document.getElementById('pTabs').querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => {
    document.getElementById('pTabs').querySelectorAll('.tab').forEach(x => x.classList.remove('active'));
    b.classList.add('active');
    renderTab(b.dataset.t);
  }));
  const initial = params.get('tab');
  if (initial) {
    const btn = document.querySelector(`#pTabs .tab[data-t="${initial}"]`);
    if (btn) btn.click();
  } else renderTab('videos');

  const fb = document.getElementById('pFollow');
  if (fb) fb.addEventListener('click', () => toggleFollow(user.username, fb));
}
initProfile();
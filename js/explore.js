/* ============================================================
   ARSTOK explore — trending, search, creators, hashtags
   ============================================================ */

function mediaCardHTML(post) {
  const u = userById(post.userId);
  const isV = post.type === 'video';
  return `<article class="media-card reveal" data-id="${post.id}" tabindex="0" role="button" aria-label="${esc(post.caption)}">
    ${isV ? '<span class="badge badge-purple type-tag">video</span>' : ''}
    <img data-post="${post.id}" alt="${esc(post.caption)}" loading="lazy">
    <div class="overlay">
      <span class="cap">${esc(post.caption)}</span>
      <span class="stats"><span>♥ ${fmtCount(likeCount(post))}</span><span>💬 ${fmtCount((Store.comments()[post.id] || []).length)}</span></span>
    </div></article>`;
}
function creatorCardHTML(u) {
  const me = currentUser();
  const f = isFollowing(me.username, u.username);
  return `<article class="card creator-card reveal">
    <a href="profile.html?u=${encodeURIComponent(u.username)}">${avatarImg(u, 'av-56')}</a>
    <a href="profile.html?u=${encodeURIComponent(u.username)}" class="name">@${esc(u.username)}</a>
    <div class="small muted">${esc(u.fullName)}</div>
    <p class="bio">${esc(u.bio)}</p>
    <div class="small muted">${fmtCount(Store.posts().filter(p => p.userId === u.id).length)} posts · ${fmtCount(followerCount(u.username))} followers</div>
    ${u.username !== me.username ? `<button class="btn btn-sm ${f ? 'btn-ghost' : 'btn-primary'} follow-btn" data-u="${esc(u.username)}">${f ? 'Following' : 'Follow'}</button>` : ''}
  </article>`;
}
function wireCards(container, posts) {
  container.querySelectorAll('.media-card').forEach(el => {
    const post = posts.find(p => p.id === el.dataset.id);
    const open = () => location.href = 'profile.html?u=' + encodeURIComponent(userById(post.userId).username) + '&post=' + post.id;
    el.addEventListener('click', open);
    el.addEventListener('keydown', e => { if (e.key === 'Enter') open(); });
  });
}
async function loadCardImages(container, posts) {
  for (const el of container.querySelectorAll('img[data-post]')) {
    const post = posts.find(p => p.id === el.dataset.post);
    if (!post) continue;
    const url = await mediaURL(post);
    if (url) el.src = url;
  }
}

function initExplore() {
  const me = requireAuth(); if (!me) return;
  const params = new URLSearchParams(location.search);
  const q = (params.get('q') || '').trim().toLowerCase();
  const grid = document.getElementById('exploreGrid');
  const creatorsGrid = document.getElementById('creatorsGrid');
  const tagsWrap = document.getElementById('trendingTags');
  const head = document.getElementById('exploreHead');
  const tabs = document.getElementById('exploreTabs');
  let mode = 'all'; // all | videos | photos

  /* trending hashtags computed from real local data */
  const counts = {};
  Store.posts().forEach(p => p.tags.forEach(t => counts[t] = (counts[t] || 0) + likeCount(p)));
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 8);
  tagsWrap.innerHTML = top.map(([t]) => `<button class="chip tag-chip" data-t="${esc(t)}">${esc(t)}</button>`).join('')
    || '<span class="muted small">No hashtags yet.</span>';
  tagsWrap.querySelectorAll('.tag-chip').forEach(c => c.addEventListener('click', () => location.href = 'explore.html?q=' + encodeURIComponent(c.dataset.t)));

  /* popular creators */
  const users = Store.users().slice().sort((a, b) => followerCount(b.username) - followerCount(a.username)).slice(0, 6);
  creatorsGrid.innerHTML = users.map(creatorCardHTML).join('');
  creatorsGrid.querySelectorAll('.follow-btn').forEach(b => b.addEventListener('click', () => toggleFollow(b.dataset.u, b)));

  function apply() {
    let posts = Store.posts().slice().sort((a, b) => likeCount(b) - likeCount(a));
    if (q) {
      posts = posts.filter(p =>
        p.caption.toLowerCase().includes(q) ||
        p.tags.some(t => t.toLowerCase().includes(q.replace(/^#/, '#'))) ||
        (userById(p.userId)?.username || '').includes(q.replace('@', ''))
      );
      head.innerHTML = `<h1>Results for <span class="grad-text">${esc(q)}</span></h1><p>${posts.length} post(s) matched</p>`;
    } else {
      head.innerHTML = `<h1>Explore <span class="grad-text">ARSTOK</span></h1><p>Trending posts from the community</p>`;
    }
    if (mode === 'videos') posts = posts.filter(p => p.type === 'video');
    if (mode === 'photos') posts = posts.filter(p => p.type === 'image');
    if (!posts.length) {
      grid.innerHTML = `<div class="empty" style="grid-column:1/-1"><div class="ico">${I.search}</div>
        <h3>Nothing found</h3><p>Try a different search or explore trending hashtags.</p></div>`;
      return;
    }
    grid.innerHTML = posts.map(mediaCardHTML).join('');
    wireCards(grid, posts);
    loadCardImages(grid, posts);
    initReveal();
  }
  tabs.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => {
    tabs.querySelectorAll('.tab').forEach(x => x.classList.remove('active'));
    b.classList.add('active');
    mode = b.dataset.m; apply();
  }));
  apply();
  initReveal();
}
initExplore();
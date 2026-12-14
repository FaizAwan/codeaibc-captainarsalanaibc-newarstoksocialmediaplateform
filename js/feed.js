/* ============================================================
   ARSTOK feed — TikTok-style vertical feed with IntersectionObserver
   ============================================================ */

let feedPosts = [], feedEls = [];
let activeVideo = null, activeIdx = -1;

function buildFeedCard(post, idx) {
  const u = userById(post.userId);
  const me = currentUser();
  const liked = isLiked(post.id, me.username), saved = isSaved(post.id, me.username);
  const card = document.createElement('div');
  card.className = 'feed-card';
  card.dataset.idx = idx;
  card.innerHTML = `
    <div class="feed-inner">
      <div class="feed-progress"><div></div></div>
      <div class="feed-play-pause"><div class="pp">${I.play}</div></div>
      <div class="feed-shade"></div>
      <div class="feed-info">
        <div class="who">
          <a href="profile.html?u=${encodeURIComponent(u.username)}">${avatarImg(u, 'av-40')}</a>
          <a href="profile.html?u=${encodeURIComponent(u.username)}" class="uname">@${esc(u.username)}</a>
          <span class="badge badge-demo">demo</span>
          <button class="btn btn-ghost btn-sm follow-btn" data-u="${esc(u.username)}" style="margin-left:6px">${isFollowing(me.username, u.username) ? 'Following' : 'Follow'}</button>
        </div>
        <p class="cap">${esc(post.caption)}</p>
        <div class="tags">${post.tags.map(t => `<a href="explore.html?q=${encodeURIComponent(t)}">${esc(t)}</a>`).join('')}</div>
      </div>
      <div class="feed-rail">
        <button class="action-btn like-btn ${liked ? 'liked' : ''}" aria-label="Like">${I.heart}<span class="cnt">${fmtCount(likeCount(post))}</span></button>
        <button class="action-btn comment-btn" aria-label="Comments">${I.comment}<span class="cnt">${fmtCount((Store.comments()[post.id] || []).length)}</span></button>
        <button class="action-btn save-btn ${saved ? 'saved' : ''}" aria-label="Save">${I.bookmark}<span>Save</span></button>
        <button class="action-btn share-btn" aria-label="Share">${I.share}<span>Share</span></button>
        <button class="action-btn report-btn" aria-label="Report">${I.flag}<span>Report</span></button>
      </div>
      <button class="mute-btn" aria-label="Toggle sound">${I.eyeOff === '' ? '' : ''}</button>
    </div>`;
  /* media element (video for uploads, image for demo content) */
  const inner = card.querySelector('.feed-inner');
  const pp = card.querySelector('.feed-play-pause');
  if (post.type === 'video') {
    const v = document.createElement('video');
    v.className = 'feed-media'; v.loop = true; v.playsInline = true; v.muted = true; v.preload = 'metadata';
    v.setAttribute('aria-label', 'Video: ' + post.caption);
    inner.insertBefore(v, inner.querySelector('.feed-shade'));
    card._video = v;
    const muteBtn = card.querySelector('.mute-btn');
    muteBtn.innerHTML = '🔇';
    muteBtn.addEventListener('click', () => {
      v.muted = !v.muted;
      muteBtn.textContent = v.muted ? '🔇' : '🔊';
      muteBtn.setAttribute('aria-label', v.muted ? 'Unmute' : 'Mute');
    });
    v.addEventListener('timeupdate', () => {
      const bar = card.querySelector('.feed-progress > div');
      if (v.duration) bar.style.width = (v.currentTime / v.duration * 100) + '%';
    });
    v.addEventListener('error', () => {
      const d = document.createElement('div');
      d.className = 'feed-media'; d.style.cssText = 'display:grid;place-items:center;color:var(--muted);font-size:.85rem;text-align:center;padding:20px';
      d.textContent = 'Media could not be loaded (it may have been removed from this browser).';
      inner.insertBefore(d, inner.querySelector('.feed-shade'));
    });
  } else {
    const img = document.createElement('img');
    img.className = 'feed-media'; img.alt = post.caption; img.loading = 'lazy';
    inner.insertBefore(img, inner.querySelector('.feed-shade'));
    card._img = img;
    card.querySelector('.mute-btn').style.display = 'none';
    card.querySelector('.feed-progress').style.display = 'none';
  }
  /* actions */
  card.querySelector('.like-btn').addEventListener('click', () => toggleLike(post.id, card.querySelector('.like-btn')));
  card.querySelector('.comment-btn').addEventListener('click', () => openComments(post.id));
  card.querySelector('.save-btn').addEventListener('click', () => toggleSave(post.id, card.querySelector('.save-btn')));
  card.querySelector('.share-btn').addEventListener('click', () => sharePost(post));
  card.querySelector('.report-btn').addEventListener('click', () => reportPost(post.id));
  card.querySelector('.follow-btn').addEventListener('click', e => toggleFollow(u.username, e.currentTarget));
  /* play / pause on tap (mobile-friendly) */
  inner.addEventListener('click', e => {
    if (e.target.closest('.action-btn, .follow-btn, a, .mute-btn')) return;
    if (card._video) {
      if (card._video.paused) { card._video.play(); } else { card._video.pause(); }
      pp.classList.add('show');
      setTimeout(() => pp.classList.remove('show'), 700);
    }
  });
  return card;
}

async function initFeed() {
  const me = requireAuth(); if (!me) return;
  const wrap = document.getElementById('feedScroll');
  const params = new URLSearchParams(location.search);
  const tab = params.get('tab') === 'following' ? 'following' : 'foryou';

  /* tab switcher */
  const tabsEl = document.getElementById('feedTabs');
  tabsEl.innerHTML = `
    <button class="tab ${tab === 'foryou' ? 'active' : ''}" data-t="foryou">For You</button>
    <button class="tab ${tab === 'following' ? 'active' : ''}" data-t="following">Following</button>`;
  tabsEl.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => location.href = 'feed.html?tab=' + b.dataset.t));

  let posts = Store.posts().slice().sort((a, b) => b.createdAt - a.createdAt);
  if (tab === 'following') {
    const f = Store.follows()[me.username] || [];
    posts = posts.filter(p => f.includes(userById(p.userId)?.username));
  }
  feedPosts = posts;
  const loader = document.getElementById('feedLoader');
  if (loader) loader.remove();

  if (!posts.length) {
    wrap.innerHTML = `<div class="empty"><div class="ico">${I.compass}</div>
      <h3>${tab === 'following' ? 'Nothing here yet' : 'No posts yet'}</h3>
      <p>${tab === 'following' ? 'Follow some creators in Explore to fill this feed.' : 'Be the first to upload something amazing.'}</p>
      <a class="btn btn-primary" style="margin-top:16px" href="explore.html">Explore creators</a></div>`;
    return;
  }
  for (let i = 0; i < posts.length; i++) {
    const card = buildFeedCard(posts[i], i);
    wrap.appendChild(card);
    feedEls.push(card);
    const url = await mediaURL(posts[i]);
    if (card._img && url) card._img.src = url;
    if (card._video && url) card._video.src = url;
  }

  /* autoplay active card via IntersectionObserver */
  const io = new IntersectionObserver(entries => {
    entries.forEach(en => {
      const idx = +en.target.dataset.idx;
      if (en.isIntersecting && en.intersectionRatio > 0.6) {
        activeIdx = idx;
        const v = en.target._video;
        if (activeVideo && activeVideo !== v) activeVideo.pause();
        if (v) { v.play().catch(() => {}); activeVideo = v; }
      } else {
        const v = en.target._video;
        if (v) v.pause();
      }
    });
  }, { root: wrap, threshold: [0, 0.6] });
  feedEls.forEach(c => io.observe(c));

  /* keyboard navigation (desktop) */
  document.addEventListener('keydown', e => {
    if (e.target.matches('input,textarea')) return;
    if (e.key === 'ArrowDown' || e.key === 'j') { e.preventDefault(); scrollFeed(1); }
    if (e.key === 'ArrowUp' || e.key === 'k') { e.preventDefault(); scrollFeed(-1); }
    if (e.key === ' ' && feedEls[activeIdx]?._video) { e.preventDefault(); const v = feedEls[activeIdx]._video; v.paused ? v.play() : v.pause(); }
    if (e.key === 'l' && feedEls[activeIdx]) toggleLike(feedPosts[activeIdx].id, feedEls[activeIdx].querySelector('.like-btn'));
  });
}
function scrollFeed(dir) {
  const wrap = document.getElementById('feedScroll');
  const next = Math.min(Math.max(activeIdx + dir, 0), feedEls.length - 1);
  feedEls[next].scrollIntoView({ behavior: 'smooth' });
}
initFeed();
/* js/feed.js — TikTok-style vertical feed for ARSTOK
 * Full-screen snap cards, IntersectionObserver autoplay, tabs, keyboard nav.
 * Depends on: storage.js, app.js, social.js (function names unchanged).
 */

var feedState = { tab: 'foryou', posts: [], muted: true, observer: null };

/* ---------- helpers ---------- */

function feedEl(id) { return document.getElementById(id); }

/* Resolve a media source: data/remote URLs are used directly,
   IndexedDB keys go through storage.mediaURL(key, cb). */
function feedMediaSrc(post, cb) {
  var src = post.src || (post.media && post.media.src) || '';
  if (src && (src.indexOf('data:') === 0 || src.indexOf('http') === 0 || src.indexOf('blob:') === 0)) {
    cb(src);
  } else if (src && window.storage && typeof storage.mediaURL === 'function') {
    storage.mediaURL(src, cb);
  } else {
    cb('');
  }
}

/* ---------- card builder (name kept for graph compatibility) ---------- */

function buildFeedCard(post, index) {
  var me = currentUser();
  var u = userById(post.userId) || { username: 'unknown', fullName: 'Unknown', avatar: '' };
  var liked = isLiked(post.id);
  var saved = isSaved(post.id);
  var following = isFollowing(post.userId);
  var likes = likeCount(post.id);
  var comments = (typeof commentCount === 'function') ? commentCount(post.id) : 0;

  var card = document.createElement('article');
  card.className = 'feed-card';
  card.dataset.index = index;
  card.dataset.postId = post.id;

  var mediaHtml = post.kind === 'video' || post.type === 'video'
    ? '<video class="feed-media" playsinline loop preload="metadata" muted></video>'
    : '<img class="feed-media" alt="' + esc(post.caption || 'Post by ' + u.username) + '" loading="lazy">';

  card.innerHTML =
    '<div class="feed-media-wrap">' +
      mediaHtml +
      '<button class="feed-tap-layer" aria-label="Play or pause"></button>' +
      '<div class="feed-pause-badge" aria-hidden="true">' +
        '<svg viewBox="0 0 24 24" width="34" height="34" fill="currentColor"><path d="M8 5h3v14H8zM13 5h3v14h-3z"/></svg>' +
      '</div>' +
      '<div class="feed-progress" role="presentation"><div class="feed-progress-fill"></div></div>' +
    '</div>' +
    '<div class="feed-info">' +
      '<div class="feed-creator-row">' +
        '<a href="profile.html?u=' + encodeURIComponent(u.username) + '">' +
          avatarImg(u, 'feed-avatar') +
        '</a>' +
        '<a class="feed-username" href="profile.html?u=' + encodeURIComponent(u.username) + '">@' + esc(u.username) + '</a>' +
        (me && me.id !== post.userId
          ? '<button class="feed-follow-btn' + (following ? ' following' : '') + '" data-follow="' + esc(post.userId) + '">' + (following ? 'Following' : 'Follow') + '</button>'
          : '') +
      '</div>' +
      '<p class="feed-caption">' + esc(post.caption || '') + '</p>' +
      '<div class="feed-hashtags">' +
        (post.hashtags || []).map(function (t) {
          return '<a class="feed-hashtag" href="explore.html?tag=' + encodeURIComponent(t) + '">#' + esc(t) + '</a>';
        }).join('') +
      '</div>' +
      '<div class="feed-music">' +
        '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z"/></svg>' +
        '<span>Original sound · @' + esc(u.username) + '</span>' +
      '</div>' +
    '</div>' +
    '<div class="feed-rail">' +
      '<a href="profile.html?u=' + encodeURIComponent(u.username) + '" aria-label="View creator profile">' +
        avatarImg(u, 'feed-action-avatar') +
      '</a>' +
      '<button class="feed-action like-btn' + (liked ? ' liked' : '') + '" data-like="' + esc(post.id) + '" aria-label="Like" aria-pressed="' + liked + '">' +
        '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21s-7.5-4.7-10-9.3C.4 8.6 2.4 5 5.8 5c2 0 3.4 1.1 4.2 2.3h4c.8-1.2 2.2-2.3 4.2-2.3 3.4 0 5.4 3.6 3.8 6.7C19.5 16.3 12 21 12 21z"/></svg>' +
        '<span class="like-count">' + fmtCount(likes) + '</span>' +
      '</button>' +
      '<button class="feed-action" data-comment="' + esc(post.id) + '" aria-label="Comments">' +
        '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3C6.5 3 2 6.9 2 11.7c0 2.7 1.4 5 3.6 6.6-.1 1-.6 2.4-1.6 3.4 1.9-.2 3.6-1 4.7-1.8 1 .3 2.1.4 3.3.4 5.5 0 10-3.9 10-8.6S17.5 3 12 3z"/></svg>' +
        '<span>' + fmtCount(comments) + '</span>' +
      '</button>' +
      '<button class="feed-action save-btn' + (saved ? ' saved' : '') + '" data-save="' + esc(post.id) + '" aria-label="Save" aria-pressed="' + saved + '">' +
        '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1z"/></svg>' +
        '<span>Save</span>' +
      '</button>' +
      '<button class="feed-action" data-share="' + esc(post.id) + '" aria-label="Share">' +
        '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M14 9V5l7 7-7 7v-4H10a7 7 0 0 0-6.3 4C3.9 13.2 7.5 9 14 9z"/></svg>' +
        '<span>Share</span>' +
      '</button>' +
      '<button class="feed-action" data-report="' + esc(post.id) + '" aria-label="Report post">' +
        '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5 3h2v18H5zM9 4h10l-2.5 5L19 14H9z"/></svg>' +
        '<span></span>' +
      '</button>' +
    '</div>';

  /* load media */
  var mediaEl = card.querySelector('.feed-media');
  feedMediaSrc(post, function (url) {
    if (!url) { mediaEl.style.display = 'none'; return; }
    if (mediaEl.tagName === 'VIDEO') { mediaEl.src = url; mediaEl.muted = feedState.muted; }
    else mediaEl.src = url;
  });

  wireFeedCard(card, post);
  return card;
}

/* ---------- per-card wiring ---------- */

function wireFeedCard(card, post) {
  var media = card.querySelector('.feed-media');
  var badge = card.querySelector('.feed-pause-badge');
  var fill = card.querySelector('.feed-progress-fill');
  var track = card.querySelector('.feed-progress');
  var paused = false;

  function togglePlay() {
    if (!media || media.tagName !== 'VIDEO') return;
    if (media.paused) { media.play().catch(function () {}); paused = false; }
    else { media.pause(); paused = true; }
    badge.classList.toggle('show', paused);
    setTimeout(function () { badge.classList.remove('show'); }, 700);
  }
  card.querySelector('.feed-tap-layer').addEventListener('click', togglePlay);

  /* progress bar + seek */
  if (media && media.tagName === 'VIDEO') {
    media.addEventListener('timeupdate', function () {
      if (media.duration) fill.style.width = (media.currentTime / media.duration) * 100 + '%';
    });
    track.addEventListener('click', function (e) {
      var r = track.getBoundingClientRect();
      if (media.duration) media.currentTime = ((e.clientX - r.left) / r.width) * media.duration;
    });
  } else {
    track.style.display = 'none';
  }

  /* social actions (delegated to social.js) */
  card.querySelector('[data-like]').addEventListener('click', function () {
    toggleLike(post.id, this);
  });
  card.querySelector('[data-save]').addEventListener('click', function () {
    toggleSave(post.id, this);
  });
  card.querySelector('[data-comment]').addEventListener('click', function () {
    openComments(post.id);
  });
  card.querySelector('[data-share]').addEventListener('click', function () {
    sharePost(post.id);
  });
  card.querySelector('[data-report]').addEventListener('click', function () {
    reportPost(post.id);
  });
  var fbtn = card.querySelector('[data-follow]');
  if (fbtn) {
    fbtn.addEventListener('click', function () {
      toggleFollow(post.userId, this);
      this.textContent = isFollowing(post.userId) ? 'Following' : 'Follow';
      this.classList.toggle('following', isFollowing(post.userId));
    });
  }
}

/* ---------- autoplay management ---------- */

function feedSetActive(card) {
  var media = card.querySelector('.feed-media');
  if (!media || media.tagName !== 'VIDEO') return;
  media.muted = feedState.muted;
  media.play().catch(function () {});
}

function feedSetIdle(card) {
  var media = card.querySelector('.feed-media');
  if (media && media.tagName === 'VIDEO') { media.pause(); media.currentTime = 0; }
}

/* ---------- navigation ---------- */

function scrollFeed(dir) {
  var feed = feedEl('feed');
  var h = feed.clientHeight || window.innerHeight;
  feed.scrollBy({ top: dir * h, behavior: 'smooth' });
}

/* ---------- tabs & data ---------- */

function feedLoad(tab) {
  feedState.tab = tab;
  var me = currentUser();
  var all = posts().slice().sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });

  var list = all;
  if (tab === 'following' && me) {
    var followed = follows().filter(function (f) { return f.followerId === me.id; })
                            .map(function (f) { return f.followeeId; });
    list = all.filter(function (p) { return followed.indexOf(p.userId) !== -1 || p.userId === me.id; });
  }

  feedState.posts = list;
  var feed = feedEl('feed');
  feed.innerHTML = '';
  var empty = feedEl('feedEmpty');

  if (!list.length) {
    empty.classList.remove('hidden');
    if (tab === 'following') {
      feedEl('feedEmptyTitle').textContent = 'Your Following feed is quiet';
      feedEl('feedEmptyText').textContent = 'Follow creators in Explore and their posts will appear here.';
    } else {
      feedEl('feedEmptyTitle').textContent = 'No videos yet';
      feedEl('feedEmptyText').textContent = 'Be the first to upload — your content appears here instantly.';
    }
    return;
  }
  empty.classList.add('hidden');

  var frag = document.createDocumentFragment();
  list.forEach(function (p, i) { frag.appendChild(buildFeedCard(p, i)); });
  feed.appendChild(frag);

  /* IntersectionObserver: play the visible card, pause the rest */
  if (feedState.observer) feedState.observer.disconnect();
  feedState.observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting && en.intersectionRatio > 0.6) feedSetActive(en.target);
      else feedSetIdle(en.target);
    });
  }, { root: feed, threshold: [0, 0.6, 1] });

  Array.prototype.forEach.call(feed.children, function (c) { feedState.observer.observe(c); });
}

/* ---------- init (name kept for graph compatibility) ---------- */

function initFeed() {
  if (!requireAuth()) return;

  /* tabs */
  Array.prototype.forEach.call(document.querySelectorAll('.feed-tab'), function (t) {
    t.addEventListener('click', function () {
      Array.prototype.forEach.call(document.querySelectorAll('.feed-tab'), function (x) {
        x.classList.remove('active');
        x.setAttribute('aria-selected', 'false');
      });
      t.classList.add('active');
      t.setAttribute('aria-selected', 'true');
      feedLoad(t.dataset.tab);
    });
  });

  /* desktop nav buttons */
  feedEl('feedPrev').addEventListener('click', function () { scrollFeed(-1); });
  feedEl('feedNext').addEventListener('click', function () { scrollFeed(1); });

  /* mute toggle */
  var muteBtn = document.createElement('button');
  muteBtn.className = 'feed-mute';
  muteBtn.id = 'feedMute';
  muteBtn.setAttribute('aria-label', 'Toggle sound');
  muteBtn.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M4 9v6h4l5 5V4L8 9H4z"/></svg>';
  feedEl('feedMain').appendChild(muteBtn);
  muteBtn.addEventListener('click', function () {
    feedState.muted = !feedState.muted;
    var feed = feedEl('feed');
    Array.prototype.forEach.call(feed.querySelectorAll('video.feed-media'), function (v) { v.muted = feedState.muted; });
    muteBtn.innerHTML = feedState.muted
      ? '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M4 9v6h4l5 5V4L8 9H4z"/><path d="M16 8l6 8M22 8l-6 8" stroke="currentColor" stroke-width="2" fill="none"/></svg>'
      : '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M4 9v6h4l5 5V4L8 9H4z"/><path d="M16 8a5 5 0 0 1 0 8M18.5 5.5a9 9 0 0 1 0 13" stroke="currentColor" stroke-width="2" fill="none"/></svg>';
  });

  /* keyboard navigation (desktop) */
  document.addEventListener('keydown', function (e) {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (e.key === 'ArrowDown' || e.key === 'j') { e.preventDefault(); scrollFeed(1); }
    if (e.key === 'ArrowUp' || e.key === 'k') { e.preventDefault(); scrollFeed(-1); }
    if (e.key === 'm') feedEl('feedMute').click();
  });

  feedLoad('foryou');
}